---
name: subgrade-geometry-cad
description: >-
  Use when modifying @subgrade/geometry (EighthInches math, Zod schemas, wall splitting, room solver)
  or the interactive Konva 2D CAD canvas in @subgrade/web.
---

# Subgrade Geometry & 2D CAD Canvas

## Core Geometry Contracts (`packages/geometry`)
- **Units:** `EighthInches` integers only (`COARSE_SNAP_EIGHTHS = 8` for `1"`, `FINE_SNAP_EIGHTHS = 2` for `1/4"`). Use `inchesToEighths`, `eighthsToInches`, and `formatArchitectural`.
- **Segment & Room Math:** Split crossing/T-junction walls deterministically in integer `EighthInches`, drop zero-length segments (`start === end`), and prune degree-1 spurs before extracting minimal planar room cycles.
- **Zod Boundary:** Keep explicit TS interfaces in `packages/geometry/src/types.ts` and bind `zod` schemas in `schema.ts` with `satisfies z.ZodType<...>` so types and runtime validation never drift.

## Konva Canvas Performance (`apps/web`)
- Maintain the 5-layer `react-konva` stack:
  1. Grid (`listening={false}` — never hit-test grid lines)
  2. Existing conditions (`FoundationWall`, beams, soffits, posts, panel, stubs, window bucks)
  3. Proposed layers (`Room` polygons, `FramedWall`, `WallOpening`, `BathFixture`)
  4. Compliance & clearance overlays (`30"x36"` panel zone, `21"` bath clearances, violation rings)
  5. Active tool & snap overlay (`listening={false}`: reticle, ghost line, length HUD)
- Derive `evaluateRules()` in `useMemo`; keep pointer move/drag handlers O(1) or lightweight.

## Targeted Check
`pnpm --filter @subgrade/geometry typecheck && pnpm --filter @subgrade/geometry test`
