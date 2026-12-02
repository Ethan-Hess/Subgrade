import type { EighthInches } from "./units.js";

export type ConstructionPhase =
  | "Unframed"
  | "Framed"
  | "Rough-In"
  | "Drywall & Insulation"
  | "Flooring & Trim"
  | "Paint & Final";

export const CONSTRUCTION_PHASES: readonly ConstructionPhase[] = [
  "Unframed",
  "Framed",
  "Rough-In",
  "Drywall & Insulation",
  "Flooring & Trim",
  "Paint & Final",
];

export interface Point2D {
  x: EighthInches;
  y: EighthInches;
}

export interface FoundationWall {
  id: string;
  path: Point2D[];
  thicknessIn: number;
  material: "cast_concrete" | "cmu_block";
  slabToJoistHeightIn: number;
}

export interface StructuralPost {
  id: string;
  position: Point2D;
  type: "steel_telepost" | "wood_post" | "concrete_column";
  diameterIn: number;
}

export interface StructuralBeam {
  id: string;
  path: [Point2D, Point2D];
  dropDepthIn: number;
  widthIn: number;
}

export interface HvacSoffit {
  id: string;
  path: [Point2D, Point2D];
  dropDepthIn: number;
  widthIn: number;
}

export interface ElectricalPanel {
  id: string;
  position: Point2D;
  widthIn: number;
  requiredClearanceDepthIn: number;
}

export interface PlumbingStubOut {
  id: string;
  type: "toilet_rough" | "sink_drain" | "shower_drain" | "main_stack";
  position: Point2D;
}

export interface WindowBuck {
  id: string;
  wallId: string;
  offsetAlongWallIn: number;
  widthIn: number;
  heightIn: number;
  sillHeightAboveSlabIn: number;
  isEgress?: boolean;
  windowWellProjectionIn?: number;
  windowWellDepthIn?: number;
}

export interface ExistingConditions {
  foundationWalls: FoundationWall[];
  structuralPosts: StructuralPost[];
  structuralBeams: StructuralBeam[];
  hvacSoffits: HvacSoffit[];
  utilities: {
    mainElectricalPanel?: ElectricalPanel;
    plumbingStubOuts: PlumbingStubOut[];
  };
  windowBucks: WindowBuck[];
}

export interface FramedWall {
  id: string;
  startPoint: Point2D;
  endPoint: Point2D;
  studSize: "2x4" | "2x6";
  studSpacingIn: 16 | 24;
  isFurringWall: boolean;
  gapToFoundationIn: number;
  phase: ConstructionPhase;
}

export type RoomUse =
  | "habitable"
  | "bedroom"
  | "bathroom"
  | "laundry"
  | "hallway"
  | "utility"
  | "storage";

export interface Room {
  id: string;
  name: string;
  boundaryWallIds: string[];
  targetUse: RoomUse;
  finishedCeilingHeightIn: number;
  moistureProtectionRequired: boolean;
  phase: ConstructionPhase;
  hasOperableWindow?: boolean;
  hasExhaustFanCfm?: number;
  hasSmokeAlarm?: boolean;
  hasCoAlarm?: boolean;
  polygon?: Point2D[];
  areaSqFt?: number;
  perimeterLf?: number;
}

export type WallOpeningKind = "interior_door" | "cased_opening" | "egress_window";

export interface WallOpening {
  id: string;
  wallId: string;
  kind: WallOpeningKind;
  offsetAlongWallEighths: EighthInches;
  widthIn: number;
  heightIn: number;
  sillHeightIn?: number;
  hingeSide?: "left" | "right";
  swingDirection?: "inward" | "outward";
  isEgress?: boolean;
}

export type BathFixtureType = "toilet" | "vanity" | "shower" | "tub_shower";

export interface BathFixture {
  id: string;
  roomId: string;
  type: BathFixtureType;
  position: Point2D;
  widthIn: number;
  depthIn: number;
  rotationDeg: 0 | 90 | 180 | 270;
}

export interface ProposedLayers {
  framedWalls: FramedWall[];
  openings: WallOpening[];
  rooms: Room[];
  bathFixtures: BathFixture[];
}

export interface ProjectMetadata {
  name: string;
  address: string;
  jurisdiction: string;
  defaultCeilingHeightIn: number;
}

export interface BasementProject {
  id: string;
  metadata: ProjectMetadata;
  existingConditions: ExistingConditions;
  proposedLayers: ProposedLayers;
}

export const CURRENT_SCHEMA_VERSION = 1 as const;

export interface SubgradeDocument {
  schemaVersion: number;
  appVersion: string;
  updatedAtIso: string;
  project: BasementProject;
}
