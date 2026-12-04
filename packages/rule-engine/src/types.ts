import type {
  BasementProject,
  BathFixture,
  EighthInches,
  FramedWall,
  Point2D,
  Room,
  WallOpening,
  WindowBuck,
} from "@subgrade/geometry";

export type RuleSeverity = "error" | "warning" | "info";

export interface ClearanceZone {
  x: EighthInches;
  y: EighthInches;
  width: EighthInches;
  height: EighthInches;
  rotationDeg?: 0 | 90 | 180 | 270;
  label?: string;
}

export interface RuleFinding {
  ruleId: string;
  codeReference: string;
  sourceUrl?: string;
  severity: RuleSeverity;
  message: string;
  entityIds: string[];
  clearanceZone?: ClearanceZone;
}

export interface SceneGraphAST {
  readonly project: Readonly<BasementProject>;
  readonly roomsById: ReadonlyMap<string, Room>;
  readonly roomPolygons: ReadonlyMap<string, readonly Point2D[]>;
  readonly wallsById: ReadonlyMap<string, FramedWall>;
  readonly wallLengthsIn: ReadonlyMap<string, number>;
  readonly openingsByWallId: ReadonlyMap<string, readonly WallOpening[]>;
  readonly openingsByRoomId: ReadonlyMap<string, readonly WallOpening[]>;
  readonly windowBucksByWallId: ReadonlyMap<string, readonly WindowBuck[]>;
  readonly windowBucksByRoomId: ReadonlyMap<string, readonly WindowBuck[]>;
  readonly fixturesByRoomId: ReadonlyMap<string, readonly BathFixture[]>;
  readonly panelClearanceBox: ClearanceZone | null;
}

export interface RuleDefinition {
  id: string;
  jurisdiction: string;
  title: string;
  codeReference: string;
  sourceUrl?: string;
  evaluate(ast: SceneGraphAST): RuleFinding[];
}

export interface RulePack {
  jurisdiction: string;
  title: string;
  baseJurisdiction?: string;
  rules: readonly RuleDefinition[];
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
