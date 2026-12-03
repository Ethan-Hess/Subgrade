# M1-07: Property Inspector, Phase Toggling & Live Compliance Wiring

| Field | Value |
| :--- | :--- |
| **Ticket ID** | `M1-07` |
| **Milestone** | Milestone 1 — Interactive 2D CAD Core & Local Persistence |
| **Status** | `DONE` |
| **Depends On** | `M1-04`, `M1-06` |
| **Packages** | `@subgrade/web` |
| **Requirements** | `FR-CAD-02`, `FR-CAD-03`, `FR-CAD-04`, `FR-CAD-05`, `NFR-A11Y-01` |

---

## 1. Goal

Build a context-sensitive Property Inspector for all existing and proposed scene entities, wire per-room/wall `ConstructionPhase` toggling, and connect live `@subgrade/rule-engine` findings directly to canvas selection and highlights.

---

## 2. Technical Specification

### 2.1 Property Inspector (`apps/web/src/components/PropertyInspector.tsx`)
- When **no entity is selected**, display `ProjectMetadata` form (`name`, `address`, `jurisdiction`, `defaultCeilingHeightIn`) plus a quick list of resolved `Room`s.
- When an entity is selected, render accessible labeled form controls (`<label>` + keyboard navigation per `NFR-A11Y-01`):
  - **`FramedWall`:** exact length (`architecturalInput` parsing + resizing `endPoint` along wall direction), `studSize` (`2x4`/`2x6`), `studSpacingIn` (`16`/`24`), `isFurringWall`, `gapToFoundationIn`, `phase`, delete button.
  - **`Room`:** `name`, `targetUse`, `finishedCeilingHeightIn`, `moistureProtectionRequired`, `phase`, `hasOperableWindow`, `hasExhaustFanCfm`, `hasSmokeAlarm`, `hasCoAlarm`, plus read-only computed `areaSqFt` and `perimeterLf`.
  - **`WallOpening`:** `kind`, `widthIn`, `heightIn`, `sillHeightIn`, `hingeSide` flip, `swingDirection` flip, delete button.
  - **`BathFixture`:** preset size dropdown, `widthIn`, `depthIn`, `rotationDeg` (`0°/90°/180°/270°`), `roomId`, delete button.
  - **`FoundationWall` / `StructuralPost` / `StructuralBeam` / `HvacSoffit` / `ElectricalPanel` / `PlumbingStubOut` / `WindowBuck`:** editable structural/utility dimensions and heights.

### 2.2 Sidebar Integration & Live Compliance (`apps/web/src/components/Sidebar.tsx`, `App.tsx`)
- Recompute `evaluateRules(state.present, UTAH_2021_RULES)` reactively via `useMemo` on `state.present`.
- Organize right `Sidebar` with tabs: `Inspector` (auto-focused when an entity is selected on canvas, or manually switchable) and `Compliance & Takeoff`.
- Make each `RuleFinding` interactive: clicking a finding selects `finding.entityIds[0]` (if present) and highlights all `finding.entityIds` on canvas Layer 4.
- Wire `activePhaseFilter` in top bar / toolbar to filter/emphasize walls and rooms at or up to the selected `ConstructionPhase`.

---

## 3. Files to Create / Modify

- `[NEW]` `apps/web/src/components/PropertyInspector.tsx`
- `[NEW]` `apps/web/src/components/PropertyInspector.test.tsx` (or state-level inspector update tests)
- `[MODIFY]` `apps/web/src/components/Sidebar.tsx`
- `[MODIFY]` `apps/web/src/App.tsx` & `apps/web/src/App.css`

---

## 4. Acceptance Criteria

1. Editing `FramedWall` stud size/spacing/phase or `Room` `targetUse`/`finishedCeilingHeightIn`/`phase` updates `state.present` (undoable) and immediately recalculates Utah IRC compliance findings.
2. Dropping a habitable room's `finishedCeilingHeightIn` below `84"` immediately surfaces the `R305.1` error in the sidebar and highlights the room on canvas.
3. All inspector inputs and phase controls are keyboard-accessible with explicit labels and non-color-only severity indicators.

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
  - `apps/web/src/components/PropertyInspector.tsx` (context-sensitive, labeled forms for `ProjectMetadata` + quick room list when unselected, and all 11 `SelectedEntityKind` types including architectural length resizing via `computeResizedWallEndPoint` and `findEntityRefById`)
  - `apps/web/src/components/Sidebar.tsx` (accessible `Inspector` and `Compliance` tabs, auto-focusing `Inspector` on entity selection, interactive `RuleFinding` buttons with `[ERROR]`/`[WARN]`/`[INFO]` text badges)
  - `apps/web/src/App.tsx` & `apps/web/src/App.css` (wired `onSelectFinding` to select flagged entity IDs on canvas and styled inspector/tabbed sidebar)
  - `apps/web/src/state/inspectorCompliance.test.ts` (unit tests for wall resizing, entity lookup, and live `evaluateRules` reactivity on `Room` / `FramedWall` edits and undo)
- **Verification:** `pnpm typecheck && pnpm test && pnpm build` passed across all workspace packages (`@subgrade/geometry` 22/22, `@subgrade/rule-engine` 1/1, `@subgrade/takeoff` 3/3, `@subgrade/web` 11/11 tests + Vite build).
- **Exact Next Step:** Start `M1-08` (`IndexedDB` Autosave & `.subgrade.json` Export/Import). Session C (`M1-06`–`M1-07`) is now complete.
