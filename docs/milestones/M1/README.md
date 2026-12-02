# Milestone 1 — Interactive 2D CAD Core & Local Persistence

> **Status:** `PLANNED` (Branch baseline: `M0` Completed)
> **Roadmap Reference:** [ROADMAP.md](../../ROADMAP.md) · [ARCHITECTURE.md](../../ARCHITECTURE.md) · [REQUIREMENTS.md](../../REQUIREMENTS.md)

---

## 1. Epic Goal

Replace the read-only `SAMPLE_UTAH_PROJECT` viewer in `@subgrade/web` with an interactive, offline-first 2D basement modeling CAD workspace backed by exact `EighthInches` planar geometry, automatic room polygon resolution, 100-step undo/redo, `IndexedDB` autosave, and schema-versioned `.subgrade.json` export/import (validated with `zod`).

**Target Requirements:** `FR-CAD-01`, `FR-CAD-02`, `FR-CAD-03`, `FR-CAD-04`, `FR-CAD-05`, `FR-CAD-06`, `FR-PLATFORM-01`, `NFR-PREC-01`, `NFR-PERF-02`, `NFR-REL-01`, `NFR-A11Y-01`.

---

## 2. Ticket Dependency Graph

```mermaid
flowchart LR
    T1["M1-01: Schema, WallOpening & Zod Migrations"] --> T2["M1-02: Wall Splitting & Face Snapping"]
    T2 --> T3["M1-03: Planar Room Polygon Solver"]
    T1 --> T4["M1-04: Command Stack & Editor State"]
    T3 --> T4
    T4 --> T5["M1-05: Interactive 5-Layer Konva Canvas"]
    T4 --> T6["M1-06: Wall Openings & Bath Fixtures"]
    T5 --> T6
    T4 --> T7["M1-07: Property Inspector & Phase Toggling"]
    T6 --> T7
    T1 --> T8["M1-08: IndexedDB Autosave & JSON I/O"]
    T4 --> T8
    T7 --> T9["M1-09: Playwright E2E & 60fps Benchmark"]
    T8 --> T9
```

---

## 3. Ticket Index

| Ticket | Title | Package(s) | Depends On | Requirements | Status |
| :--- | :--- | :--- | :--- | :--- | :--- |
| [M1-01](./M1-01-scene-graph-schema-migrations.md) | Scene Graph Schema Extensions (`WallOpening`) & Zod Migrations | `@subgrade/geometry`, `@subgrade/web` | `M0` | `FR-CAD-03`, `FR-PLATFORM-01`, `NFR-PREC-01`, `NFR-REL-01` | `TODO` |
| [M1-02](./M1-02-wall-splitting-snapping-geometry.md) | Exact `EighthInches` Wall Splitting & Face/Anchor Snapping | `@subgrade/geometry` | `M1-01` | `FR-CAD-01`, `FR-CAD-03`, `NFR-PREC-01` | `TODO` |
| [M1-03](./M1-03-room-polygon-solver.md) | Planar Cycle Detection & Automatic Room Polygon Solver | `@subgrade/geometry` | `M1-02` | `FR-CAD-04`, `NFR-PREC-01` | `TODO` |
| [M1-04](./M1-04-command-stack-and-state-reducer.md) | Immutable Command Stack (100-Step Undo/Redo) & Editor Reducer | `@subgrade/web` | `M1-01`, `M1-03` | `FR-CAD-06`, `NFR-REL-01` | `TODO` |
| [M1-05](./M1-05-interactive-canvas-tools.md) | Interactive 5-Layer Konva Canvas, Drawing Tools & Numeric Entry | `@subgrade/web` | `M1-04` | `FR-CAD-01`, `FR-CAD-02`, `FR-CAD-03`, `FR-CAD-06`, `NFR-PERF-02` | `TODO` |
| [M1-06](./M1-06-openings-and-bath-fixtures.md) | Parametric Wall Openings & Bathroom Fixture Presets | `@subgrade/web` | `M1-04`, `M1-05` | `FR-CAD-03`, `FR-CAD-05` | `TODO` |
| [M1-07](./M1-07-property-inspector-and-phase-toggling.md) | Property Inspector, Phase Toggling & Live Compliance Wiring | `@subgrade/web` | `M1-04`, `M1-06` | `FR-CAD-02`–`FR-CAD-05`, `NFR-A11Y-01` | `TODO` |
| [M1-08](./M1-08-indexeddb-autosave-and-json-io.md) | `IndexedDB` Autosave & `.subgrade.json` Export/Import | `@subgrade/web` | `M1-01`, `M1-04` | `FR-PLATFORM-01`, `NFR-REL-01` | `TODO` |
| [M1-09](./M1-09-e2e-and-performance-verification.md) | Playwright E2E Suite, 2,500 sq ft 60 fps Benchmark & Docs Sync | `@subgrade/web`, `docs/` | `M1-07`, `M1-08` | `M1` Exit Criteria, `NFR-PERF-02` | `TODO` |

---

## 4. Suggested Session Batching

To keep each working session focused and verifiable:
1. **Session A (`M1-01` – `M1-03`):** Pure `@subgrade/geometry` core (Zod schemas + migrations, wall splitting/snapping, planar room cycle detection + Vitest unit/property tests).
2. **Session B (`M1-04` – `M1-05`):** Editor state reducer + 100-step undo/redo + 5-layer Konva interactive drafting canvas & numeric length entry.
3. **Session C (`M1-06` – `M1-07`):** `WallOpening` + `BathFixture` parametric placement, Property Inspector, phase toggling, and live rule-engine integration.
4. **Session D (`M1-08` – `M1-09`):** `IndexedDB` autosave + `.subgrade.json` I/O + Playwright E2E suite + 2,500 sq ft performance benchmark + docs sync.

---

## 5. Milestone 1 Exit Criteria Checklist

- [ ] `pnpm typecheck`, `pnpm test`, and `pnpm build` pass across all workspace packages.
- [ ] Geometry unit & property tests cover wall splitting, polygon area/closure, and Zod schema migrations.
- [ ] Playwright E2E verifies drawing a 4-wall room, inserting a door + bath fixture, undoing/redoing, exporting/re-importing `.subgrade.json`, and persisting across page reload.
- [ ] Canvas sustains `>= 60 fps` (`< 16.6 ms` frame budget) during pan/zoom/drag on a 2,500 sq ft (~250 entity) benchmark layout.
- [ ] `ROADMAP.md`, `ARCHITECTURE.md`, and `REQUIREMENTS.md` reflect all shipped `M1` schema fields and exports.
