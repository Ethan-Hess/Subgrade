import { describe, expect, it } from "vitest";
import {
  detectRoomPolygons,
  inchesToEighths,
  pointInPolygon,
  polygonCentroid,
  reconcileRooms,
  splitWallsAtIntersections,
  type BasementProject,
  type FramedWall,
  type Point2D,
} from "./index.js";

function makeWall(
  id: string,
  startPoint: Point2D,
  endPoint: Point2D,
  overrides: Partial<FramedWall> = {},
): FramedWall {
  return {
    id,
    startPoint,
    endPoint,
    studSize: "2x4",
    studSpacingIn: 16,
    isFurringWall: false,
    gapToFoundationIn: 0,
    phase: "Framed",
    ...overrides,
  };
}

function createBaseProject(overrides: Partial<BasementProject> = {}): BasementProject {
  return {
    id: "proj_rooms_test",
    metadata: {
      name: "Room Solver Test",
      address: "123 Alpine Way, South Jordan, UT",
      jurisdiction: "US-UT-SouthJordan",
      defaultCeilingHeightIn: 96,
    },
    existingConditions: {
      foundationWalls: [],
      structuralPosts: [],
      structuralBeams: [],
      hvacSoffits: [],
      utilities: { plumbingStubOuts: [] },
      windowBucks: [],
    },
    proposedLayers: {
      framedWalls: [],
      openings: [],
      rooms: [],
      bathFixtures: [],
    },
    ...overrides,
  };
}

describe("@subgrade/geometry planar room solver", () => {
  it("resolves a closed 4-wall room with exact areaSqFt and perimeterLf", () => {
    const w = inchesToEighths(120); // 10 ft
    const h = inchesToEighths(144); // 12 ft

    const project = createBaseProject({
      proposedLayers: {
        framedWalls: [
          makeWall("w1", { x: 0, y: 0 }, { x: w, y: 0 }),
          makeWall("w2", { x: w, y: 0 }, { x: w, y: h }),
          makeWall("w3", { x: w, y: h }, { x: 0, y: h }),
          makeWall("w4", { x: 0, y: h }, { x: 0, y: 0 }),
        ],
        openings: [],
        rooms: [],
        bathFixtures: [],
      },
    });

    const detected = detectRoomPolygons(project);
    expect(detected).toHaveLength(1);
    expect(detected[0]!.areaSqFt).toBe(120);
    expect(detected[0]!.perimeterLf).toBe(44);
    expect(detected[0]!.polygon).toHaveLength(4);
    expect(new Set(detected[0]!.boundaryWallIds)).toEqual(new Set(["w1", "w2", "w3", "w4"]));

    const rooms = reconcileRooms(project);
    expect(rooms).toHaveLength(1);
    expect(rooms[0]).toMatchObject({
      id: "room_1",
      name: "Room 1",
      targetUse: "habitable",
      finishedCeilingHeightIn: 96,
      phase: "Unframed",
      areaSqFt: 120,
      perimeterLf: 44,
    });
  });

  it("splits an existing room into 2 rooms and preserves original metadata on the matching side", () => {
    const w = inchesToEighths(240); // 20 ft
    const h = inchesToEighths(240); // 20 ft

    const initialWalls = [
      makeWall("w_n", { x: 0, y: 0 }, { x: w, y: 0 }),
      makeWall("w_e", { x: w, y: 0 }, { x: w, y: h }),
      makeWall("w_s", { x: w, y: h }, { x: 0, y: h }),
      makeWall("w_w", { x: 0, y: h }, { x: 0, y: 0 }),
    ];

    const initialProject = createBaseProject({
      proposedLayers: {
        framedWalls: initialWalls,
        openings: [],
        rooms: [],
        bathFixtures: [],
      },
    });

    const [originalRoom] = reconcileRooms(initialProject);
    expect(originalRoom).toBeDefined();
    const editedRoom = {
      ...originalRoom!,
      id: "room_primary",
      name: "Primary Bedroom",
      targetUse: "bedroom" as const,
      finishedCeilingHeightIn: 90,
      phase: "Drywall & Insulation" as const,
      hasSmokeAlarm: true,
    };

    // Split 20x20 room into 14x20 (left, containing centroid at x=10') and 6x20 (right)
    const splitX = inchesToEighths(168); // 14 ft
    const partition = makeWall("w_mid", { x: splitX, y: 0 }, { x: splitX, y: h });
    const nextWalls = splitWallsAtIntersections(initialWalls, partition);

    const splitProject = createBaseProject({
      proposedLayers: {
        framedWalls: nextWalls,
        openings: [],
        rooms: [editedRoom],
        bathFixtures: [],
      },
    });

    const reconciled = reconcileRooms(splitProject);
    expect(reconciled).toHaveLength(2);

    const primary = reconciled.find((r) => r.id === "room_primary");
    const secondary = reconciled.find((r) => r.id !== "room_primary");

    expect(primary).toMatchObject({
      id: "room_primary",
      name: "Primary Bedroom",
      targetUse: "bedroom",
      finishedCeilingHeightIn: 90,
      phase: "Drywall & Insulation",
      hasSmokeAlarm: true,
      areaSqFt: 280, // 14 * 20
    });
    expect(secondary).toMatchObject({
      name: "Room 1",
      targetUse: "habitable",
      finishedCeilingHeightIn: 96,
      phase: "Unframed",
      areaSqFt: 120, // 6 * 20
    });
  });

  it("prunes dead-end spur walls without breaking neighboring room enclosure", () => {
    const w = inchesToEighths(180); // 15 ft
    const h = inchesToEighths(120); // 10 ft

    const project = createBaseProject({
      proposedLayers: {
        framedWalls: [
          makeWall("w1", { x: 0, y: 0 }, { x: w, y: 0 }),
          makeWall("w2", { x: w, y: 0 }, { x: w, y: h }),
          makeWall("w3", { x: w, y: h }, { x: 0, y: h }),
          makeWall("w4", { x: 0, y: h }, { x: 0, y: 0 }),
          // Dead-end spur attached to w1 and protruding inside
          makeWall("spur_attached", { x: inchesToEighths(60), y: 0 }, { x: inchesToEighths(60), y: inchesToEighths(48) }),
          // Disconnected interior stub
          makeWall("spur_isolated", { x: inchesToEighths(100), y: inchesToEighths(40) }, { x: inchesToEighths(140), y: inchesToEighths(40) }),
        ],
        openings: [],
        rooms: [],
        bathFixtures: [],
      },
    });

    const detected = detectRoomPolygons(project);
    expect(detected).toHaveLength(1);
    expect(detected[0]!.areaSqFt).toBe(150);
    expect(detected[0]!.polygon).toHaveLength(4);
    expect(detected[0]!.boundaryWallIds).not.toContain("spur_attached");
    expect(detected[0]!.boundaryWallIds).not.toContain("spur_isolated");
  });

  it("handles furring wall loops inside a foundation without duplicating shells or sliver rooms", () => {
    const project = createBaseProject({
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
        structuralPosts: [],
        structuralBeams: [],
        hvacSoffits: [],
        utilities: { plumbingStubOuts: [] },
        windowBucks: [],
      },
      proposedLayers: {
        framedWalls: [
          makeWall("fur_n", { x: inchesToEighths(8.5), y: inchesToEighths(8.5) }, { x: inchesToEighths(231.5), y: inchesToEighths(8.5) }, { isFurringWall: true, gapToFoundationIn: 0.5 }),
          makeWall("fur_e", { x: inchesToEighths(231.5), y: inchesToEighths(8.5) }, { x: inchesToEighths(231.5), y: inchesToEighths(231.5) }, { isFurringWall: true, gapToFoundationIn: 0.5 }),
          makeWall("fur_s", { x: inchesToEighths(231.5), y: inchesToEighths(231.5) }, { x: inchesToEighths(8.5), y: inchesToEighths(231.5) }, { isFurringWall: true, gapToFoundationIn: 0.5 }),
          makeWall("fur_w", { x: inchesToEighths(8.5), y: inchesToEighths(231.5) }, { x: inchesToEighths(8.5), y: inchesToEighths(8.5) }, { isFurringWall: true, gapToFoundationIn: 0.5 }),
        ],
        openings: [],
        rooms: [],
        bathFixtures: [],
      },
    });

    const detected = detectRoomPolygons(project);
    expect(detected).toHaveLength(1);
    expect(detected[0]!.boundaryWallIds).toEqual(["fur_n", "fur_e", "fur_s", "fur_w"]);
    expect(detected[0]!.areaSqFt).toBeCloseTo((223 * 223) / 144, 4);
  });

  it("computes pointInPolygon and polygonCentroid accurately", () => {
    const rect: Point2D[] = [
      { x: 0, y: 0 },
      { x: inchesToEighths(120), y: 0 },
      { x: inchesToEighths(120), y: inchesToEighths(80) },
      { x: 0, y: inchesToEighths(80) },
    ];

    expect(polygonCentroid(rect)).toEqual({
      x: inchesToEighths(60),
      y: inchesToEighths(40),
    });
    expect(pointInPolygon({ x: inchesToEighths(60), y: inchesToEighths(40) }, rect)).toBe(true);
    expect(pointInPolygon({ x: 0, y: inchesToEighths(40) }, rect)).toBe(true);
    expect(pointInPolygon({ x: inchesToEighths(121), y: inchesToEighths(40) }, rect)).toBe(false);
  });

  it("resolves SAMPLE_UTAH_PROJECT deterministically into Main Living / Rec and Basement Bathroom", () => {
    const sampleUtahProject = createBaseProject({
      id: "proj_utah_basement_001",
      existingConditions: {
        foundationWalls: [
          {
            id: "fw1",
            path: [
              { x: 0, y: 0 },
              { x: inchesToEighths(480), y: 0 },
              { x: inchesToEighths(480), y: inchesToEighths(360) },
              { x: 0, y: inchesToEighths(360) },
            ],
            thicknessIn: 8,
            material: "cast_concrete",
            slabToJoistHeightIn: 96,
          },
        ],
        structuralPosts: [],
        structuralBeams: [],
        hvacSoffits: [],
        utilities: { plumbingStubOuts: [] },
        windowBucks: [],
      },
      proposedLayers: {
        framedWalls: [
          makeWall("pw1", { x: inchesToEighths(8), y: inchesToEighths(8.5) }, { x: inchesToEighths(472), y: inchesToEighths(8.5) }, { isFurringWall: true, gapToFoundationIn: 0.5 }),
          makeWall("pw2", { x: inchesToEighths(340), y: inchesToEighths(180) }, { x: inchesToEighths(340), y: inchesToEighths(352) }),
          makeWall("pw3", { x: inchesToEighths(340), y: inchesToEighths(180) }, { x: inchesToEighths(472), y: inchesToEighths(180) }),
        ],
        openings: [],
        rooms: [
          {
            id: "room_living",
            name: "Main Living / Rec",
            boundaryWallIds: ["pw1"],
            targetUse: "habitable",
            finishedCeilingHeightIn: 94,
            moistureProtectionRequired: false,
            phase: "Framed",
          },
          {
            id: "room_bath",
            name: "Basement Bathroom",
            boundaryWallIds: ["pw2", "pw3"],
            targetUse: "bathroom",
            finishedCeilingHeightIn: 84,
            moistureProtectionRequired: true,
            phase: "Rough-In",
            hasExhaustFanCfm: 80,
          },
        ],
        bathFixtures: [],
      },
    });

    const resolved = reconcileRooms(sampleUtahProject);
    expect(resolved).toHaveLength(2);

    const living = resolved.find((r) => r.id === "room_living");
    const bath = resolved.find((r) => r.id === "room_bath");

    expect(living).toMatchObject({
      id: "room_living",
      name: "Main Living / Rec",
      targetUse: "habitable",
      finishedCeilingHeightIn: 94,
      phase: "Framed",
      areaSqFt: 1025, // 40*30 - (140*180)/144 = 1200 - 175
      perimeterLf: 140,
    });
    expect(living?.polygon).toHaveLength(6);

    expect(bath).toMatchObject({
      id: "room_bath",
      name: "Basement Bathroom",
      targetUse: "bathroom",
      finishedCeilingHeightIn: 84,
      moistureProtectionRequired: true,
      phase: "Rough-In",
      hasExhaustFanCfm: 80,
      areaSqFt: 175,
    });
    expect(bath?.polygon).toHaveLength(4);
  });
});
