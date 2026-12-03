# M1-04: Immutable Command Stack & Editor State Reducer

| Field | Value |
| :--- | :--- |
| **Ticket ID** | `M1-04` |
| **Milestone** | Milestone 1 — Interactive 2D CAD Core & Local Persistence |
| **Status** | `DONE` |
| **Depends On** | `M1-01`, `M1-03` |
| **Packages** | `@subgrade/web` |
| **Requirements** | `FR-CAD-06`, `NFR-REL-01` |

---

## 1. Goal

Introduce an immutable reducer + 100-step undo/redo command history and tool/selection state machine in `@subgrade/web` so every CAD mutation is deterministic, reversible, and keeps rooms synchronized.

---

## 2. Technical Specification

### 2.1 Editor & Tool State (`apps/web/src/state/editorReducer.ts`)
- Define tool types:
  ```ts
  export type CadTool =
    | "select"
    | "foundation"
    | "framed_wall"
    | "opening"
    | "bath_fixture"
    | "post"
    | "beam"
    | "soffit"
    | "electrical_panel"
    | "plumbing_stub"
    | "window_buck"
    | "measure"
    | "pan";
  ```
- Define `SelectedEntityRef`:
  - `{ kind: "framed_wall" | "foundation_wall" | "room" | "opening" | "bath_fixture" | "post" | "beam" | "soffit" | "electrical_panel" | "plumbing_stub" | "window_buck"; id: string } | null`
- Define `EditorState`:
  - `past: BasementProject[]` (max length `100`)
  - `present: BasementProject`
  - `future: BasementProject[]`
  - `activeTool: CadTool`
  - `selectedEntity: SelectedEntityRef`
  - `activePhaseFilter: ConstructionPhase | "All"`
  - `snapStepEighths: EighthInches` (`8` or `2`)
  - `anchorSnapEnabled: boolean`
- Mutating actions push `present` onto `past` (evicting oldest beyond 100 entries) and clear `future`:
  - `ADD_FRAMED_WALL` (runs `splitWallsAtIntersections` + `reconcileRooms`)
  - `UPDATE_FRAMED_WALL`, `MOVE_FRAMED_WALL_ENDPOINT`, `DELETE_ENTITY`
  - `ADD_FOUNDATION_WALL`, `UPDATE_FOUNDATION_WALL`
  - `ADD_OPENING`, `UPDATE_OPENING`
  - `ADD_BATH_FIXTURE`, `UPDATE_BATH_FIXTURE`, `ROTATE_SELECTED` (`+90° mod 360`)
  - `ADD_POST`, `ADD_BEAM`, `ADD_SOFFIT`, `SET_ELECTRICAL_PANEL`, `ADD_PLUMBING_STUB`, `ADD_WINDOW_BUCK`, `UPDATE_EXISTING_ENTITY`
  - `UPDATE_ROOM`, `UPDATE_METADATA`
  - `LOAD_PROJECT` (resets `past: []`, `future: []`, `selectedEntity: null`)
- Non-history UI actions (`SET_TOOL`, `SELECT_ENTITY`, `SET_SNAP_STEP`, `TOGGLE_ANCHOR_SNAP`, `SET_PHASE_FILTER`) do not pollute undo history.
- `UNDO` / `REDO` pop/push between `past`, `present`, `future` and clear invalid `selectedEntity` references if the entity no longer exists.

### 2.2 Keyboard Shortcuts (`apps/web/src/state/useKeyboardShortcuts.ts`)
- Ignore shortcuts when focus is inside `<input>`, `<textarea>`, or `<select>` (except `Escape`).
- Bind:
  - `Cmd/Ctrl + Z` → `UNDO`
  - `Cmd/Ctrl + Shift + Z` or `Ctrl + Y` → `REDO`
  - `Delete` / `Backspace` → `DELETE_ENTITY` on `selectedEntity`
  - `Escape` → cancel active drawing draft / reset tool to `"select"` / clear selection
  - `R` → `ROTATE_SELECTED` (when a `BathFixture` or `WallOpening` is selected)
  - Single-key tool shortcuts (`V`: select, `W`: framed wall, `F`: foundation, `D`: opening, `B`: bath fixture, `M`: measure, `H`: pan).

---

## 3. Files to Create / Modify

- `[NEW]` `apps/web/src/state/editorReducer.ts`
- `[NEW]` `apps/web/src/state/useKeyboardShortcuts.ts`
- `[NEW]` `apps/web/src/state/editorReducer.test.ts`

---

## 4. Acceptance Criteria

1. Undo/redo history supports 100 steps (`past.length <= 100`), dropping oldest items when exceeded, and clears `future` when a new edit occurs after undoing.
2. Adding or deleting framed walls automatically re-runs `reconcileRooms` within the same atomic undo step.
3. Tool switching, selection, and snap toggles never push onto undo history.
4. Keyboard shortcuts respect form input focus and execute cleanly.

---

## 5. Verification

```bash
pnpm --filter @subgrade/web typecheck
pnpm --filter @subgrade/web test
```

---

## 6. Session Handoff Notes

- **Completed:** `2026-12-02`
- **Files Touched:**
  - `apps/web/src/state/editorReducer.ts` (implemented `CadTool`, `SelectedEntityRef`, `EditorState`, `EditorAction`, `MAX_HISTORY_STEPS = 100`, `createInitialEditorState`, `editorReducer` with atomic `splitWallsAtIntersections` + `reconcileOpeningsAfterWallSplit` + `reconcileRooms`, selection sanitization on undo/redo, and non-history UI state actions)
  - `apps/web/src/state/useKeyboardShortcuts.ts` (implemented `resolveKeyboardShortcut` and `useKeyboardShortcuts` binding `Cmd/Ctrl+Z`, `Cmd/Ctrl+Shift+Z`/`Ctrl+Y`, `Delete`/`Backspace`, `Escape`, `R`, and tool hotkeys `V/W/F/D/B/M/H` while respecting `<input>`/`<textarea>`/`<select>`/`contentEditable` focus)
  - `apps/web/src/state/editorReducer.test.ts` (5 unit tests covering 100-step undo eviction, future clearing, atomic wall split/delete + room reconciliation, non-history UI actions, rotation/sanitization/`LOAD_PROJECT`, and keyboard shortcut focus rules)
- **Verification:** `pnpm typecheck && pnpm test && pnpm build` passed across all workspace packages (`@subgrade/geometry` 22/22 tests, `@subgrade/rule-engine` 1/1 test, `@subgrade/takeoff` 3/3 tests, `@subgrade/web` 5/5 tests + Vite build clean).
- **Exact Next Step:** Start `M1-05` (Interactive 5-Layer Konva Canvas, Drawing Tools & Numeric Entry in `@subgrade/web`) or `M1-08` (`IndexedDB` Autosave & `.subgrade.json` Export/Import).
