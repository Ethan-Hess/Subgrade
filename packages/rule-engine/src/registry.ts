import type { BasementProject } from "@subgrade/geometry";
import { evaluateRules } from "./engine.js";
import type { ComplianceSummary, RuleDefinition, RulePack } from "./types.js";
import { UTAH_2021_RULES } from "./utah/rules.js";

export const UTAH_2021_RULE_PACK: RulePack = {
  jurisdiction: "US-UT",
  title: "Utah 2021 IRC Residential Basement",
  rules: UTAH_2021_RULES,
};

/**
 * Registry for jurisdiction-scoped `RulePack`s supporting exact matching,
 * `baseJurisdiction` inheritance, and municipal suffix fallback
 * (e.g., `US-UT-SouthJordan` -> `US-UT`).
 */
export class RulePackRegistry {
  private readonly packs = new Map<string, RulePack>();

  register(pack: RulePack): this {
    this.packs.set(pack.jurisdiction, pack);
    return this;
  }

  get(jurisdiction: string): RulePack | undefined {
    return this.packs.get(jurisdiction);
  }

  has(jurisdiction: string): boolean {
    return this.packs.has(jurisdiction);
  }

  listJurisdictions(): string[] {
    return [...this.packs.keys()];
  }

  /**
   * Resolves the most specific registered `RulePack` for `jurisdiction`,
   * falling back by stripping municipal suffixes (e.g. `US-UT-SouthJordan` -> `US-UT`).
   */
  resolvePack(jurisdiction: string): RulePack | undefined {
    let candidate = jurisdiction.trim();
    while (candidate.length > 0) {
      const match = this.packs.get(candidate);
      if (match) {
        return match;
      }
      const lastDash = candidate.lastIndexOf("-");
      if (lastDash <= 0) {
        break;
      }
      candidate = candidate.slice(0, lastDash);
    }
    return undefined;
  }

  /**
   * Resolves the effective ordered list of rules for `jurisdiction`, applying
   * `baseJurisdiction` inheritance and allowing child rules with matching `id`
   * to override base rules.
   */
  resolveRules(jurisdiction: string): readonly RuleDefinition[] {
    const leaf = this.resolvePack(jurisdiction);
    if (!leaf) {
      throw new Error(`No rule pack registered for jurisdiction "${jurisdiction}"`);
    }

    const chain: RulePack[] = [];
    const visited = new Set<string>();
    let current: RulePack | undefined = leaf;

    while (current) {
      if (visited.has(current.jurisdiction)) {
        throw new Error(
          `Jurisdiction inheritance cycle detected involving "${current.jurisdiction}"`,
        );
      }
      visited.add(current.jurisdiction);
      chain.push(current);
      if (!current.baseJurisdiction) {
        break;
      }
      const parent = this.resolvePack(current.baseJurisdiction);
      if (!parent) {
        throw new Error(
          `Unknown baseJurisdiction "${current.baseJurisdiction}" referenced by "${current.jurisdiction}"`,
        );
      }
      current = parent;
    }

    // Apply from root base pack down to most specific child pack.
    chain.reverse();

    const mergedById = new Map<string, RuleDefinition>();
    for (const pack of chain) {
      for (const rule of pack.rules) {
        mergedById.set(rule.id, rule);
      }
    }

    return [...mergedById.values()];
  }

  evaluate(project: BasementProject): ComplianceSummary {
    const rules = this.resolveRules(project.metadata.jurisdiction);
    return evaluateRules(project, rules);
  }
}

export const defaultRulePackRegistry = new RulePackRegistry().register(UTAH_2021_RULE_PACK);

export function evaluateProject(
  project: BasementProject,
  registry: RulePackRegistry = defaultRulePackRegistry,
): ComplianceSummary {
  return registry.evaluate(project);
}
