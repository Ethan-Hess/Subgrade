# MUX-02: Modular Canvas, Inspector & Sidebar Slot Registries

| Field | Value |
| :--- | :--- |
| **Ticket ID** | `MUX-02` |
| **Milestone** | Milestone UX — Craft-Grade Studio UI/UX & Agentic Frontend Architecture |
| **Status** | `DONE` |
| **Depends On** | `MUX-01` |
| **Packages** | `@subgrade/web` |
| **Requirements** | `NFR-PERF-02`, `NFR-A11Y-01` |

---

## 1. Goal

Decompose the large monolithic components (`PropertyInspector.tsx`, `BasementCanvas.tsx`, `Sidebar.tsx`) into small, single-purpose modules wired via typed registries so parallel feature work (`M3`, `M4`, `MUX-04`–`MUX-06`) never collides on giant files.

---

## 2. Technical Specification

- **Inspector Decomposition (`apps/web/src/components/inspector/`):**
  - Split `PropertyInspector.tsx` (1,308 lines) into `ProjectMetadataInspector.tsx`, `RoomInspector.tsx`, `FramedWallInspector.tsx`, `FoundationWallInspector.tsx`, `OpeningInspector.tsx`, `BathFixtureInspector.tsx`, `ExistingConditionsInspector.tsx`.
  - Wire via `INSPECTOR_REGISTRY` (`Record<SelectedEntityKind, React.ComponentType<...>>`) while keeping `computeResizedWallEndPoint` and `findEntityRefById` exported from `PropertyInspector.tsx`.
  - Migrate all controls to `apps/web/src/ui/` form primitives while preserving `#room-use`, `#room-ceiling`, and other existing IDs/labels.
- **Canvas Decomposition (`apps/web/src/components/canvas/`):**
  - Extract `hooks/useCanvasViewport.ts` (pan/zoom, wheel, fit/focus, zoom commands) and `hooks/useCanvasDrafting.ts` (2-point & polygon drafting, numeric length entry, snap state).
  - Extract layer renderers under `layers/`: `GridLayer.tsx`, `ExistingConditionsLayer.tsx`, `ProposedFramingLayer.tsx`, `ComplianceOverlayLayer.tsx`, `DraftingHudLayer.tsx`.
  - Reduce `BasementCanvas.tsx` to a clean Stage compositor (~250–350 lines).
- **Sidebar Slot Registry (`apps/web/src/components/sidebar/`):**
  - Extract `CompliancePanel.tsx` and `TakeoffPreviewPanel.tsx` and register tabs via `SIDEBAR_PANEL_REGISTRY` using the `Tabs` primitive so `M3`/`M4` can plug in tabs cleanly.

---

## 3. Files to Create / Modify

- `[NEW]` `apps/web/src/components/inspector/*.tsx` and `inspectorRegistry.ts`
- `[MODIFY]` `apps/web/src/components/PropertyInspector.tsx`
- `[NEW]` `apps/web/src/components/canvas/hooks/*.ts` and `layers/*.tsx`
- `[MODIFY]` `apps/web/src/components/BasementCanvas.tsx`
- `[NEW]` `apps/web/src/components/sidebar/{CompliancePanel,TakeoffPreviewPanel}.tsx` and `panelRegistry.ts`
- `[MODIFY]` `apps/web/src/components/Sidebar.tsx`, `Toolbar.tsx`, `HelpPopover.tsx`

---

## 4. Acceptance Criteria

1. `lint:tokens` and `lint:ui` both pass with 0 violations across all components.
2. All existing unit tests (`Sidebar.test.ts`, `inspectorCompliance.test.ts`, `editorReducer.test.ts`) and Playwright E2E tests (`m1-cad-workflow.spec.ts`, `m1-perf.spec.ts`, `m2-compliance-ux.spec.ts`) pass with zero regressions.
3. Each entity inspector and canvas layer file stays concise (`< 350` lines).

---

## 5. Verification

```bash
pnpm --filter @subgrade/web typecheck
pnpm --filter @subgrade/web lint:tokens
pnpm --filter @subgrade/web lint:ui
pnpm --filter @subgrade/web test
```

---

## 6. Session Handoff Notes

- **Completed:** `2026-12-05`
- **Files Touched:** `apps/web/src/components/inspector/*`, `apps/web/src/components/PropertyInspector.tsx`, `apps/web/src/components/canvas/{canvasGeometry.ts,hooks/useCanvasViewport.ts,layers/*}`, `apps/web/src/components/BasementCanvas.tsx`, `apps/web/src/components/sidebar/{CompliancePanel.tsx,TakeoffPreviewPanel.tsx,panelRegistry.tsx}`, `apps/web/src/components/Sidebar.tsx`, `apps/web/src/components/Toolbar.tsx`.
- **Verification:** `pnpm --filter @subgrade/web check:ui` passed with 0 violations and all tests passing.
