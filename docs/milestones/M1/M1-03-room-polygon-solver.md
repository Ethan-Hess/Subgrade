# M1-03: Planar Cycle Detection & Automatic Room Polygon Solver

| Field | Value |
| :--- | :--- |
| **Ticket ID** | `M1-03` |
| **Milestone** | Milestone 1 — Interactive 2D CAD Core & Local Persistence |
| **Status** | `TODO` |
| **Depends On** | `M1-02` |
| **Packages** | `@subgrade/geometry` |
| **Requirements** | `FR-CAD-04`, `NFR-PREC-01` |

---

## 1. Goal

Automatically detect enclosed room polygons from `FoundationWall` and `FramedWall` graphs and reconcile user-edited `Room` metadata (`name`, `targetUse`, `finishedCeilingHeightIn`, `phase`) across wall edits.

---

## 2. Technical Specification

### 2.1 Planar Graph & Minimal Cycle Extraction (`packages/geometry/src/rooms.ts`)
- Collect edges from:
  - `FoundationWall.path` segments (each consecutive pair, plus closing edge if closed perimeter).
  - `FramedWall` segments.
- Normalize/split all participating edges at intersections (reusing `M1-02` utilities) so T-junctions where a framed wall meets a foundation wall or another framed wall form shared graph vertices.
- Iteratively prune degree-1 vertices (dead-end spur walls) before face traversal so unfinished stubs don't disrupt room loops.
- Extract minimal planar faces using directed half-edge traversal sorted counter-clockwise by edge angle at each vertex:
  - Discard the unbounded outer perimeter face (identified by negative signed shoelace area or largest bounding enclosure).
  - Deduplicate cycles and discard degenerate zero-area faces (`areaSqFt < 1`).
  - Compute for each face: `polygon: Point2D[]`, `boundaryWallIds: string[]`, `areaSqFt: number` (via `polygonAreaSqIn / 144`), and `perimeterLf: number` (sum of segment lengths `/ 96`).

### 2.2 Room Metadata Reconciliation
- Implement `pointInPolygon(point: Point2D, polygon: readonly Point2D[]): boolean` and `polygonCentroid(polygon: readonly Point2D[]): Point2D`.
- Implement `reconcileRooms(project: BasementProject): Room[]`:
  - Matches each newly detected cycle against `project.proposedLayers.rooms` by:
    1. Highest `boundaryWallIds` Jaccard overlap, or
    2. Existing room centroid falling inside the new polygon.
  - Preserves matched `id`, `name`, `targetUse`, `finishedCeilingHeightIn`, `moistureProtectionRequired`, `phase`, `hasOperableWindow`, `hasExhaustFanCfm`, `hasSmokeAlarm`, `hasCoAlarm`.
  - Creates default `Room` records (`targetUse: "habitable"`, `finishedCeilingHeightIn: project.metadata.defaultCeilingHeightIn`, `phase: "Unframed"`, deterministic `id` / `"Room 1"`, `"Room 2"`, ...) for newly closed loops.

### 2.3 Risk Mitigation (from `ROADMAP.md`)
- Handle furring walls offset `0.5"` from `FoundationWall` cleanly: if a furring wall does not touch the foundation wall at endpoints, verify whether furring walls inside an outer foundation loop form a valid inner room without falsely creating micro-sliver rooms (`areaSqFt < 2` or configurable threshold), or snap/bridge appropriately in tests. Document exact behavior in `rooms.ts`.

---

## 3. Files to Create / Modify

- `[NEW]` `packages/geometry/src/rooms.ts`
- `[MODIFY]` `packages/geometry/src/index.ts`
- `[NEW]` `packages/geometry/src/rooms.test.ts`

---

## 4. Acceptance Criteria

1. Drawing 4 connected walls automatically resolves a closed `Room` with exact `areaSqFt` and `perimeterLf`.
2. Splitting an existing room with a partition wall produces 2 rooms while retaining the original room's metadata on the matching side.
3. Dead-end wall stubs do not break enclosure detection for neighboring rooms.
4. `SAMPLE_UTAH_PROJECT` resolves expected rooms deterministically.

---

## 5. Verification

```bash
pnpm --filter @subgrade/geometry typecheck
pnpm --filter @subgrade/geometry test
pnpm --filter @subgrade/geometry build
```

---

## 6. Session Handoff Notes

_Update this section when completing or pausing the ticket._
