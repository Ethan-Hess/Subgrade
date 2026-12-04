import { describe, expect, it } from "vitest";
import {
  COARSE_SNAP_EIGHTHS,
  FINE_SNAP_EIGHTHS,
  constrainSegmentAngle,
  inchesToEighths,
  isZeroLengthSegment,
  projectOpeningOnWall,
  projectPointOntoSegment,
  reconcileOpeningsAfterWallSplit,
  segmentIntersection,
  segmentLengthEighths,
  snapPointWithAnchorsAndFaces,
  splitWallsAtIntersections,
  type FoundationWall,
  type FramedWall,
  type Point2D,
  type WallOpening,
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

function createMulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

describe("@subgrade/geometry segments & snapping", () => {
  it("computes segment lengths and detects zero-length segments", () => {
    const a = { x: 0, y: 0 };
    const b = { x: inchesToEighths(30), y: inchesToEighths(40) };
    expect(segmentLengthEighths(a, b)).toBe(inchesToEighths(50));
    expect(isZeroLengthSegment(a, a)).toBe(true);
    expect(isZeroLengthSegment(a, b)).toBe(false);
  });

  it("detects orthogonal, T-junction, collinear, arbitrary-angle, and degenerate intersections", () => {
    // Orthogonal X-crossing
    expect(
      segmentIntersection(
        { x: 0, y: 80 },
        { x: 160, y: 80 },
        { x: 80, y: 0 },
        { x: 80, y: 160 },
      ),
    ).toEqual({
      kind: "point",
      point: { x: 80, y: 80 },
      tA: 0.5,
      tB: 0.5,
    });

    // T-junction
    expect(
      segmentIntersection(
        { x: 0, y: 80 },
        { x: 160, y: 80 },
        { x: 40, y: 0 },
        { x: 40, y: 80 },
      ),
    ).toEqual({
      kind: "point",
      point: { x: 40, y: 80 },
      tA: 0.25,
      tB: 1,
    });

    // Parallel offset -> none
    expect(
      segmentIntersection(
        { x: 0, y: 0 },
        { x: 160, y: 0 },
        { x: 0, y: 16 },
        { x: 160, y: 16 },
      ),
    ).toEqual({ kind: "none" });

    // Collinear disjoint -> none
    expect(
      segmentIntersection(
        { x: 0, y: 0 },
        { x: 80, y: 0 },
        { x: 96, y: 0 },
        { x: 160, y: 0 },
      ),
    ).toEqual({ kind: "none" });

    // Collinear touching at endpoint -> point
    expect(
      segmentIntersection(
        { x: 0, y: 0 },
        { x: 80, y: 0 },
        { x: 80, y: 0 },
        { x: 160, y: 0 },
      ),
    ).toEqual({
      kind: "point",
      point: { x: 80, y: 0 },
      tA: 1,
      tB: 0,
    });

    // Collinear partial overlap -> collinear
    expect(
      segmentIntersection(
        { x: 0, y: 0 },
        { x: 120, y: 0 },
        { x: 160, y: 0 },
        { x: 80, y: 0 },
      ),
    ).toEqual({
      kind: "collinear",
      overlapStart: { x: 80, y: 0 },
      overlapEnd: { x: 120, y: 0 },
    });

    // Arbitrary-angle non-grid intersection rounds deterministically to integer EighthInches
    const a1 = { x: 0, y: 0 };
    const a2 = { x: 80, y: 40 };
    const b1 = { x: 20, y: 0 };
    const b2 = { x: 30, y: 80 };
    const arb = segmentIntersection(a1, a2, b1, b2);
    expect(arb.kind).toBe("point");
    if (arb.kind === "point") {
      expect(Number.isInteger(arb.point.x)).toBe(true);
      expect(Number.isInteger(arb.point.y)).toBe(true);
      expect(arb.point).toEqual({ x: 21, y: 11 });
    }
    // Input points untouched
    expect(a1).toEqual({ x: 0, y: 0 });
    expect(a2).toEqual({ x: 80, y: 40 });

    // Zero-length segment -> none
    expect(
      segmentIntersection({ x: 16, y: 16 }, { x: 16, y: 16 }, { x: 0, y: 16 }, { x: 32, y: 16 }),
    ).toEqual({ kind: "none" });
  });

  it("splits walls cleanly at X-crossings and T-junctions while preserving metadata", () => {
    const horizontal = makeWall(
      "w_h",
      { x: 0, y: 80 },
      { x: 160, y: 80 },
      { studSize: "2x6", studSpacingIn: 24, isFurringWall: true, gapToFoundationIn: 0.5, phase: "Rough-In" },
    );
    const crossing = makeWall("w_v", { x: 80, y: 0 }, { x: 80, y: 160 });

    const afterCross = splitWallsAtIntersections([horizontal], crossing);
    expect(afterCross).toHaveLength(4);
    expect(afterCross.map((w) => w.id)).toEqual([
      "w_h__seg_0",
      "w_h__seg_1",
      "w_v__seg_0",
      "w_v__seg_1",
    ]);
    expect(afterCross[0]).toMatchObject({
      startPoint: { x: 0, y: 80 },
      endPoint: { x: 80, y: 80 },
      studSize: "2x6",
      studSpacingIn: 24,
      isFurringWall: true,
      gapToFoundationIn: 0.5,
      phase: "Rough-In",
    });

    // T-junction landing mid-segment splits only the target wall
    const base = makeWall("w_base", { x: 0, y: 0 }, { x: 160, y: 0 });
    const stem = makeWall("w_stem", { x: 40, y: 96 }, { x: 40, y: 0 });
    const afterTee = splitWallsAtIntersections([base], stem);
    expect(afterTee).toHaveLength(3);
    expect(afterTee.map((w) => [w.id, w.startPoint, w.endPoint])).toEqual([
      ["w_base__seg_0", { x: 0, y: 0 }, { x: 40, y: 0 }],
      ["w_base__seg_1", { x: 40, y: 0 }, { x: 160, y: 0 }],
      ["w_stem", { x: 40, y: 96 }, { x: 40, y: 0 }],
    ]);
  });

  it("handles collinear overlaps without duplicate or overlapping segments and discards zero-length inputs", () => {
    // Partial overlap
    const w1 = makeWall("w1", { x: 0, y: 0 }, { x: 120, y: 0 });
    const w2 = makeWall("w2", { x: 80, y: 0 }, { x: 200, y: 0 });
    const merged = splitWallsAtIntersections([w1], w2);
    expect(
      merged.map((w) => [w.startPoint, w.endPoint]),
    ).toEqual([
      [{ x: 0, y: 0 }, { x: 80, y: 0 }],
      [{ x: 80, y: 0 }, { x: 120, y: 0 }],
      [{ x: 120, y: 0 }, { x: 200, y: 0 }],
    ]);

    // Fully contained incoming wall does not duplicate the overlapped span
    const contained = splitWallsAtIntersections(
      [makeWall("w_long", { x: 0, y: 0 }, { x: 160, y: 0 })],
      makeWall("w_short", { x: 40, y: 0 }, { x: 120, y: 0 }),
    );
    expect(contained.map((w) => [w.startPoint, w.endPoint])).toEqual([
      [{ x: 0, y: 0 }, { x: 40, y: 0 }],
      [{ x: 40, y: 0 }, { x: 120, y: 0 }],
      [{ x: 120, y: 0 }, { x: 160, y: 0 }],
    ]);

    // T-junction on incoming wall propagates split onto collinearly overlapping existing wall
    const withJunction = splitWallsAtIntersections(
      [
        makeWall("w_horiz", { x: 0, y: 0 }, { x: 160, y: 0 }),
        makeWall("w_vert", { x: 80, y: -80 }, { x: 80, y: 0 }),
      ],
      makeWall("w_cover", { x: 40, y: 0 }, { x: 120, y: 0 }),
    );
    const horizPieces = withJunction.filter((w) => w.startPoint.y === 0 && w.endPoint.y === 0);
    expect(horizPieces.map((w) => [w.startPoint.x, w.endPoint.x])).toEqual([
      [0, 40],
      [40, 80],
      [80, 120],
      [120, 160],
    ]);

    // Zero-length incoming & existing walls are discarded
    const clean = splitWallsAtIntersections(
      [makeWall("zero_existing", { x: 10, y: 10 }, { x: 10, y: 10 }), w1],
      makeWall("zero_incoming", { x: 50, y: 50 }, { x: 50, y: 50 }),
    );
    expect(clean).toHaveLength(1);
    expect(clean[0]!.id).toBe("w1");
  });

  it("satisfies integer, non-degeneracy, unique-ID, and non-overlap invariants across randomized wall networks", () => {
    const rand = createMulberry32(0x5eb62a1);

    for (let trial = 0; trial < 40; trial += 1) {
      let walls: FramedWall[] = [];
      const wallCount = 12;

      for (let idx = 0; idx < wallCount; idx += 1) {
        const mode = idx % 3;
        const x1 = Math.floor(rand() * 20) * 8;
        const y1 = Math.floor(rand() * 20) * 8;
        let x2 = x1;
        let y2 = y1;

        if (mode === 0) {
          // Orthogonal
          if (rand() < 0.5) {
            x2 = Math.floor(rand() * 20) * 8;
          } else {
            y2 = Math.floor(rand() * 20) * 8;
          }
        } else if (mode === 1) {
          // 45-degree
          const delta = (Math.floor(rand() * 12) - 6) * 8;
          const signY = rand() < 0.5 ? 1 : -1;
          x2 = x1 + delta;
          y2 = y1 + delta * signY;
        } else {
          // Arbitrary angle
          x2 = Math.floor(rand() * 20) * 8;
          y2 = Math.floor(rand() * 20) * 8;
        }

        const candidate = makeWall(`w_${trial}_${idx}`, { x: x1, y: y1 }, { x: x2, y: y2 });
        walls = splitWallsAtIntersections(walls, candidate);
      }

      const ids = new Set<string>();
      for (const wall of walls) {
        expect(Number.isInteger(wall.startPoint.x)).toBe(true);
        expect(Number.isInteger(wall.startPoint.y)).toBe(true);
        expect(Number.isInteger(wall.endPoint.x)).toBe(true);
        expect(Number.isInteger(wall.endPoint.y)).toBe(true);
        expect(isZeroLengthSegment(wall.startPoint, wall.endPoint)).toBe(false);
        expect(ids.has(wall.id)).toBe(false);
        ids.add(wall.id);
      }

      for (let i = 0; i < walls.length; i += 1) {
        for (let j = i + 1; j < walls.length; j += 1) {
          const hit = segmentIntersection(
            walls[i]!.startPoint,
            walls[i]!.endPoint,
            walls[j]!.startPoint,
            walls[j]!.endPoint,
          );
          expect(hit.kind).not.toBe("collinear");
        }
      }
    }
  });

  it("reconciles WallOpening references and offsets after a host wall splits", () => {
    const prevWall = makeWall("pw1", { x: 0, y: 0 }, { x: inchesToEighths(240), y: 0 });
    const crossWall = makeWall(
      "pw2",
      { x: inchesToEighths(120), y: -80 },
      { x: inchesToEighths(120), y: 80 },
    );
    const nextWalls = splitWallsAtIntersections([prevWall], crossWall);

    const openings: WallOpening[] = [
      {
        id: "op_left",
        wallId: "pw1",
        kind: "interior_door",
        offsetAlongWallEighths: inchesToEighths(30),
        widthIn: 32,
        heightIn: 80,
      },
      {
        id: "op_right_edge",
        wallId: "pw1",
        kind: "cased_opening",
        offsetAlongWallEighths: inchesToEighths(180),
        widthIn: 48,
        heightIn: 80,
      },
    ];

    const reconciled = reconcileOpeningsAfterWallSplit(openings, [prevWall], nextWalls);
    expect(reconciled[0]).toMatchObject({
      id: "op_left",
      wallId: "pw1__seg_0",
      offsetAlongWallEighths: inchesToEighths(30),
    });
    expect(reconciled[1]).toMatchObject({
      id: "op_right_edge",
      wallId: "pw1__seg_1",
      offsetAlongWallEighths: inchesToEighths(60),
    });
  });

  it("projects points onto segments and enforces snap priority: endpoint > midpoint > face > grid", () => {
    const proj = projectPointOntoSegment(
      { x: 40, y: 24 },
      { x: 0, y: 0 },
      { x: 160, y: 0 },
    );
    expect(proj).toEqual({
      point: { x: 40, y: 0 },
      distanceEighths: 24,
      t: 0.25,
    });

    const wall = makeWall("pw1", { x: 0, y: 0 }, { x: 160, y: 0 });
    const foundation: FoundationWall = {
      id: "fw1",
      path: [
        { x: 0, y: 80 },
        { x: 320, y: 80 },
        { x: 320, y: 240 },
        { x: 0, y: 240 },
      ],
      thicknessIn: 8,
      material: "cast_concrete",
      slabToJoistHeightIn: 96,
    };

    // 1. Endpoint wins over face/midpoint/grid when within threshold
    expect(
      snapPointWithAnchorsAndFaces(
        { x: 5, y: 3 },
        { framedWalls: [wall], thresholdEighths: 8 },
      ),
    ).toEqual({
      point: { x: 0, y: 0 },
      snapKind: "endpoint",
      sourceEntityId: "pw1",
    });

    // 2. Midpoint wins over face/grid when within threshold
    expect(
      snapPointWithAnchorsAndFaces(
        { x: 83, y: 2 },
        { framedWalls: [wall], thresholdEighths: 8 },
      ),
    ).toEqual({
      point: { x: 80, y: 0 },
      snapKind: "midpoint",
      sourceEntityId: "pw1",
    });

    // 3. Face/centerline wins over grid when within threshold
    expect(
      snapPointWithAnchorsAndFaces(
        { x: 42, y: 3 },
        { framedWalls: [wall], thresholdEighths: 8 },
      ),
    ).toEqual({
      point: { x: 42, y: 0 },
      snapKind: "face",
      sourceEntityId: "pw1",
    });

    // Foundation wall offset face snap (8" thick => 4" = 32 eighths from centerline y=80 -> y=112)
    expect(
      snapPointWithAnchorsAndFaces(
        { x: 110, y: 115 },
        { foundationWalls: [foundation], thresholdEighths: 8 },
      ),
    ).toEqual({
      point: { x: 110, y: 112 },
      snapKind: "face",
      sourceEntityId: "fw1",
    });

    // Foundation closing edge midpoint (x=0, y=160)
    expect(
      snapPointWithAnchorsAndFaces(
        { x: 2, y: 163 },
        { foundationWalls: [foundation], thresholdEighths: 8 },
      ),
    ).toEqual({
      point: { x: 0, y: 160 },
      snapKind: "midpoint",
      sourceEntityId: "fw1",
    });

    // 4. Grid fallback outside threshold
    expect(
      snapPointWithAnchorsAndFaces(
        { x: 201, y: 203 },
        { framedWalls: [wall], gridStep: COARSE_SNAP_EIGHTHS, thresholdEighths: 8 },
      ),
    ).toEqual({
      point: { x: 200, y: 200 },
      snapKind: "grid",
    });

    expect(
      snapPointWithAnchorsAndFaces(
        { x: 201, y: 203 },
        { framedWalls: [wall], gridStep: FINE_SNAP_EIGHTHS, thresholdEighths: 8 },
      ),
    ).toEqual({
      point: { x: 202, y: 204 },
      snapKind: "grid",
    });
  });

  it("constrains segment angles to 45-degree increments and clamps opening projections", () => {
    const start = { x: 16, y: 16 };

    // Near horizontal (0°)
    const horiz = constrainSegmentAngle(start, { x: 116, y: 21 }, 45);
    expect(horiz.y).toBe(16);
    expect(horiz.x).toBeGreaterThan(16);

    // Near vertical (90°)
    const vert = constrainSegmentAngle(start, { x: 19, y: 116 }, 45);
    expect(vert.x).toBe(16);
    expect(vert.y).toBeGreaterThan(16);

    // Near 45° diagonal: |dx| === |dy|
    const diag = constrainSegmentAngle(start, { x: 96, y: 92 }, 45);
    expect(diag.x - start.x).toBe(diag.y - start.y);

    // Zero-length input stays unchanged
    expect(constrainSegmentAngle(start, start, 45)).toEqual(start);

    // Opening projection centered & clamped to host wall bounds
    const wStart = { x: 0, y: 0 };
    const wEnd = { x: inchesToEighths(120), y: 0 };
    expect(
      projectOpeningOnWall(wStart, wEnd, { x: inchesToEighths(60), y: 0 }, 32),
    ).toBe(inchesToEighths(44));
    expect(projectOpeningOnWall(wStart, wEnd, { x: 0, y: 0 }, 32)).toBe(0);
    expect(
      projectOpeningOnWall(wStart, wEnd, { x: inchesToEighths(120), y: 0 }, 32),
    ).toBe(inchesToEighths(88));
    expect(
      projectOpeningOnWall(wStart, { x: inchesToEighths(24), y: 0 }, { x: 80, y: 0 }, 32),
    ).toBe(0);
  });

  it("reconciles openings on a dropped collinear duplicate child to the surviving collinear wall", () => {
    const existingWall = makeWall("w_existing", { x: 0, y: 0 }, { x: inchesToEighths(120), y: 0 });
    const prevWall = makeWall("w_split", { x: 0, y: 0 }, { x: inchesToEighths(240), y: 0 });

    // Split w_split at x = 120": w_split__seg_0 (0..120) is dropped as a duplicate of w_existing,
    // leaving only w_existing (0..120) and w_split__seg_1 (120..240).
    const nextWalls = [
      existingWall,
      makeWall("w_split__seg_1", { x: inchesToEighths(120), y: 0 }, { x: inchesToEighths(240), y: 0 }),
    ];

    const openings: WallOpening[] = [
      {
        id: "op_dropped_span",
        wallId: "w_split",
        kind: "interior_door",
        offsetAlongWallEighths: inchesToEighths(40),
        widthIn: 32,
        heightIn: 80,
      },
      {
        id: "op_surviving_span",
        wallId: "w_split",
        kind: "interior_door",
        offsetAlongWallEighths: inchesToEighths(160),
        widthIn: 32,
        heightIn: 80,
      },
    ];

    const reconciled = reconcileOpeningsAfterWallSplit(
      openings,
      [existingWall, prevWall],
      nextWalls,
    );

    expect(reconciled[0]).toMatchObject({
      id: "op_dropped_span",
      wallId: "w_existing",
      offsetAlongWallEighths: inchesToEighths(40),
    });
    expect(reconciled[1]).toMatchObject({
      id: "op_surviving_span",
      wallId: "w_split__seg_1",
      offsetAlongWallEighths: inchesToEighths(40),
    });
  });

  it("rounds coordinates in constrainSegmentAngle early return", () => {
    const start = { x: 0, y: 0 };
    const result = constrainSegmentAngle(start, { x: 10.6, y: -0.2 }, 0);
    expect(result).toEqual({ x: 11, y: 0 });
    expect(Object.is(result.y, -0)).toBe(false);
  });
});
