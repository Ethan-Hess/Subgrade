import type { BasementProject } from "@subgrade/geometry";

export type RuleSeverity = "error" | "warning" | "info";

export interface RuleFinding {
  ruleId: string;
  codeReference: string;
  sourceUrl?: string;
  severity: RuleSeverity;
  message: string;
  entityIds: string[];
}

export interface SceneGraphAST {
  readonly project: Readonly<BasementProject>;
}

export interface RuleDefinition {
  id: string;
  jurisdiction: string;
  title: string;
  codeReference: string;
  sourceUrl?: string;
  evaluate(ast: SceneGraphAST): RuleFinding[];
}

export interface ComplianceSummary {
  jurisdiction: string;
  evaluatedAtIso: string;
  durationMs: number;
  errorCount: number;
  warningCount: number;
  infoCount: number;
  passed: boolean;
  findings: RuleFinding[];
}
