# M1-06: Parametric Wall Openings & Bathroom Fixture Presets

| Field | Value |
| :--- | :--- |
| **Ticket ID** | `M1-06` |
| **Milestone** | Milestone 1 — Interactive 2D CAD Core & Local Persistence |
| **Status** | `TODO` |
| **Depends On** | `M1-04`, `M1-05` |
| **Packages** | `@subgrade/web` |
| **Requirements** | `FR-CAD-03`, `FR-CAD-05` |

---

## 1. Goal

Enable parametric placement, rotation, dragging, and architectural CAD symbol rendering for `WallOpening` (doors, cased openings, egress windows) and `BathFixture` presets (toilet, vanity, shower, tub/shower).

---

## 2. Technical Specification

### 2.1 Presets Catalog (`apps/web/src/presets/cadPresets.ts`)
- **Opening Presets:**
  - Interior Pre-hung Door (`28"`, `30"`, `32"`, `36"` wide × `80"` tall)
  - Cased Opening (`36"`, `48"`, `60"` wide × `80"` tall)
  - Egress Window (`36"` wide × `36"` tall, `42"` max sill default; `30"x42"` variant)
- **Bathroom Fixture Presets (`FR-CAD-05`):**
  - Toilet: `30"x30"` envelope (`15"` side centerline indicator, `21"` front clearance box)
  - Vanity: `30"`, `36"`, `48"`, `60"` widths × `21"` depth + `21"` front clearance box
  - Shower: `32"x32"` minimum / `36"x36"` standard
  - Tub/Shower: `30"x60"`

### 2.2 Canvas Symbols & Placement Interaction
- **`apps/web/src/components/canvas/OpeningShape.tsx`:**
  - Projects opening along host `FramedWall` (or `FoundationWall` for egress window) at `offsetAlongWallEighths` using `projectOpeningOnWall`.
  - Draws wall break gap, door leaf + 90° swing arc (respecting `hingeSide` and `swingDirection`), double-line jambs for cased openings, or window sash + exterior well indicator for egress windows.
  - Supports dragging along the host wall while clamped within wall bounds.
- **`apps/web/src/components/canvas/FixtureShape.tsx`:**
  - Renders crisp architectural plan-view symbols (toilet bowl/tank, vanity sink cutout, shower drain/curb, tub oval) rotated by `rotationDeg` (`0` | `90` | `180` | `270`).
  - Displays semi-transparent `21"` front clearance envelope and `15"` centerline guide when hovered, placing, or selected (`Layer 4`).
  - Auto-associates `roomId` when dropped inside a resolved `Room` polygon (`pointInPolygon`).

---

## 3. Files to Create / Modify

- `[NEW]` `apps/web/src/presets/cadPresets.ts`
- `[NEW]` `apps/web/src/components/canvas/OpeningShape.tsx`
- `[NEW]` `apps/web/src/components/canvas/FixtureShape.tsx`
- `[MODIFY]` `apps/web/src/components/BasementCanvas.tsx`
- `[MODIFY]` `apps/web/src/components/Toolbar.tsx` (sub-selector for active opening/fixture preset)

---

## 4. Acceptance Criteria

1. Hovering a `FramedWall` with the `Opening` tool previews the opening snapped to the wall; clicking places it without overhanging wall endpoints.
2. Selecting an opening or fixture allows dragging (clamped to wall for openings) and rotating (`R` key or inspector).
3. All four bathroom fixture presets (`toilet`, `vanity`, `shower`, `tub_shower`) render with accurate `EighthInches` dimensions and clearance envelopes.

---

## 5. Verification

```bash
pnpm --filter @subgrade/web typecheck
pnpm --filter @subgrade/web test
pnpm --filter @subgrade/web build
```

---

## 6. Session Handoff Notes

_Update this section when completing or pausing the ticket._
