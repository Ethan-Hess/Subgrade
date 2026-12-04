import { describe, expect, it } from "vitest";
import {
  CURRENT_SCHEMA_VERSION,
  DocumentValidationError,
  createDocument,
  inchesToEighths,
  migrateDocument,
  safeParseDocument,
  type BasementProject,
} from "./index.js";

function createValidProject(): BasementProject {
  return {
    id: "proj_schema_test",
    metadata: {
      name: "Schema Test Basement",
      address: "123 Alpine Way, South Jordan, UT",
      jurisdiction: "US-UT-SouthJordan",
      defaultCeilingHeightIn: 96,
    },
    existingConditions: {
      foundationWalls: [
        {
          id: "fw1",
          path: [
            { x: 0, y: 0 },
            { x: inchesToEighths(240), y: 0 },
            { x: inchesToEighths(240), y: inchesToEighths(240) },
            { x: 0, y: inchesToEighths(240) },
          ],
          thicknessIn: 8,
          material: "cast_concrete",
          slabToJoistHeightIn: 96,
        },
      ],
      structuralPosts: [
        {
          id: "p1",
          position: { x: inchesToEighths(120), y: inchesToEighths(120) },
          type: "steel_telepost",
          diameterIn: 4,
        },
      ],
      structuralBeams: [
        {
          id: "b1",
          path: [
            { x: 0, y: inchesToEighths(120) },
            { x: inchesToEighths(240), y: inchesToEighths(120) },
          ],
          dropDepthIn: 10,
          widthIn: 7.5,
        },
      ],
      hvacSoffits: [],
      utilities: {
        mainElectricalPanel: {
          id: "ep1",
          position: { x: inchesToEighths(24), y: inchesToEighths(8) },
          widthIn: 14.5,
          requiredClearanceDepthIn: 36,
        },
        plumbingStubOuts: [],
      },
      windowBucks: [],
    },
    proposedLayers: {
      framedWalls: [
        {
          id: "pw1",
          startPoint: { x: inchesToEighths(8), y: inchesToEighths(120) },
          endPoint: { x: inchesToEighths(232), y: inchesToEighths(120) },
          studSize: "2x4",
          studSpacingIn: 16,
          isFurringWall: false,
          gapToFoundationIn: 0,
          phase: "Framed",
        },
      ],
      openings: [
        {
          id: "op1",
          wallId: "pw1",
          kind: "interior_door",
          offsetAlongWallEighths: inchesToEighths(36),
          widthIn: 32,
          heightIn: 80,
          hingeSide: "left",
          swingDirection: "inward",
        },
      ],
      rooms: [
        {
          id: "r1",
          name: "Bedroom 1",
          boundaryWallIds: ["pw1"],
          targetUse: "bedroom",
          finishedCeilingHeightIn: 92,
          moistureProtectionRequired: false,
          phase: "Framed",
          polygon: [
            { x: inchesToEighths(8), y: inchesToEighths(8) },
            { x: inchesToEighths(120), y: inchesToEighths(8) },
            { x: inchesToEighths(120), y: inchesToEighths(120) },
            { x: inchesToEighths(8), y: inchesToEighths(120) },
          ],
          areaSqFt: 87.11,
          perimeterLf: 37.33,
        },
      ],
      bathFixtures: [
        {
          id: "bf1",
          roomId: "r1",
          type: "toilet",
          position: { x: inchesToEighths(48), y: inchesToEighths(48) },
          widthIn: 20,
          depthIn: 28,
          rotationDeg: 0,
        },
      ],
    },
  };
}

describe("@subgrade/geometry schema & migrations", () => {
  it("wraps and validates a v1 SubgradeDocument round-trip", () => {
    const project = createValidProject();
    const doc = createDocument(project, "0.1.0");

    expect(doc.schemaVersion).toBe(CURRENT_SCHEMA_VERSION);
    expect(doc.appVersion).toBe("0.1.0");
    expect(migrateDocument(doc)).toEqual(doc);

    const parsed = safeParseDocument(doc);
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.document).toEqual(doc);
    }
  });

  it("migrates a legacy M0 BasementProject without schemaVersion or openings to v1", () => {
    const valid = createValidProject();
    const legacyM0Project = {
      ...valid,
      proposedLayers: {
        framedWalls: valid.proposedLayers.framedWalls,
        rooms: valid.proposedLayers.rooms,
        bathFixtures: valid.proposedLayers.bathFixtures,
      },
    };

    const migrated = migrateDocument(legacyM0Project);
    expect(migrated.schemaVersion).toBe(1);
    expect(migrated.project.proposedLayers.openings).toEqual([]);
    expect(migrated.project.proposedLayers.framedWalls).toEqual(valid.proposedLayers.framedWalls);
  });

  it("migrates an explicit v0 envelope to v1 with openings backfilled", () => {
    const valid = createValidProject();
    const v0Envelope = {
      schemaVersion: 0,
      project: {
        ...valid,
        proposedLayers: {
          framedWalls: valid.proposedLayers.framedWalls,
          rooms: valid.proposedLayers.rooms,
          bathFixtures: valid.proposedLayers.bathFixtures,
        },
      },
    };

    const migrated = migrateDocument(v0Envelope);
    expect(migrated.schemaVersion).toBe(1);
    expect(migrated.project.proposedLayers.openings).toEqual([]);
  });

  it("rejects non-integer Point2D coordinates and invalid enums with readable field paths", () => {
    const doc = createDocument(createValidProject());
    const invalidDoc = {
      ...doc,
      project: {
        ...doc.project,
        proposedLayers: {
          ...doc.project.proposedLayers,
          framedWalls: [
            {
              ...doc.project.proposedLayers.framedWalls[0],
              startPoint: { x: 12.5, y: 0 },
              studSpacingIn: 12,
            },
          ],
          openings: [
            {
              ...doc.project.proposedLayers.openings[0],
              kind: "sliding_door",
            },
          ],
        },
      },
    };

    expect(() => migrateDocument(invalidDoc)).toThrow(DocumentValidationError);

    const parsed = safeParseDocument(invalidDoc);
    expect(parsed.ok).toBe(false);
    if (!parsed.ok) {
      expect(
        parsed.errors.some((err) =>
          err.startsWith("project.proposedLayers.framedWalls[0].startPoint.x:"),
        ),
      ).toBe(true);
      expect(
        parsed.errors.some((err) =>
          err.startsWith("project.proposedLayers.framedWalls[0].studSpacingIn:"),
        ),
      ).toBe(true);
      expect(
        parsed.errors.some((err) =>
          err.startsWith("project.proposedLayers.openings[0].kind:"),
        ),
      ).toBe(true);
    }
  });

  it("rejects non-object inputs and unsupported schema versions", () => {
    const nullResult = safeParseDocument(null);
    expect(nullResult.ok).toBe(false);

    const futureResult = safeParseDocument({
      schemaVersion: 99,
      project: createValidProject(),
    });
    expect(futureResult.ok).toBe(false);
    if (!futureResult.ok) {
      expect(futureResult.errors[0]).toContain("schemaVersion:");
    }
  });

  it("rejects empty bathFixture.roomId, zero-length segments, and invalid updatedAtIso", () => {
    const doc = createDocument(createValidProject(), "0.1.0");
    const invalid = {
      ...doc,
      updatedAtIso: "not-an-iso-date",
      project: {
        ...doc.project,
        existingConditions: {
          ...doc.project.existingConditions,
          foundationWalls: [
            {
              ...doc.project.existingConditions.foundationWalls[0],
              path: [
                { x: 0, y: 0 },
                { x: 0, y: 0 },
                { x: inchesToEighths(120), y: 0 },
              ],
            },
          ],
          structuralBeams: [
            {
              ...doc.project.existingConditions.structuralBeams[0],
              path: [
                { x: 10, y: 10 },
                { x: 10, y: 10 },
              ],
            },
          ],
          hvacSoffits: [
            {
              id: "hs1",
              path: [
                { x: 20, y: 20 },
                { x: 20, y: 20 },
              ],
              dropDepthIn: 8,
              widthIn: 12,
            },
          ],
        },
        proposedLayers: {
          ...doc.project.proposedLayers,
          framedWalls: [
            {
              ...doc.project.proposedLayers.framedWalls[0],
              startPoint: { x: 40, y: 40 },
              endPoint: { x: 40, y: 40 },
            },
          ],
          bathFixtures: [
            {
              ...doc.project.proposedLayers.bathFixtures[0],
              roomId: "",
            },
          ],
        },
      },
    };

    const parsed = safeParseDocument(invalid);
    expect(parsed.ok).toBe(false);
    if (!parsed.ok) {
      expect(parsed.errors.some((e) => e.startsWith("updatedAtIso:"))).toBe(true);
      expect(
        parsed.errors.some((e) =>
          e.startsWith("project.existingConditions.foundationWalls[0].path:"),
        ),
      ).toBe(true);
      expect(
        parsed.errors.some((e) =>
          e.startsWith("project.existingConditions.structuralBeams[0].path:"),
        ),
      ).toBe(true);
      expect(
        parsed.errors.some((e) =>
          e.startsWith("project.existingConditions.hvacSoffits[0].path:"),
        ),
      ).toBe(true);
      expect(
        parsed.errors.some((e) =>
          e.startsWith("project.proposedLayers.framedWalls[0].endPoint:"),
        ),
      ).toBe(true);
      expect(
        parsed.errors.some((e) =>
          e.startsWith("project.proposedLayers.bathFixtures[0].roomId:"),
        ),
      ).toBe(true);
    }

    const withOffset = safeParseDocument({
      ...doc,
      updatedAtIso: "2026-12-03T19:34:40-07:00",
    });
    expect(withOffset.ok).toBe(true);
  });
});
