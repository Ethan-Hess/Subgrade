# MUX-04: Studio Topbar, Command Palette (`Cmd/Ctrl+K`) & Starter Templates

| Field | Value |
| :--- | :--- |
| **Ticket ID** | `MUX-04` |
| **Milestone** | Milestone UX — Craft-Grade Studio UI/UX & Agentic Frontend Architecture |
| **Status** | `DONE` |
| **Depends On** | `MUX-01`, `MUX-02` |
| **Packages** | `@subgrade/web` |
| **Requirements** | `FR-CAD-02`, `NFR-A11Y-01` |

---

## 1. Goal

Declutter the topbar into a refined CAD studio header, add a keyboard-first `Cmd/Ctrl+K` Command Palette for instant navigation across tools, rooms, findings, and actions, and replace destructive "New Blank" resets with a helpful Starter Template & Rectangular Basement Wizard dialog.

---

## 2. Technical Specification

- **Command Palette (`apps/web/src/components/CommandPalette.tsx`):**
  - Fuzzy search modal triggered by `Cmd/Ctrl+K` or topbar trigger button (`Search / Commands`).
  - Indexes: all 13 `CadTool`s, all resolved `Room`s (select + focus viewport), active `RuleFinding`s (select + focus viewport), Grid Snap (`1"`/`1/4"`), Anchor Snap toggle, Theme toggle, Export JSON, New Project, and Load Sample.
  - Keyboard navigable (`ArrowUp`/`ArrowDown`/`Enter`/`Escape`).
- **Starter Templates (`apps/web/src/components/NewProjectDialog.tsx`):**
  - Accessible `Dialog` offering:
    1. **Blank Canvas** (`createBlankProject()`)
    2. **Rectangular Basement Wizard** (Width ft, Length ft, Ceiling Height in -> generates 4 closed `FoundationWall`s + `reconcileRooms`)
    3. **Sample Utah Basement** (`SAMPLE_UTAH_PROJECT`)
- **Streamlined Studio Topbar (`ProjectMenu.tsx` + `App.tsx`):**
  - Consolidate `New Project…`, `Load Sample`, `Export .subgrade.json`, `Import .subgrade.json` inside a clean `Project` dropdown `Popover` while preserving autosave pill, Undo/Redo, Phase filter, Command Palette trigger, `?` Guide, and Theme toggle.
  - Non-blocking Toast confirmation on project reset/import/export.

---

## 3. Files to Create / Modify

- `[NEW]` `apps/web/src/components/CommandPalette.tsx`
- `[NEW]` `apps/web/src/components/NewProjectDialog.tsx`
- `[NEW]` `apps/web/src/presets/projectTemplates.ts` (pure rectangular perimeter builder + tests)
- `[MODIFY]` `apps/web/src/components/ProjectMenu.tsx`
- `[MODIFY]` `apps/web/src/state/useKeyboardShortcuts.ts`
- `[MODIFY]` `apps/web/src/App.tsx`

---

## 4. Acceptance Criteria

1. `Cmd/Ctrl+K` opens Command Palette, filters results dynamically, and executes tool switch / room focus / action on `Enter`.
2. Rectangular Basement Wizard generates 4 connected `FoundationWall`s in exact `EighthInches` and resolves a closed `Room` polygon immediately.
3. Topbar fits cleanly on `1024px` laptop viewports without wrapping or clipping.

---

## 5. Verification

```bash
pnpm --filter @subgrade/web check:ui
```

---

## 6. Session Handoff Notes

- **Completed:** `2026-12-05`
- **Files Touched:** `apps/web/src/presets/{projectTemplates.ts,projectTemplates.test.ts}`, `apps/web/src/components/{CommandPalette.tsx,NewProjectDialog.tsx,ProjectMenu.tsx}`, `apps/web/src/state/useKeyboardShortcuts.ts`, `apps/web/src/App.tsx`.
- **Verification:** `projectTemplates.test.ts` + `ux-workflows.spec.ts` passed (`Cmd/Ctrl+K` Command Palette + Rectangular Basement Wizard).
