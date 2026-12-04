# M1-08: `IndexedDB` Autosave & `.subgrade.json` Export/Import

| Field | Value |
| :--- | :--- |
| **Ticket ID** | `M1-08` |
| **Milestone** | Milestone 1 — Interactive 2D CAD Core & Local Persistence |
| **Status** | `DONE` |
| **Depends On** | `M1-01`, `M1-04` |
| **Packages** | `@subgrade/web` |
| **Requirements** | `FR-PLATFORM-01`, `NFR-REL-01` |

---

## 1. Goal

Persist user projects automatically to browser `IndexedDB` without blocking pointer interactions and provide validated, schema-migrated `.subgrade.json` file export/import.

---

## 2. Technical Specification

### 2.1 `IndexedDB` Storage Adapter (`apps/web/src/persistence/projectStorage.ts`)
- Implement a clean storage interface (`ProjectStorageAdapter`) backed by `IndexedDB` (`dbName: "subgrade_db"`, version `1`, stores: `documents` keyed by `project.id`, `meta` storing `activeProjectId`).
- Provide functions:
  - `saveDocument(doc: SubgradeDocument): Promise<void>`
  - `loadActiveDocument(): Promise<SubgradeDocument | null>` — passes loaded raw JSON through `migrateDocument()` from `@subgrade/geometry` (`M1-01`) so older local records upgrade seamlessly.
  - `listSavedProjects(): Promise<Array<{ id: string; name: string; updatedAtIso: string }>>`
  - `deleteSavedDocument(projectId: string): Promise<void>`
  - `exportProjectToJson(project: BasementProject): string` — wraps with `createDocument(project)` (`schemaVersion: 1`) and pretty-prints JSON.
  - `importProjectFromJson(jsonText: string): { ok: true; document: SubgradeDocument } | { ok: false; error: string }` — parses JSON safely and validates/migrates via `safeParseDocument()` (`zod`).

### 2.2 Debounced Autosave Hook (`apps/web/src/persistence/useAutosave.ts`)
- On startup: attempt `loadActiveDocument()`. If present, dispatch `LOAD_PROJECT` with migrated project; otherwise seed with `SAMPLE_UTAH_PROJECT`.
- On `state.present` changes: debounce `750 ms` (`<= 1000 ms` per `NFR-REL-01`) and write asynchronously via `saveDocument(createDocument(state.present))`.
- Expose save status (`"idle" | "saving" | "saved" | "error"`) for the top bar indicator.

### 2.3 Header Project Menu (`apps/web/src/components/ProjectMenu.tsx`)
- Controls in header:
  - `New Blank` (creates empty `BasementProject` with default metadata)
  - `Load Sample` (reloads `SAMPLE_UTAH_PROJECT`)
  - `Export .subgrade.json` (triggers browser download `${slug}.subgrade.json`)
  - `Import .subgrade.json` (file input `.json,.subgrade.json`; invalid JSON or Zod failure renders a dismissible error banner with actionable field path details without wiping current canvas state).

---

## 3. Files to Create / Modify

- `[NEW]` `apps/web/src/persistence/projectStorage.ts`
- `[NEW]` `apps/web/src/persistence/useAutosave.ts`
- `[NEW]` `apps/web/src/persistence/projectStorage.test.ts`
- `[NEW]` `apps/web/src/components/ProjectMenu.tsx`
- `[MODIFY]` `apps/web/src/App.tsx`

---

## 4. Acceptance Criteria

1. Edits autosave to `IndexedDB` within `<= 1 s` without blocking canvas dragging and survive full page reloads.
2. Exported `.subgrade.json` files include `schemaVersion: 1` and re-import deterministically.
3. Importing malformed JSON or invalid schema data fails gracefully with a clear error message and leaves the active project intact.
4. Legacy `M0`-shaped `BasementProject` JSON files up-migrate cleanly on import.

---

## 5. Verification

```bash
pnpm --filter @subgrade/web typecheck
pnpm --filter @subgrade/web test
pnpm --filter @subgrade/web build
```

---

## 6. Session Handoff Notes

- **Completed:** `2026-12-03`
- **Files Touched:**
  - `apps/web/src/persistence/projectStorage.ts` (implemented `ProjectStorageAdapter`, `createIndexedDbStorageAdapter` for `subgrade_db` v1, `createMemoryStorageAdapter`, `saveDocument`, `loadActiveDocument`, `listSavedProjects`, `deleteSavedDocument`, `exportProjectToJson`, `importProjectFromJson`, `createBlankProject`, `slugifyProjectName`)
  - `apps/web/src/persistence/useAutosave.ts` (startup hydration + `750 ms` debounced `IndexedDB` autosave returning `status` and `lastSavedAtIso`)
  - `apps/web/src/persistence/projectStorage.test.ts` (4 unit tests covering v1 JSON round-trip, `M0` up-migration, malformed JSON & Zod field-path error reporting, and storage adapter CRUD)
  - `apps/web/src/components/ProjectMenu.tsx`, `apps/web/src/App.tsx`, `apps/web/src/App.css` (header `New Blank`, `Load Sample`, `Export .subgrade.json`, `Import .subgrade.json`, autosave status pill, and dismissible `role="alert"` error banner)
- **Verification:** `pnpm typecheck && pnpm test && pnpm build` passed across all workspace packages (`@subgrade/geometry` 22/22, `@subgrade/rule-engine` 1/1, `@subgrade/takeoff` 3/3, `@subgrade/web` 15/15 tests + Vite build).
- **Exact Next Step:** Start `M1-09` (Playwright E2E Suite, 2,500 sq ft 60 fps Benchmark & Docs Sync) — the final ticket of Milestone 1!
