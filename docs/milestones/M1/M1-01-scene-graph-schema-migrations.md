# M1-01: Scene Graph Schema Extensions & Zod Migrations

| Field | Value |
| :--- | :--- |
| **Ticket ID** | `M1-01` |
| **Milestone** | Milestone 1 — Interactive 2D CAD Core & Local Persistence |
| **Status** | `DONE` |
| **Depends On** | `M0` (Completed) |
| **Packages** | `@subgrade/geometry`, `@subgrade/web` |
| **Requirements** | `FR-CAD-03`, `FR-PLATFORM-01`, `NFR-PREC-01`, `NFR-REL-01` |

---

## 1. Goal

Extend the `@subgrade/geometry` canonical scene graph with `WallOpening`, room polygon/metric fields, and a `zod`-validated, versioned `SubgradeDocument` envelope with pure up-migration support for `.subgrade.json` and `IndexedDB`.

---

## 2. Technical Specification

### 2.1 Scene Graph Additions (`packages/geometry/src/types.ts`)
- Add `WallOpening`:
  ```ts
  export type WallOpeningKind = "interior_door" | "cased_opening" | "egress_window";

  export interface WallOpening {
    id: string;
    wallId: string;
    kind: WallOpeningKind;
    offsetAlongWallEighths: EighthInches;
    widthIn: number;
    heightIn: number;
    sillHeightIn?: number;
    hingeSide?: "left" | "right";
    swingDirection?: "inward" | "outward";
    isEgress?: boolean;
  }
  ```
- Extend `ProposedLayers`:
  - Add `openings: WallOpening[];`
- Extend `Room`:
  - Add optional cached/derived geometry fields: `polygon?: Point2D[]`, `areaSqFt?: number`, `perimeterLf?: number`.
- Add persisted document envelope:
  ```ts
  export const CURRENT_SCHEMA_VERSION = 1 as const;

  export interface SubgradeDocument {
    schemaVersion: number;
    appVersion: string;
    updatedAtIso: string;
    project: BasementProject;
  }
  ```

### 2.2 Zod Validation & Migration Runner (`packages/geometry/src/schema.ts`)
- Add `zod` to `packages/geometry/package.json` dependencies.
- Define strict `zod` schemas matching `types.ts` (enforcing integer `EighthInches` via `z.number().int()`, positive dimensions, finite numbers, and literal unions) verified against TypeScript interfaces (`satisfies z.ZodType<...>`).
- Implement:
  - `createDocument(project: BasementProject, appVersion = "0.1.0"): SubgradeDocument`
  - `migrateDocument(rawInput: unknown): SubgradeDocument`
    - Supports `v0` payloads (bare `BasementProject` objects from `M0` lacking `schemaVersion` or `proposedLayers.openings`) and upgrades them cleanly to `schemaVersion: 1`.
    - Rejects corrupt/unrecognized payloads with a structured error (`DocumentValidationError`) formatting field paths (e.g., `project.proposedLayers.framedWalls[0].studSpacingIn: ...`).
  - `safeParseDocument(rawInput: unknown): { ok: true; document: SubgradeDocument } | { ok: false; errors: string[] }`

### 2.3 Downstream Compatibility
- Update `SAMPLE_UTAH_PROJECT` in `apps/web/src/sampleProject.ts` to include `openings: []` (or a sample bathroom door) so `pnpm typecheck` and `pnpm build` succeed across all packages.
- Verify `@subgrade/rule-engine` and `@subgrade/takeoff` build and pass existing tests untouched.

---

## 3. Files to Create / Modify

- `[MODIFY]` `packages/geometry/package.json` (add `zod`)
- `[MODIFY]` `packages/geometry/src/types.ts`
- `[NEW]` `packages/geometry/src/schema.ts`
- `[MODIFY]` `packages/geometry/src/index.ts`
- `[NEW]` `packages/geometry/src/schema.test.ts`
- `[MODIFY]` `apps/web/src/sampleProject.ts`

---

## 4. Acceptance Criteria

1. `WallOpening`, `SubgradeDocument`, `CURRENT_SCHEMA_VERSION`, `migrateDocument`, and `safeParseDocument` are exported from `@subgrade/geometry`.
2. Importing an `M0`-style `BasementProject` without `schemaVersion` or `openings` automatically migrates to `schemaVersion: 1` with `openings: []`.
3. Non-integer `Point2D` coordinates (`x: 12.5`) or invalid enum values fail `zod` validation with human-readable field paths.
4. All workspace packages typecheck, test, and build cleanly.

---

## 5. Verification

```bash
pnpm install
pnpm typecheck
pnpm test
pnpm build
```

---

## 6. Session Handoff Notes

- **Completed:** `2026-12-01`
- **Files Touched:**
  - `packages/geometry/package.json` (added `zod` `^3.24.2`, resolved `3.25.76` in `pnpm-lock.yaml`)
  - `packages/geometry/src/types.ts` (added `WallOpeningKind`, `WallOpening`, `Room` derived fields `polygon`/`areaSqFt`/`perimeterLf`, `ProposedLayers.openings`, `CURRENT_SCHEMA_VERSION = 1`, `SubgradeDocument`)
  - `packages/geometry/src/schema.ts` (strict `zod` schemas bound with `satisfies z.ZodType<...>`, `DocumentValidationError`, `createDocument`, `migrateDocument`, `safeParseDocument`)
  - `packages/geometry/src/index.ts` (re-exported `./schema.js`)
  - `packages/geometry/src/schema.test.ts` (5 unit tests covering round-trips, `M0` / `v0` migration, integer `Point2D` & enum errors, unsupported versions)
  - `apps/web/src/sampleProject.ts` & `packages/rule-engine/src/engine.test.ts` (added `openings: []` to `proposedLayers`)
- **Verification:** `pnpm build && pnpm typecheck && pnpm test` passed across all workspace packages (`@subgrade/geometry` 8/8 tests, `@subgrade/rule-engine` 1/1 test, `@subgrade/takeoff` 3/3 tests, `@subgrade/web` build & typecheck clean).
- **Exact Next Step:** Start `M1-02` (`packages/geometry` exact `EighthInches` wall splitting & face/anchor snapping) or `M1-08` (`IndexedDB` autosave & `.subgrade.json` I/O — wait until `M1-04` completes).
