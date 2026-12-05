# Subgrade Product & Engineering Roadmap

> **Status:** Active Execution Roadmap (`M2` Completed → `M6` Full Lifecycle)
> **Related Docs:** [PRD.md](./PRD.md) · [ARCHITECTURE.md](./ARCHITECTURE.md) · [REQUIREMENTS.md](./REQUIREMENTS.md) · [RULE_PACK_SDK.md](./RULE_PACK_SDK.md)

---

## 1. Full-Lifecycle Milestone Overview

Subgrade evolves through seven sequenced milestones (`M0`–`M6`), taking the application from its current TypeScript scaffold (`M0`) to a local-first v1.0 permit-ready tool (`M1–M4`), a commercial open-core SaaS platform (`M5`), and finally multi-jurisdiction 3D/field execution (`M6`).

```mermaid
flowchart LR
    M0["M0: Core Scaffold (Done)"] --> M1["M1: Interactive 2D CAD & Persistence (Done)"]
    M1 --> M2["M2: Full Utah 2021 IRC Rule Engine (Done)"]
    M1 --> M-UX["M-UX: Studio UI/UX & Agentic Frontend (Done)"]
    M1 --> M3["M3: Phased Takeoff & Cut Optimizer"]
    M2 --> M4["M4: Permit Vector PDF Export (v1.0 GA)"]
    M3 --> M4
    M4 --> M5["M5: SaaS Cloud Sync & Contractor Collaboration"]
    M5 --> M6["M6: Multi-Jurisdiction, 3D Preview & Field Mode"]
```

*Note: Once `M1` stabilizes the scene graph extensions (`WallOpening`, room polygon solver), `M2` (Rule Engine), `M-UX` (UI/UX & Agentic Frontend), and `M3` (Takeoff) can run in parallel before converging at `M4` (v1.0 GA).*

---

## 2. Milestone Breakdown

### Milestone 0 — Monorepo Scaffold & Core Primitives (`Completed`)

* **Goal:** Establish the open-core TypeScript workspace, exact unit system, initial rule/packing primitives, and read-only canvas preview.
* **Implemented Baseline:**
  * `@subgrade/geometry`: `EighthInches` units, `formatArchitectural`, grid/anchor snapping, `polygonAreaSqIn`, and `BasementProject` types.
  * `@subgrade/rule-engine`: `evaluateRules`, `SceneGraphAST`, and 3 Utah 2021 IRC rules (`utahCeilingHeightRule`, `utahFireblockingRule`, `utahBathroomVentilationRule`).
  * `@subgrade/takeoff`: `pack1DLumber` (1D FFD with `0.125"` kerf), `pack2DDrywallSheets` (2D shelf guillotine), and `UTAH_PRICE_BOOK` JSON.
  * `@subgrade/web`: `BasementCanvas` (Konva pan/zoom, grid snap cursor readout) and `Sidebar` rendering `SAMPLE_UTAH_PROJECT`.
* **Verified Baseline:** `pnpm test` passes 7 unit tests across the three core packages.

---

### Milestone 1 — Interactive 2D CAD Core & Local Persistence (`Completed` · [Tickets](./milestones/M1/README.md))

* **Goal:** Replace the static `SAMPLE_UTAH_PROJECT` viewer with a full interactive 2D basement modeling editor and reliable offline persistence.
* **Target Requirements:** `FR-CAD-01` through `FR-CAD-06`, `FR-PLATFORM-01`, `NFR-PREC-01`, `NFR-PERF-02`, `NFR-REL-01`.
* **Key Deliverables:**
  1. **Scene Graph Extensions (`@subgrade/geometry`):** Add `WallOpening` (doors, cased openings, egress windows), `schemaVersion` + migration runner, wall-splitting/intersection utilities, and planar cycle detection to auto-resolve closed `Room` polygons from `FramedWall` + `FoundationWall` graphs.
  2. **Interactive Canvas Tools (`@subgrade/web`):** Tool palette (`Select`, `Foundation`, `FramedWall`, `Opening`, `BathFixture`, `Post/Beam/Soffit`, `Utilities`, `Measure`), ghost-line previews with live architectural dimension callouts, endpoint/face anchor snapping, and numeric length entry.
  3. **Property Inspector & Phase Toggling:** Side/drawer inspector to edit wall stud size/spacing, room `targetUse`, `finishedCeilingHeightIn`, and per-room/wall `ConstructionPhase`.
  4. **Command Stack & Persistence:** Immutable reducer/command history (100-step undo/redo), `IndexedDB` autosave, and `.subgrade.json` export/import.
* **Dependencies:** `M0`.
* **Exit Criteria (Verification Gates):**
  * Geometry unit & property tests cover wall splitting, polygon area/closure, and schema migration.
  * Playwright E2E verifies drawing a 4-wall room, inserting a door + bath fixture, undoing/redoing, exporting/re-importing `.subgrade.json`, and persisting across page reload.
  * Canvas sustains `>= 60 fps` pan/zoom/drag on a 2,500 sq ft benchmark layout.
* **Risks & Mitigations:** *Wall-graph cycle bugs on T-junctions or non-orthogonal walls* → snap intersections cleanly in `EighthInches` and split collinear/crossing segments deterministically before cycle extraction.

---

### Milestone 2 — Complete 2021 Utah IRC Rule Engine & Live Diagnostics (`Completed`)

* **Goal:** Deliver complete automated code compliance coverage for Utah residential basement finishes with interactive visual diagnostics.
* **Target Requirements:** `FR-CODE-01` through `FR-CODE-08`, `NFR-PERF-01`, `NFR-A11Y-01`.
* **Key Deliverables:**
  1. **Spatial AST Indexing & Registry (`@subgrade/rule-engine`):** Single-pass `buildSceneGraphAST` precomputing room polygons, wall lengths, door/window/buck/fixture maps, `panelClearanceBox`, and 2D `ClearanceZone` geometry helpers, paired with `RulePackRegistry` (exact match, `baseJurisdiction` inheritance, and municipal suffix fallback).
  2. **Full 2021 Utah IRC + NEC Rule Suite:**
     * `R305.1`: Habitable (`84"`), bathroom/laundry (`80"`), shower `30"x30"` `@ 80"` headroom clearance + existing beam/soffit (`76"`) checks.
     * `R310`: Bedroom egress window clear area (`>= 5.7 sq ft`), min width (`20"`), min height (`24"`), max sill (`44"`), window well projection (`>= 36"`), and ladder/step trigger (`> 44"` depth).
     * `R302.11`: Fireblocking on continuous framed walls `> 10.0 ft` and furring-to-joist transitions.
     * `R314 / R315`: Smoke alarm inside each bedroom + interconnected smoke/CO outside bedroom suites.
     * `NEC 110.26 / 210.52 / 210.8 / 210.12`: Max `12 ft` receptacle spacing (`>= 2 ft` walls), GFCI (bath/wet/unfinished) & AFCI (bedrooms/living), and `30"x36"` unobstructed `ElectricalPanel` `ClearanceZone`.
     * `M1505.4 / R303.3`: Bathroom mechanical ventilation (`>= 50 CFM` exterior-vented fan when lacking an operable window).
     * `IPC 405.3.1 / P2705.1`: `15"` toilet side centerline and `21"` front fixture `ClearanceZone` envelopes.
  3. **Canvas Compliance UX (`@subgrade/web`):** Highlight violating entities (`entityIds`) on hover/click, render semi-transparent `ClearanceZone` overlays on Layer 4, and link directly to official code references.
  4. **Contributor Rule-Pack SDK ([RULE_PACK_SDK.md](./RULE_PACK_SDK.md)):** Documented `RuleDefinition` / `RulePack` contract, `SceneGraphAST` indexes, `RulePackRegistry`, `UTAH_IRC_2021_THRESHOLDS`, and mandatory pass/fail Vitest fixture harness.
* **Dependencies:** `M1` (`WallOpening`, room polygons, fixture positions).
* **Exit Criteria (Verification Gates):**
  * 100% of Utah IRC rules have both passing and failing unit test fixtures in `@subgrade/rule-engine`.
  * Benchmark `evaluateRules()` executes in `< 200 ms` on a 2,500 sq ft reference project.

---

### Milestone UX — Craft-Grade Studio UI/UX & Agentic Frontend Architecture (`Completed` · [Tickets](./milestones/M-UX/README.md))

* **Goal:** Elevate `@subgrade/web` into a joyful, homeowner- and contractor-friendly CAD studio while decomposing monolithic UI files into typed primitives, slot registries, and automated visual/a11y gates so parallel feature agents (`M3`, `M4`, `M5`) can ship rapidly without merge conflicts.
* **Target Requirements:** `NFR-A11Y-01`, `NFR-PERF-02`, `NFR-COMP-01`, `FR-CAD-01`–`FR-CAD-06`, `FR-CODE-07`.
* **Key Deliverables:**
  1. **Typed UI Primitive & Form Kit + `lint:ui` Gate (`MUX-01`):** Complete `apps/web/src/ui/` form fields, accessible `Dialog`/`Popover`/`Tooltip`/`Toast`, navigation primitives, co-located CSS modules/files, and static conformance checks (`lint:tokens` + `lint:ui`).
  2. **Modular Feature Decomposition & Slot Registries (`MUX-02`):** Split `PropertyInspector.tsx`, `BasementCanvas.tsx`, and `Sidebar.tsx` behind typed `INSPECTOR_REGISTRY` and `SIDEBAR_PANEL_REGISTRY` extension points.
  3. **Agentic Component Workbench & Visual/A11y CI (`MUX-03`):** Interactive `?view=design-system` fixture matrix, `check:ui` pipeline, Playwright Light/Dark/keyboard smoke tests, and updated `.agents/skills/subgrade-design-system/SKILL.md` slot map.
  4. **Studio Chrome, Command Palette & Starter Templates (`MUX-04`):** Streamlined 40px topbar with `ProjectMenu` dropdown, `Cmd/Ctrl+K` Command Palette, and `NewProjectDialog` (Blank Canvas, Rectangular Basement Wizard, Sample Utah Basement).
  5. **Canvas Ergonomics (`MUX-05`):** Floating `SelectionContextBar`, non-destructive `LayersPopover`, and orthogonal `AlignmentGuidesLayer`.
  6. **Inspector Coaching & Responsive Workspace (`MUX-06`):** Inline entity compliance fix hints, architectural quick-picks, drag-resizable `Sidebar`, toast feedback, and E2E/60fps verification.
* **Dependencies:** `M1`, `M2` (runs in parallel with `M3` and `M4`).
* **Exit Criteria (Verification Gates):**
  * `pnpm --filter @subgrade/web check:ui`, `pnpm typecheck`, `pnpm test`, `pnpm build`, and `pnpm --filter @subgrade/web test:e2e` all pass.
  * 60 fps canvas benchmark (`m1-perf.spec.ts`) remains within `< 16.6 ms` frame budget.

---

### Milestone 3 — End-to-End Phased Takeoff, Cut Diagrams & Costing

* **Goal:** Automatically derive phase-aware Bills of Materials, optimized lumber/drywall cutting diagrams, and regional cost estimates directly from the live floorplan.
* **Target Requirements:** `FR-CAD-07`, `FR-TAKEOFF-01` through `FR-TAKEOFF-05`.
* **Key Deliverables:**
  1. **Scene-to-BOM Extractor (`@subgrade/takeoff`):**
     * **Phase 1 Framing:** Field studs (`16"`/`24"` OC), corners, king/jack studs, cripples, headers, PT sole plates, double top plates, fireblocking.
     * **Phase 2 Plumbing:** PEX supply (`+15%`), PVC DWV, and slab trenching linear feet when fixture drains `> 12"` from stub-outs.
     * **Phase 3 Electrical:** Auto-layout compliant receptacle/alarm/fan nodes + taxicab Romex (`12/2`, `14/2`, `14/3`) routing (`distance * 1.10 + boxCount * 12"`), with canvas MEP override support.
     * **Phase 4 Drywall & Insulation:** R-13/R-20 batts, wall/ceiling sheet slicing (`standard` vs. `moistureResistant` vs. tile backer), tape/mud/screws/corner bead.
     * **Phase 5 & 6 Finishes:** Flooring (`area * 1.10`), baseboard (`lf * 1.10`), pre-hung doors + casings, paint (`375 sq ft/gal * 2 coats`), trim paint, cover plates.
  2. **Multi-Stock & Sheet Optimization:** Upgrade `pack1DLumber` to compare/mix `96"`, `120"`, `144"` stock lengths and support `4x8` / `4x12` drywall sheets in `pack2DDrywallSheets`.
  3. **Takeoff UI & Exports (`@subgrade/web`):** Interactive 1D board-cut SVG/Canvas bars, 2D sheet nesting diagrams, editable unit prices over `UTAH_PRICE_BOOK`, and CSV/JSON BOM export.
* **Dependencies:** `M1` (openings & room polygons); optional coordinate sharing with `M2` electrical rules.
* **Exit Criteria (Verification Gates):**
  * Packing invariants verified via randomized property tests (no overlapping cuts, kerf sum exact, bounds respected).
  * Golden snapshot tests verify deterministic BOM quantities across all 6 phases when toggling room `ConstructionPhase` states.

---

### Milestone 4 — Permit-Ready Vector PDF Submittal (`v1.0 GA`)

* **Goal:** Enable homeowners and contractors to export a city-ready, scaled vector permit packet in one click, completing the local-first **v1.0** release.
* **Target Requirements:** `FR-PDF-01`, `FR-PDF-02`, `NFR-PERF-03`.
* **Key Deliverables:**
  1. **New Package (`@subgrade/pdf-export`):** `pdf-lib` vector renderer supporting `8.5x11"` Letter and `11x17"` Tabloid sheets at `1/4" = 1'-0"` or `1/8" = 1'-0"` scale.
  2. **Multi-Sheet Permit Packet:** Cover + Utah IRC Compliance Summary, Existing vs. Proposed Architectural Plan (wall hatching, dual dimension chains, egress tags), Electrical/Life-Safety Plan (AIA symbols), and Plumbing/Mechanical Plan.
  3. **Submittal Readiness Check (`@subgrade/web`):** Pre-export dialog blocking/warning on unresolved `error` compliance findings and allowing project metadata/designer attribution.
* **Dependencies:** `M2` (compliance summary), `M3` (MEP & framing schedules).
* **Exit Criteria (Verification Gates):**
  * Automated tests validate PDF byte output, page count, title-block metadata, and `< 3 s` generation time.
  * Manual scale check verifies printed `1/4" = 1'-0"` dimensions match architectural ruler measurements.

---

### Milestone 5 — Open-Core SaaS Platform, Cloud Sync & Collaboration

* **Goal:** Launch the commercial SaaS layer on top of the MIT core for contractors, multi-device homeowners, and teams.
* **Target Requirements:** `FR-PDF-03`, `FR-PLATFORM-02`, `FR-TAKEOFF-05` (markup/vendor feeds), `NFR-SEC-01`.
* **Key Deliverables:**
  1. **Auth & Cloud Sync:** User accounts, encrypted project storage, revision history/snapshots, and optimistic conflict resolution between `IndexedDB` and cloud API.
  2. **Contractor Quoting & Team Workspaces:** Multi-seat workspaces, custom contractor logos/license blocks on PDFs, configurable labor/material markup rules, and live regional retailer/lumber-yard price books.
  3. **Shareable Review Links:** Scoped read-only links for homeowners, subcontractors, or plan reviewers (excluding private contractor cost markups).
* **Dependencies:** `M4`.
* **Exit Criteria (Verification Gates):**
  * Integration tests cover tenant isolation, token scoping, offline edit → online sync merge, and revision rollback.
  * Clean separation verified: `@subgrade/*` MIT packages continue running standalone without SaaS credentials.

---

### Milestone 6 — Multi-Jurisdiction Expansion, 3D Preview & Field Execution

* **Goal:** Support the full lifecycle from multi-state permitting through on-site framing, rough-in, and final city inspection.
* **Target Requirements:** `FR-CODE-08`, `FR-FIELD-01`, `FR-FIELD-02`, `NFR-COMP-01`.
* **Key Deliverables:**
  1. **Multi-Jurisdiction Rule Packs (`@subgrade/rule-engine`):** Regional packs beyond Utah (e.g., Colorado, Idaho, Pacific NW, NEC 2023 cycle, California seismic framing add-ons) via `RulePackRegistry`.
  2. **Read-Only 3D Walkthrough (`@subgrade/viewer-3d`):** WebGL/Three.js camera walkthrough generated deterministically from the 2D scene graph so homeowners can visualize soffit drops, stair/beam clearances, and bathroom proportions.
  3. **Field Execution & Inspection Mode (`@subgrade/web`):** Tablet/mobile-friendly field view to advance room `ConstructionPhase` in real time, attach jobsite photos/notes to walls/utilities, and track municipal inspection sign-offs (Framing, Rough Plumbing, Rough Electrical, Insulation, Final).
* **Dependencies:** `M5` (cloud media/note persistence for field photos; core 3D viewer can develop against `M1+` scene graph).
* **Exit Criteria (Verification Gates):**
  * At least two additional state/municipal rule packs pass fixture suites without core engine changes.
  * 3D viewer renders `SAMPLE_UTAH_PROJECT` and custom M1 layouts cleanly with zero geometry discrepancies against 2D heights/soffits.
  * Mobile/tablet E2E verifies offline field checklist completion and sync.

---

## 3. Lifecycle Governance & Definition of Done

Every milestone deliverable must satisfy:
1. **Type Safety & Build:** `pnpm typecheck` and `pnpm build` succeed across all packages.
2. **Automated Verification:** `pnpm test` passes with deterministic unit/snapshot coverage for all new math, rule, or takeoff logic (plus Playwright E2E for `M1+` UI flows).
3. **Documentation Sync:** Any new schema fields, rule IDs, or package exports update [ARCHITECTURE.md](./ARCHITECTURE.md) and [REQUIREMENTS.md](./REQUIREMENTS.md) in the same PR.
