# M1-09: Playwright E2E Suite, 2,500 sq ft 60 fps Benchmark & Docs Sync

| Field | Value |
| :--- | :--- |
| **Ticket ID** | `M1-09` |
| **Milestone** | Milestone 1 — Interactive 2D CAD Core & Local Persistence |
| **Status** | `DONE` |
| **Depends On** | `M1-07`, `M1-08` |
| **Packages** | `@subgrade/web`, root workspace, `docs/` |
| **Requirements** | `M1` Exit Criteria (`ROADMAP.md`), `NFR-PERF-02`, Lifecycle DoD |

---

## 1. Goal

Satisfy all Milestone 1 exit gates via automated Playwright E2E coverage of the core CAD + persistence user journey, a 2,500 sq ft (~250 entity) frame-rate benchmark, and documentation synchronization across `ROADMAP.md`, `ARCHITECTURE.md`, and `REQUIREMENTS.md`.

---

## 2. Technical Specification

### 2.1 Playwright E2E Setup & Core Workflow (`apps/web/e2e/m1-cad-workflow.spec.ts`)
- Add `@playwright/test` to `apps/web/package.json` (`devDependencies`) and `"test:e2e": "playwright test"` script (plus root convenience script in `package.json`).
- Configure `apps/web/playwright.config.ts` to boot Vite preview/dev server automatically (`webServer`).
- Test scenario covering `ROADMAP.md` M1 exit criteria:
  1. Start from `New Blank` layout.
  2. Select `Framed Wall` tool and draw a closed 4-wall room (e.g. `12' x 10'`); assert `Room` polygon resolves (`120 sq ft` / label visible).
  3. Select `Opening` tool and insert an interior door on a wall.
  4. Select `Bath Fixture` tool and place a toilet fixture inside the room.
  5. Open Property Inspector, change room `targetUse` to `bathroom` and verify compliance panel updates live.
  6. Click `Undo` / `Redo` (or press `Cmd/Ctrl+Z` / `Cmd/Ctrl+Shift+Z`) and verify state reverses and restores accurately.
  7. Trigger `Export .subgrade.json`, reset to blank, re-import the downloaded file, and verify room/door/fixture return.
  8. Reload the browser page and verify `IndexedDB` autosave restores the project across reloads.

### 2.2 Canvas Performance Benchmark (`apps/web/e2e/m1-perf.spec.ts`)
- Construct a 2,500 sq ft reference `SubgradeDocument` fixture (~250 entities: foundation perimeter, ~40 framed walls, ~15 rooms, ~40 openings/fixtures, beams/soffits/posts).
- Import fixture in Playwright and measure `requestAnimationFrame` delta intervals during automated pan, wheel-zoom, and entity drag operations.
- Assert sustained `>= 60 fps` (`median frame time <= 16.6 ms`, zero severe jank spikes from Konva re-renders).

### 2.3 Documentation Sync (Lifecycle DoD)
- Update [ROADMAP.md](../../ROADMAP.md) marking `M1` as `Completed` and linking `docs/milestones/M1/README.md`.
- Update [ARCHITECTURE.md](../../ARCHITECTURE.md) & [REQUIREMENTS.md](../../REQUIREMENTS.md) with any finalized `WallOpening`, `SubgradeDocument`, or `Room` schema fields and `@subgrade/geometry` exports.

---

## 3. Files to Create / Modify

- `[MODIFY]` `package.json`, `apps/web/package.json`
- `[NEW]` `apps/web/playwright.config.ts`
- `[NEW]` `apps/web/e2e/m1-cad-workflow.spec.ts`
- `[NEW]` `apps/web/e2e/m1-perf.spec.ts`
- `[MODIFY]` `docs/ROADMAP.md`, `docs/ARCHITECTURE.md`, `docs/REQUIREMENTS.md`, `docs/milestones/M1/README.md`

---

## 4. Acceptance Criteria

1. `pnpm typecheck`, `pnpm test`, and `pnpm build` pass across all packages.
2. Playwright E2E suite (`m1-cad-workflow.spec.ts`) passes deterministically in headless Chromium.
3. 2,500 sq ft benchmark (`m1-perf.spec.ts`) confirms `>= 60 fps` pan/zoom/drag responsiveness (`NFR-PERF-02`).
4. Documentation matches implemented types and exports.

---

## 5. Verification

```bash
pnpm typecheck
pnpm test
pnpm build
pnpm --filter @subgrade/web test:e2e
```

---

## 6. Session Handoff Notes

- **Completed:** `2026-12-03`
- **Files Touched:**
  - `package.json` & `apps/web/package.json` (added `@playwright/test` `^1.51.1`, `test:e2e` scripts, scoped Vitest to `src`)
  - `apps/web/playwright.config.ts` (Chromium headless E2E config with Vite `webServer` on port `4173`)
  - `apps/web/e2e/m1-cad-workflow.spec.ts` (full CAD + Inspector + Compliance + Undo/Redo + `.subgrade.json` I/O + `IndexedDB` reload persistence E2E)
  - `apps/web/e2e/m1-perf.spec.ts` (2,500 sq ft ~250-entity `>= 60 fps` pan/zoom/hover benchmark)
  - `.gitignore` (ignored `test-results/` and `playwright-report/`)
  - `docs/ROADMAP.md`, `docs/ARCHITECTURE.md`, `docs/REQUIREMENTS.md`, `docs/milestones/M1/README.md` (synced shipped `M1` types/exports and checked off all Milestone 1 Exit Criteria)
- **Verification:** `pnpm typecheck && pnpm test && pnpm build` passed (`@subgrade/geometry` 22/22, `@subgrade/rule-engine` 1/1, `@subgrade/takeoff` 3/3, `@subgrade/web` 15/15) and `pnpm --filter @subgrade/web test:e2e` passed 2/2 in `4.6s`.
- **Exact Next Step:** Milestone 1 is **COMPLETE**. Ready to begin Milestone 2 (`Complete 2021 Utah IRC Rule Engine`) or Milestone 3 (`Phased Takeoff & Cut Optimizer`).
