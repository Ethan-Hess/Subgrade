import { z } from "zod";
import { isZeroLengthSegment } from "./segments.js";
import {
  CURRENT_SCHEMA_VERSION,
  type BasementProject,
  type BathFixture,
  type BathFixtureType,
  type ConstructionPhase,
  type ElectricalPanel,
  type ExistingConditions,
  type FoundationWall,
  type FramedWall,
  type HvacSoffit,
  type PlumbingStubOut,
  type Point2D,
  type ProjectMetadata,
  type ProposedLayers,
  type Room,
  type RoomUse,
  type StructuralBeam,
  type StructuralPost,
  type SubgradeDocument,
  type WallOpening,
  type WallOpeningKind,
  type WindowBuck,
} from "./types.js";

const nonEmptyStringSchema = z.string().min(1);
const isoDatetimeSchema = z.string().datetime({ offset: true });
const eighthInchesSchema = z.number().int();
const positiveFiniteSchema = z.number().finite().positive();
const nonNegativeFiniteSchema = z.number().finite().nonnegative();

export const constructionPhaseSchema = z.enum([
  "Unframed",
  "Framed",
  "Rough-In",
  "Drywall & Insulation",
  "Flooring & Trim",
  "Paint & Final",
]) satisfies z.ZodType<ConstructionPhase>;

export const point2DSchema = z.object({
  x: eighthInchesSchema,
  y: eighthInchesSchema,
}) satisfies z.ZodType<Point2D>;

export const foundationWallSchema = z
  .object({
    id: nonEmptyStringSchema,
    path: z.array(point2DSchema).min(2),
    thicknessIn: positiveFiniteSchema,
    material: z.enum(["cast_concrete", "cmu_block"]),
    slabToJoistHeightIn: positiveFiniteSchema,
  })
  .refine(
    (wall) => {
      for (let i = 0; i < wall.path.length - 1; i += 1) {
        if (isZeroLengthSegment(wall.path[i]!, wall.path[i + 1]!)) {
          return false;
        }
      }
      return true;
    },
    {
      message: "Foundation wall segments must have non-zero length",
      path: ["path"],
    },
  ) satisfies z.ZodType<FoundationWall>;

export const structuralPostSchema = z.object({
  id: nonEmptyStringSchema,
  position: point2DSchema,
  type: z.enum(["steel_telepost", "wood_post", "concrete_column"]),
  diameterIn: positiveFiniteSchema,
}) satisfies z.ZodType<StructuralPost>;

export const structuralBeamSchema = z
  .object({
    id: nonEmptyStringSchema,
    path: z.tuple([point2DSchema, point2DSchema]),
    dropDepthIn: nonNegativeFiniteSchema,
    widthIn: positiveFiniteSchema,
  })
  .refine((beam) => !isZeroLengthSegment(beam.path[0], beam.path[1]), {
    message: "Structural beam must have non-zero length",
    path: ["path"],
  }) satisfies z.ZodType<StructuralBeam>;

export const hvacSoffitSchema = z
  .object({
    id: nonEmptyStringSchema,
    path: z.tuple([point2DSchema, point2DSchema]),
    dropDepthIn: nonNegativeFiniteSchema,
    widthIn: positiveFiniteSchema,
  })
  .refine((soffit) => !isZeroLengthSegment(soffit.path[0], soffit.path[1]), {
    message: "HVAC soffit must have non-zero length",
    path: ["path"],
  }) satisfies z.ZodType<HvacSoffit>;

export const electricalPanelSchema = z.object({
  id: nonEmptyStringSchema,
  position: point2DSchema,
  widthIn: positiveFiniteSchema,
  requiredClearanceDepthIn: positiveFiniteSchema,
}) satisfies z.ZodType<ElectricalPanel>;

export const plumbingStubOutSchema = z.object({
  id: nonEmptyStringSchema,
  type: z.enum(["toilet_rough", "sink_drain", "shower_drain", "main_stack"]),
  position: point2DSchema,
}) satisfies z.ZodType<PlumbingStubOut>;

export const windowBuckSchema = z.object({
  id: nonEmptyStringSchema,
  wallId: nonEmptyStringSchema,
  offsetAlongWallIn: nonNegativeFiniteSchema,
  widthIn: positiveFiniteSchema,
  heightIn: positiveFiniteSchema,
  sillHeightAboveSlabIn: nonNegativeFiniteSchema,
  isEgress: z.boolean().optional(),
  windowWellProjectionIn: nonNegativeFiniteSchema.optional(),
  windowWellDepthIn: nonNegativeFiniteSchema.optional(),
}) satisfies z.ZodType<WindowBuck>;

export const existingConditionsSchema = z.object({
  foundationWalls: z.array(foundationWallSchema),
  structuralPosts: z.array(structuralPostSchema),
  structuralBeams: z.array(structuralBeamSchema),
  hvacSoffits: z.array(hvacSoffitSchema),
  utilities: z.object({
    mainElectricalPanel: electricalPanelSchema.optional(),
    plumbingStubOuts: z.array(plumbingStubOutSchema),
  }),
  windowBucks: z.array(windowBuckSchema),
}) satisfies z.ZodType<ExistingConditions>;

export const framedWallSchema = z
  .object({
    id: nonEmptyStringSchema,
    startPoint: point2DSchema,
    endPoint: point2DSchema,
    studSize: z.enum(["2x4", "2x6"]),
    studSpacingIn: z.union([z.literal(16), z.literal(24)]),
    isFurringWall: z.boolean(),
    gapToFoundationIn: nonNegativeFiniteSchema,
    phase: constructionPhaseSchema,
  })
  .refine((wall) => !isZeroLengthSegment(wall.startPoint, wall.endPoint), {
    message: "Framed wall must have non-zero length",
    path: ["endPoint"],
  }) satisfies z.ZodType<FramedWall>;

export const wallOpeningKindSchema = z.enum([
  "interior_door",
  "cased_opening",
  "egress_window",
]) satisfies z.ZodType<WallOpeningKind>;

export const wallOpeningSchema = z.object({
  id: nonEmptyStringSchema,
  wallId: nonEmptyStringSchema,
  kind: wallOpeningKindSchema,
  offsetAlongWallEighths: eighthInchesSchema.nonnegative(),
  widthIn: positiveFiniteSchema,
  heightIn: positiveFiniteSchema,
  sillHeightIn: nonNegativeFiniteSchema.optional(),
  hingeSide: z.enum(["left", "right"]).optional(),
  swingDirection: z.enum(["inward", "outward"]).optional(),
  isEgress: z.boolean().optional(),
}) satisfies z.ZodType<WallOpening>;

export const roomUseSchema = z.enum([
  "habitable",
  "bedroom",
  "bathroom",
  "laundry",
  "hallway",
  "utility",
  "storage",
]) satisfies z.ZodType<RoomUse>;

export const roomSchema = z.object({
  id: nonEmptyStringSchema,
  name: nonEmptyStringSchema,
  boundaryWallIds: z.array(nonEmptyStringSchema),
  targetUse: roomUseSchema,
  finishedCeilingHeightIn: positiveFiniteSchema,
  moistureProtectionRequired: z.boolean(),
  phase: constructionPhaseSchema,
  hasOperableWindow: z.boolean().optional(),
  hasExhaustFanCfm: nonNegativeFiniteSchema.optional(),
  hasSmokeAlarm: z.boolean().optional(),
  hasCoAlarm: z.boolean().optional(),
  polygon: z.array(point2DSchema).min(3).optional(),
  areaSqFt: nonNegativeFiniteSchema.optional(),
  perimeterLf: nonNegativeFiniteSchema.optional(),
}) satisfies z.ZodType<Room>;

export const bathFixtureTypeSchema = z.enum([
  "toilet",
  "vanity",
  "shower",
  "tub_shower",
]) satisfies z.ZodType<BathFixtureType>;

export const bathFixtureSchema = z.object({
  id: nonEmptyStringSchema,
  roomId: nonEmptyStringSchema,
  type: bathFixtureTypeSchema,
  position: point2DSchema,
  widthIn: positiveFiniteSchema,
  depthIn: positiveFiniteSchema,
  rotationDeg: z.union([z.literal(0), z.literal(90), z.literal(180), z.literal(270)]),
}) satisfies z.ZodType<BathFixture>;

export const proposedLayersSchema = z.object({
  framedWalls: z.array(framedWallSchema),
  openings: z.array(wallOpeningSchema),
  rooms: z.array(roomSchema),
  bathFixtures: z.array(bathFixtureSchema),
}) satisfies z.ZodType<ProposedLayers>;

export const projectMetadataSchema = z.object({
  name: nonEmptyStringSchema,
  address: z.string(),
  jurisdiction: z.string(),
  defaultCeilingHeightIn: positiveFiniteSchema,
}) satisfies z.ZodType<ProjectMetadata>;

export const basementProjectSchema = z.object({
  id: nonEmptyStringSchema,
  metadata: projectMetadataSchema,
  existingConditions: existingConditionsSchema,
  proposedLayers: proposedLayersSchema,
}) satisfies z.ZodType<BasementProject>;

export const subgradeDocumentSchema = z.object({
  schemaVersion: z.literal(CURRENT_SCHEMA_VERSION),
  appVersion: nonEmptyStringSchema,
  updatedAtIso: isoDatetimeSchema,
  project: basementProjectSchema,
}) satisfies z.ZodType<SubgradeDocument>;

const basementProjectV0Schema = z.object({
  id: nonEmptyStringSchema,
  metadata: projectMetadataSchema,
  existingConditions: existingConditionsSchema,
  proposedLayers: z.object({
    framedWalls: z.array(framedWallSchema),
    openings: z.array(wallOpeningSchema).optional(),
    rooms: z.array(roomSchema),
    bathFixtures: z.array(bathFixtureSchema),
  }),
});

const subgradeDocumentV0Schema = z.object({
  schemaVersion: z.literal(0),
  appVersion: nonEmptyStringSchema.optional(),
  updatedAtIso: isoDatetimeSchema.optional(),
  project: basementProjectV0Schema,
});

/** Error raised when a Subgrade document fails schema validation or version migration. */
export class DocumentValidationError extends Error {
  readonly errors: string[];

  constructor(errors: string[]) {
    super(`Invalid Subgrade document:\n${errors.map((err) => `- ${err}`).join("\n")}`);
    this.name = "DocumentValidationError";
    this.errors = errors;
  }
}

function formatZodPath(path: readonly (string | number)[]): string {
  if (path.length === 0) {
    return "(root)";
  }

  let formatted = "";
  for (const segment of path) {
    if (typeof segment === "number") {
      formatted += `[${segment}]`;
    } else if (formatted === "") {
      formatted = segment;
    } else {
      formatted += `.${segment}`;
    }
  }
  return formatted;
}

function formatZodIssues(issues: readonly z.ZodIssue[]): string[] {
  return issues.map((issue) => `${formatZodPath(issue.path)}: ${issue.message}`);
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * Wraps a canonical `BasementProject` in a versioned `SubgradeDocument` envelope.
 */
export function createDocument(
  project: BasementProject,
  appVersion = "0.1.0",
): SubgradeDocument {
  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    appVersion,
    updatedAtIso: new Date().toISOString(),
    project,
  };
}

/**
 * Validates and migrates a persisted `.subgrade.json` or `IndexedDB` payload
 * (including bare `M0` `BasementProject` objects) to `CURRENT_SCHEMA_VERSION`.
 *
 * @throws {DocumentValidationError} when the payload is corrupt or has an unsupported version.
 */
export function migrateDocument(rawInput: unknown): SubgradeDocument {
  if (!isPlainRecord(rawInput)) {
    throw new DocumentValidationError([
      "(root): Expected a SubgradeDocument or BasementProject JSON object",
    ]);
  }

  if (!("schemaVersion" in rawInput)) {
    const legacyResult = basementProjectV0Schema.safeParse(rawInput);
    if (!legacyResult.success) {
      throw new DocumentValidationError(formatZodIssues(legacyResult.error.issues));
    }

    const upgradedProject: BasementProject = {
      ...legacyResult.data,
      proposedLayers: {
        ...legacyResult.data.proposedLayers,
        openings: legacyResult.data.proposedLayers.openings ?? [],
      },
    };
    return createDocument(upgradedProject);
  }

  const rawVersion = rawInput.schemaVersion;
  if (rawVersion === 0) {
    const v0Result = subgradeDocumentV0Schema.safeParse(rawInput);
    if (!v0Result.success) {
      throw new DocumentValidationError(formatZodIssues(v0Result.error.issues));
    }

    const upgradedProject: BasementProject = {
      ...v0Result.data.project,
      proposedLayers: {
        ...v0Result.data.project.proposedLayers,
        openings: v0Result.data.project.proposedLayers.openings ?? [],
      },
    };

    return {
      schemaVersion: CURRENT_SCHEMA_VERSION,
      appVersion: v0Result.data.appVersion ?? "0.1.0",
      updatedAtIso: v0Result.data.updatedAtIso ?? new Date().toISOString(),
      project: upgradedProject,
    };
  }

  if (rawVersion === CURRENT_SCHEMA_VERSION) {
    const v1Result = subgradeDocumentSchema.safeParse(rawInput);
    if (!v1Result.success) {
      throw new DocumentValidationError(formatZodIssues(v1Result.error.issues));
    }
    return v1Result.data;
  }

  throw new DocumentValidationError([
    `schemaVersion: Unsupported schema version ${JSON.stringify(rawVersion)} (expected 0 or ${CURRENT_SCHEMA_VERSION})`,
  ]);
}

/**
 * Non-throwing wrapper around `migrateDocument` for UI file import & persistence loaders.
 */
export function safeParseDocument(
  rawInput: unknown,
): { ok: true; document: SubgradeDocument } | { ok: false; errors: string[] } {
  try {
    return {
      ok: true,
      document: migrateDocument(rawInput),
    };
  } catch (error) {
    if (error instanceof DocumentValidationError) {
      return {
        ok: false,
        errors: error.errors,
      };
    }
    return {
      ok: false,
      errors: [error instanceof Error ? error.message : String(error)],
    };
  }
}
