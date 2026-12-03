# M1-02: Exact `EighthInches` Wall Splitting & Face/Anchor Snapping

| Field | Value |
| :--- | :--- |
| **Ticket ID** | `M1-02` |
| **Milestone** | Milestone 1 — Interactive 2D CAD Core & Local Persistence |
| **Status** | `DONE` |
| **Depends On** | `M1-01` |
| **Packages** | `@subgrade/geometry` |
| **Requirements** | `FR-CAD-01`, `FR-CAD-03`, `NFR-PREC-01` |

---

## 1. Goal

Implement deterministic 2D segment math in exact `EighthInches` so drawing intersecting walls, T-junctions, or collinear extensions splits segments cleanly and cursor snapping supports endpoints, midpoints, wall faces, and angle locking.

---

## 2. Technical Specification

### 2.1 Segment Intersection & Splitting (`packages/geometry/src/segments.ts`)
- Implement exact 2D segment helpers operating on `Point2D` (`EighthInches` integers):
  - `segmentLengthEighths(a: Point2D, b: Point2D): number`
  - `isZeroLengthSegment(a: Point2D, b: Point2D): boolean`
  - `segmentIntersection(a1: Point2D, a2: Point2D, b1: Point2D, b2: Point2D)`:
    - Returns `{ kind: "none" }`, `{ kind: "point"; point: Point2D; tA: number; tB: number }`, or `{ kind: "collinear"; overlapStart: Point2D; overlapEnd: Point2D }`.
    - Rounds non-grid intersection points deterministically to nearest integer `EighthInches` without mutating input segments.
  - `splitWallsAtIntersections(existingWalls: readonly FramedWall[], incomingWall: FramedWall): FramedWall[]`:
    - Splits both `incomingWall` and any intersected `existingWalls` at T-junctions and X-crossings.
    - Merges or splits collinear overlapping segments cleanly without creating duplicate/overlapping wall segments.
    - Discards zero-length degenerate segments (`startPoint === endPoint`).
    - Assigns deterministic, unique IDs to split sub-segments (e.g., `${wall.id}__seg_0`, `${wall.id}__seg_1`) and preserves `studSize`, `studSpacingIn`, `isFurringWall`, `gapToFoundationIn`, and `phase`.
    - Re-anchors or clamps any affected `WallOpening` offsets if helper `reconcileOpeningsAfterWallSplit` is provided.

### 2.2 Face & Anchor Snapping + Angle Constraints
- `projectPointOntoSegment(point: Point2D, a: Point2D, b: Point2D): { point: Point2D; distanceEighths: number; t: number }`
- `snapPointWithAnchorsAndFaces(candidate, options)`:
  - Priority order within `thresholdEighths`:
    1. Wall / foundation endpoints (`"endpoint"`)
    2. Segment midpoints (`"midpoint"`)
    3. Perpendicular / nearest projection onto existing wall centerlines or faces (`"face"`)
    4. Grid fallback (`snapPointToGrid(candidate, gridStep)`) (`"grid"`)
  - Returns `{ point: Point2D; snapKind: "endpoint" | "midpoint" | "face" | "grid"; sourceEntityId?: string }` so the UI can draw an accurate snap reticle.
- `constrainSegmentAngle(start: Point2D, end: Point2D, stepDeg = 45): Point2D` (for Shift-ortho/45° drafting).
- `projectOpeningOnWall(wallStart: Point2D, wallEnd: Point2D, cursor: Point2D, openingWidthIn: number): EighthInches` — returns clamped integer offset along the host wall so openings never overhang wall endpoints.

---

## 3. Files to Create / Modify

- `[NEW]` `packages/geometry/src/segments.ts`
- `[MODIFY]` `packages/geometry/src/index.ts`
- `[NEW]` `packages/geometry/src/segments.test.ts`

---

## 4. Acceptance Criteria

1. Crossing walls (`X`), T-junctions (endpoint landing mid-wall), and collinear overlaps split cleanly into non-overlapping segments with integer `EighthInches` coordinates.
2. Zero-length segments are never emitted.
3. `snapPointWithAnchorsAndFaces` prioritizes endpoints > midpoints > wall faces > grid, returning the matched `snapKind`.
4. Unit & property tests cover orthogonal, 45°, arbitrary-angle, collinear, and degenerate edge cases.

---

## 5. Verification

```bash
pnpm --filter @subgrade/geometry typecheck
pnpm --filter @subgrade/geometry test
pnpm --filter @subgrade/geometry build
```

---

## 6. Session Handoff Notes

- **Completed:** `2026-12-02`
- **Files Touched:**
  - `packages/geometry/src/segments.ts` (implemented `segmentLengthEighths`, `isZeroLengthSegment`, `segmentIntersection`, `splitWallsAtIntersections`, `reconcileOpeningsAfterWallSplit`, `projectPointOntoSegment`, `snapPointWithAnchorsAndFaces`, `constrainSegmentAngle`, `projectOpeningOnWall`)
  - `packages/geometry/src/index.ts` (re-exported `./segments.js`)
  - `packages/geometry/src/segments.test.ts` (8 test cases including deterministic 40-trial randomized property tests across orthogonal, 45°, and arbitrary-angle wall networks)
- **Verification:** `pnpm typecheck && pnpm test && pnpm build` passed across all workspace packages (`@subgrade/geometry` 16/16 tests, `@subgrade/rule-engine` 1/1 test, `@subgrade/takeoff` 3/3 tests, `@subgrade/web` build & typecheck clean).
- **Exact Next Step:** Start `M1-03` (Planar Cycle Detection & Automatic Room Polygon Solver in `packages/geometry/src/rooms.ts`).
