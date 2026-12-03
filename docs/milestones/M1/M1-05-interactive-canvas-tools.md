# M1-05: Interactive 5-Layer Konva Canvas, Drawing Tools & Numeric Entry

| Field | Value |
| :--- | :--- |
| **Ticket ID** | `M1-05` |
| **Milestone** | Milestone 1 — Interactive 2D CAD Core & Local Persistence |
| **Status** | `DONE` |
| **Depends On** | `M1-04` |
| **Packages** | `@subgrade/web` |
| **Requirements** | `FR-CAD-01`, `FR-CAD-02`, `FR-CAD-03`, `FR-CAD-06`, `NFR-PERF-02` |

---

## 1. Goal

Upgrade `BasementCanvas.tsx` from a static viewer into the 5-layer Konva CAD canvas described in [ARCHITECTURE.md](../../ARCHITECTURE.md) §4, supporting interactive drawing of walls and existing conditions, live snap reticles, dimension callouts, and direct numeric feet-inches length entry.

---

## 2. Technical Specification

### 2.1 Architectural Length Input Parser (`apps/web/src/utils/architecturalInput.ts`)
- Parse user-typed length strings into exact `EighthInches`:
  - Examples: `"12'"` → `1152`, `"12'6"` / `"12'-6\""` → `1200`, `"14'-6 3/8\""` → `1395`, `"96"` / `"96\""` → `768`, `"10.5'"` → `1008`.
  - Reject negative, zero, or unparseable strings (`null`).

### 2.2 Tool Palette (`apps/web/src/components/Toolbar.tsx`)
- Render accessible toolbar controls (`aria-pressed`, keyboard shortcuts tooltip) for:
  - Tools: `Select`, `Foundation`, `Framed Wall`, `Opening`, `Bath Fixture`, `Post / Beam / Soffit`, `Utilities` (`ElectricalPanel`, `PlumbingStubOut`, `WindowBuck`), `Measure`, `Pan`.
  - History: `Undo` / `Redo` buttons with disabled state when stacks are empty.

### 2.3 5-Layer `BasementCanvas.tsx` Refactor
- **Layer 1 (`listening={false}`):** Drafting grid (1' minor / 4' major lines covering dynamic viewport bounds so pan never clips off-grid).
- **Layer 2 (Existing Conditions):**
  - `FoundationWall` polygons/polylines (selectable + draggable vertex handles in `Select` mode).
  - `StructuralPost`, `StructuralBeam`, `HvacSoffit`, `ElectricalPanel`, `PlumbingStubOut`, `WindowBuck` (selectable and draggable).
- **Layer 3 (Proposed Layers):**
  - Resolved `Room` polygons with subtle color fill by `targetUse` and centered label (`name`, computed `areaSqFt`, `finishedCeilingHeightIn`).
  - `FramedWall` segments with physical thickness (`3.5"` for `2x4`, `5.5"` for `2x6`), endpoint drag handles when selected, and visual dimming for walls outside `activePhaseFilter` (when filtered).
  - Openings & bath fixtures rendered via `M1-06` components.
- **Layer 4 (Compliance & Clearance Overlays):**
  - Render `ElectricalPanel` `30"x36"` clearance zone rectangle and selected-entity compliance highlight rings (`entityIds`).
- **Layer 5 (Active Tool & Snap Overlay, `listening={false}`):**
  - Snap reticle differentiating `endpoint` (square), `midpoint` (triangle), `face` (diamond), and `grid` (crosshair).
  - Ghost-line preview during `framed_wall`, `foundation`, `beam`, `soffit`, and `measure` drawing with live `formatArchitectural(lengthEighths)` badge at midpoint.
  - Floating numeric length HUD: while anchoring a wall start point, typing digits/`'`/`"`/`/` opens an inline numeric length input; pressing `Enter` commits the segment along the current cursor angle at that exact length.
- Keep pointer stage `draggable` only when `activeTool === "pan"` or middle-mouse/Spacebar pan is held so click-drag drawing never accidentally pans the stage.

---

## 3. Files to Create / Modify

- `[NEW]` `apps/web/src/utils/architecturalInput.ts`
- `[NEW]` `apps/web/src/utils/architecturalInput.test.ts`
- `[NEW]` `apps/web/src/components/Toolbar.tsx`
- `[MODIFY]` `apps/web/src/components/BasementCanvas.tsx`
- `[MODIFY]` `apps/web/src/App.tsx` & `apps/web/src/App.css`

---

## 4. Acceptance Criteria

1. Users can draw `FoundationWall` polylines, `FramedWall` segments, `StructuralPost`, `StructuralBeam`, `HvacSoffit`, `ElectricalPanel`, `PlumbingStubOut`, `WindowBuck`, and temporary `Measure` lines directly on canvas.
2. Live ghost preview shows snapped coordinates, snap reticle kind, and formatted feet-inches length.
3. Typing e.g. `12'6"` + `Enter` while drawing a wall creates a wall of exact `12'-6"` length along the pointer direction.
4. `Layer 1` remains `listening={false}` and pan/zoom/drag stay responsive.

---

## 5. Verification

```bash
pnpm --filter @subgrade/web typecheck
pnpm --filter @subgrade/web test
pnpm --filter @subgrade/web build
```

---

## 6. Session Handoff Notes

- **Completed:** `2026-12-02`
- **Files Touched:**
  - `apps/web/src/utils/architecturalInput.ts` & `apps/web/src/utils/architecturalInput.test.ts` (implemented `parseArchitecturalLength` parsing feet, feet-inches, fractions, decimal feet, and inches into positive integer `EighthInches`, plus unit tests)
  - `apps/web/src/components/Toolbar.tsx` (accessible `role="toolbar"` CAD palette with `aria-pressed` states, shortcuts, Undo/Redo, Anchor Snap toggle, and Delete)
  - `apps/web/src/components/BasementCanvas.tsx` (refactored into 5-layer Konva stage: dynamic viewport-bounded `listening={false}` grid, interactive existing conditions with vertex handles, resolved room polygons + thickness-accurate framed walls with endpoint drag handles, `30"x36"` panel clearance + compliance highlight rings, live snap reticles, ghost-line previews, Shift-45° lock, and floating numeric length HUD)
  - `apps/web/src/App.tsx` & `apps/web/src/App.css` (wired `editorReducer` seeded with `reconcileRooms(SAMPLE_UTAH_PROJECT)`, `useKeyboardShortcuts`, topbar phase/snap/readout controls, reactive `evaluateRules`, and 3-column layout styles)
- **Verification:** `pnpm typecheck && pnpm test && pnpm build` passed across all workspace packages (`@subgrade/geometry` 22/22, `@subgrade/rule-engine` 1/1, `@subgrade/takeoff` 3/3, `@subgrade/web` 7/7 tests + Vite production build).
- **Exact Next Step:** Start `M1-06` (Parametric Wall Openings & Bathroom Fixture Presets) or `M1-08` (`IndexedDB` Autosave & `.subgrade.json` Export/Import). Session B (`M1-04`–`M1-05`) is now complete.
