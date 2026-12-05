# MUX-05: Canvas Ergonomics: Selection Context Bar, Layers Popover & Alignment Guides

| Field | Value |
| :--- | :--- |
| **Ticket ID** | `MUX-05` |
| **Milestone** | Milestone UX — Craft-Grade Studio UI/UX & Agentic Frontend Architecture |
| **Status** | `DONE` |
| **Depends On** | `MUX-02` |
| **Packages** | `@subgrade/web` |
| **Requirements** | `FR-CAD-01`, `FR-CAD-05`, `NFR-PERF-02` |

---

## 1. Goal

Keep the user focused on the 2D drafting canvas with an on-canvas `SelectionContextBar` for quick edits, a non-destructive `LayersPopover` for toggling plan overlays, and crisp orthogonal alignment guides during wall drafting.

---

## 2. Technical Specification

- **Selection Context Bar (`apps/web/src/components/canvas/SelectionContextBar.tsx`):**
  - Floating HUD bar displayed when an entity is selected (`framed_wall`, `foundation_wall`, `opening`, `bath_fixture`, `room`, or existing condition).
  - Shows entity summary badge + dimensions and contextual quick actions: Rotate 90° (`bath_fixture`/`opening`), Flip Hinge/Swing (`interior_door`), Focus/Fit, and Delete.
- **Layers & Visibility Popover (`apps/web/src/components/canvas/LayersPopover.tsx`):**
  - Non-destructive `CanvasVisibility` flags (`existingConditions`, `proposedFraming`, `roomFills`, `dimensions`, `complianceZones`) stored in UI state (does not mutate `BasementProject`).
- **Smart Alignment Guides (`apps/web/src/components/canvas/layers/AlignmentGuidesLayer.tsx`):**
  - Computes matching X/Y axes against existing wall/foundation endpoints within a small tolerance during `framed_wall` or `foundation` drafting and renders crisp dashed guide lines on the HUD layer without impacting 60 fps drag performance.

---

## 3. Files to Create / Modify

- `[NEW]` `apps/web/src/components/canvas/SelectionContextBar.tsx`
- `[NEW]` `apps/web/src/components/canvas/LayersPopover.tsx`
- `[NEW]` `apps/web/src/components/canvas/layers/AlignmentGuidesLayer.tsx`
- `[NEW]` `apps/web/src/components/canvas/canvasVisibility.ts`
- `[MODIFY]` `apps/web/src/components/BasementCanvas.tsx`, `App.tsx`

---

## 4. Acceptance Criteria

1. Selecting a fixture or door reveals the `SelectionContextBar` with working Rotate 90° / Flip / Focus / Delete actions.
2. Toggling visibility flags in `LayersPopover` hides/shows the corresponding Konva layers without adding undo history steps.
3. Orthogonal alignment guides appear when aligning with existing endpoints during wall drafting and maintain `>= 60 fps` in `m1-perf.spec.ts`.

---

## 5. Verification

```bash
pnpm --filter @subgrade/web check:ui
```

---

## 6. Session Handoff Notes

- **Completed:** `2026-12-05`
- **Files Touched:** `apps/web/src/components/canvas/{canvasVisibility.ts,LayersPopover.tsx,SelectionContextBar.tsx,layers/AlignmentGuidesLayer.tsx,layers/DraftingHudLayer.tsx}`, `apps/web/src/components/BasementCanvas.tsx`, `apps/web/src/App.tsx`.
- **Verification:** `ux-workflows.spec.ts` + `m1-perf.spec.ts` (`<= 16.6 ms` 60 fps) passed.
