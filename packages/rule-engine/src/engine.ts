import type { BasementProject } from "@subgrade/geometry";
import type { ComplianceSummary, RuleDefinition, RuleFinding, SceneGraphAST } from "./types.js";

function nowMs(): number {
  const perf = (globalThis as { performance?: { now(): number } }).performance;
  return perf ? perf.now() : Date.now();
}

export function buildSceneGraphAST(project: BasementProject): SceneGraphAST {
  return { project };
}

export function evaluateRules(
  project: BasementProject,
  rules: readonly RuleDefinition[],
): ComplianceSummary {
  const start = nowMs();
  const ast = buildSceneGraphAST(project);
  const findings: RuleFinding[] = [];

  for (const rule of rules) {
    findings.push(...rule.evaluate(ast));
  }

  const durationMs = nowMs() - start;
  const errorCount = findings.filter((f) => f.severity === "error").length;
  const warningCount = findings.filter((f) => f.severity === "warning").length;
  const infoCount = findings.filter((f) => f.severity === "info").length;

  return {
    jurisdiction: project.metadata.jurisdiction,
    evaluatedAtIso: new Date().toISOString(),
    durationMs,
    errorCount,
    warningCount,
    infoCount,
    passed: errorCount === 0,
    findings,
  };
}
