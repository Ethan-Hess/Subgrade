# Product Requirements Document: Subgrade

> **Full-Lifecycle Documentation:** See [ARCHITECTURE.md](./ARCHITECTURE.md) for system design, [REQUIREMENTS.md](./REQUIREMENTS.md) for traceable `FR-*`/`NFR-*` acceptance criteria, and [ROADMAP.md](./ROADMAP.md) for the sequenced `M0`–`M6` delivery plan.

## House Finishing & Code-Compliant Takeoff App (v1 MVP & Lifecycle Vision)

## 1. Executive Summary & Product Vision

### 1.1 Product Description

**Subgrade** is a browser-based, 2D-first interactive CAD, code-compliance validation, and construction takeoff application tailored specifically for residential basement finishing projects. It empowers DIY homeowners and small residential contractors to model existing unfinished basement conditions, lay out new framing, utility runs, and fixtures, automatically validate designs against local building codes, and generate exact cut lists, bill of materials (BOM), cost estimates, and permit-ready PDF drawing sets.

While a read-only WebGL 3D preview is planned for post-MVP releases, the v1 MVP strictly focuses on a high-performance 2D vector canvas optimized for speed, precision grid snapping, and determinism.

### 1.2 v1 MVP Scope

The primary focus of v1 is transforming an unfinished or partially finished basement (typically 500 to 2,500 sq ft) into a fully finished living space that includes at least one complete bathroom, enclosed utility/mechanical rooms, and living/bedroom zones.

The application tracks room states and element properties across six distinct sequential construction phases:

1. **Unframed** (Existing foundation, structural elements, utility locations)
2. **Framed** (Stud layout, plates, headers, fireblocking, door/window openings)
3. **Rough-In** (Plumbing DWV/PEX runs, electrical circuits/boxes, bath exhaust, HVAC soffits)
4. **Drywall & Insulation** (Wall/ceiling insulation, standard drywall, moisture-resistant drywall, backer board)
5. **Flooring & Trim** (Underlayment, LVP/tile/carpet, baseboard, interior pre-hung doors, casings)
6. **Paint & Final** (Wall/ceiling paint coverage, trim paint, electrical cover plates, plumbing finish fixtures)

### 1.3 Distribution & Monetization Strategy

The project follows an **Open-Core** architectural and business model:

* **Open-Source Core Engine (MIT License):** Pure TypeScript packages handling 2D geometry math, 1D/2D bin-packing optimization algorithms, state/municipal rule pack execution, and deterministic material calculation formulas.
* **SaaS Commercial Web Layer (Proprietary):** Hosted web application providing cloud saves, real-time user collaboration, branded permit-packet vector PDF exports, localized lumber yard/hardware retailer price books, and team management tools for small contractors.

---

## 2. Target Personas & User Stories

| Persona | Primary Goal | Key Pain Points | Core Requirement |
| :--- | :--- | :--- | :--- |
| **DIY Homeowner (Utah)** | Finish an unfinished basement safely without failing city inspections or wasting thousands on excess lumber. | Unsure of local building code (sill heights, fireblocking, GFCI/AFCI); manual cut planning causes ~20% lumber waste; standard municipal PDF submittal checklists are confusing. | Drag-and-drop layout tool that flags building code violations in real time, generates an optimized cutting diagram, and exports a city-compliant permit plan. |
| **Small Contractor / Estimator** | Rapidly generate accurate line-item quotes, lumber cut lists, and room finish phase tracking for clients. | Estimating takes hours per job; existing conditions vary per room (some walls already framed/finished); retail lumber prices fluctuate. | Room-by-room finish state toggling, regional price book integration, fast PDF permit plan generation, and minimal scrap multi-board cutting stock algorithms. |
| **Open-Source Contributor** | Extend the engine to support specific municipal building code amendments and regional material dimensions. | Building codes vary drastically across jurisdictions (e.g., Utah amendments vs. California seismic rules); rigid CAD tools cannot be customized via code. | Declarative JSON/TypeScript schema for rule packs, decoupled geometry engine, and clear extension interfaces for national/local code packages. |

### 2.1 User Stories & Acceptance Criteria

* **US-01: DIY Homeowner — Wall & Obstruction Modeling:** Continuous dimension callouts in feet and inches (down to 1/16 in precision), 1-inch and 1/4-inch grid snapping + object endpoints, overall ceiling height and soffit drops.
* **US-02: DIY Homeowner — Automated Code Validation & Permit PDF:** Background rule check < 200 ms, visual warnings with exact code references (e.g., IRC R305.1), multi-page vector PDF "Export Permit Packet".
* **US-03: Small Contractor — Partial Finish Toggling & 1D/2D Cut Optimization:** Per-wall/room `finish_state`, 1D lumber cut diagram (8', 10', 12' stock with kerf compensation), 2D drywall nesting (4x8 and 4x12 sheets) with scrap efficiency percentage.
* **US-04: Open-Source Contributor — Custom Rule Pack Authoring:** Standardized `RuleDefinition` interface receiving a read-only scene graph AST and returning typed findings (`error`, `warning`, `info`).

---

## 3. High-Level Architecture & Data Model

* **Units:** Internal spatial coordinates stored in exact integer **eighth-inches** (`1 = 1/8"`). Display formats render as Fractional Architectural Feet-Inches (e.g., `14'-6 3/8"`).
* **Grid & Snapping Systems:** Coarse snapping (1-inch = 8 eighth-inches) and fine snapping (1/4-inch = 2 eighth-inches), plus node/endpoint/face snapping.
* **Data Model:** Explicit separation between `existing_conditions` (`foundation_walls`, `structural_posts`, `structural_beams`, `hvac_soffits`, `utilities`, `window_bucks`) and `proposed_layers` (`framed_walls`, `rooms`).
* **Parametric Bathroom Presets:** Toilet (`30" x 30"`, 15" side centerline, 21" front clearance), Vanity/Sink (`30/36/48/60"`, 21" front clearance, 20A GFCI), Shower (`32x32` min / `36x36` std, 30x30" @ 80" height), Tub/Shower (`30x60"`, 72" moisture backing).

---

## 4. Utah Building Code Rule Engine Specifications (2021 Utah IRC)

* **Habitable Room Ceiling Height (IRC R305.1):** Minimum `84.0"` (`7'-0"`).
* **Bathroom & Laundry Ceiling Height (IRC R305.1):** Minimum `80.0"` (`6'-8"`), including `30x30"` above showerhead.
* **Beam / Duct Projection Height (IRC R305.1):** Minimum `76.0"` (`6'-4"`).
* **Bedroom Egress Windows (IRC R310):** Net clear opening >= `5.7 sq ft` (`820.8 sq in`), height >= `24"`, width >= `20"`, sill <= `44"`.
* **Egress Window Well & Ladder:** Horizontal projection >= `36"`; permanent ladder/steps if depth > `44"`.
* **Fireblocking (IRC R302.11):** Every `10.0 ft` horizontal run and at top-plate/joist transitions.
* **Smoke & CO Alarms (IRC R314/R315):** Smoke inside every bedroom, interconnected smoke + CO outside bedroom suites, 120V hardwired with battery backup.
* **Electrical Receptacle Spacing:** Max `12 ft` spacing (no point > `6 ft` from outlet), any wall >= `2 ft` wide requires an outlet.
* **Electrical Protection (GFCI / AFCI):** GFCI in bathrooms/wet/unfinished areas; AFCI in bedrooms/living areas.
* **Bathroom Mechanical Ventilation:** Minimum `50 CFM` exterior-vented exhaust fan if no operable >= `3 sq ft` window.

---

## 5. Phased Build-Up & Cut-List Math

* **Phase 1 — Framing:** Field studs + corners + openings + sole/double top plates; 1D First-Fit Decreasing (FFD) bin packing over `96"`, `120"`, `144"` stock with `0.125"` kerf.
* **Phase 2 — Rough Plumbing:** 3/4" & 1/2" PEX (+15% slack), 3"/2"/1.5" PVC DWV, fittings, slab trenching (> 12" from stub-out).
* **Phase 3 — Rough Electrical:** Auto-outlet spacing, 12/2 & 14/2 & 14/3 NM-B Romex taxicab runs (`distance * 1.10 + boxCount * 12"`).
* **Phase 4 — Insulation & Drywall:** R-13/R-20 insulation, 2D guillotine sheet nesting (`4x8`, `4x12`), standard vs. moisture-resistant gypsum, screws/compound/tape/corner bead.
* **Phase 5 — Flooring, Trim & Doors:** Room area * `1.10`, baseboard linear feet * `1.10`, pre-hung doors + 2 casing sets each.
* **Phase 6 — Paint & Final:** Wall+ceiling area / `375 sq ft/gal` * `2 coats`, trim paint (`500 lf/gal`), cover plates & fixtures.

---

## 6. Printable Permit-Ready Floorplan PDF Specifications

* Vector PDF export via `pdf-lib` + SVG path parsing (`8.5x11"` Letter or `11x17"` Tabloid at `1/4" = 1'-0"` or `1/8" = 1'-0"`).
* Layer hatching, dual dimension chains, egress tags, AIA electrical symbols, plumbing layout, and Utah Code Compliance Summary sheet.

---

## 7. Release Milestones

For detailed deliverables, dependencies, exit criteria, and post-MVP lifecycle stages, see [ROADMAP.md](./ROADMAP.md).

* **M0 (Baseline — Done):** Monorepo scaffold, `@subgrade/geometry` (`EighthInches`), initial `@subgrade/rule-engine` (3 Utah rules), `@subgrade/takeoff` (1D FFD + 2D guillotine + Utah price book), and read-only Konva prototype.
* **M1 (v1 Core):** Interactive 2D CAD Core & Local Persistence (Konva.js tools, `1"` & `1/4"` snapping, walls, openings, room solver, obstructions, bath presets, undo/redo, `IndexedDB` + `.subgrade.json`).
* **M2 (v1 Compliance):** Complete 2021 Utah IRC Rule Engine (`@subgrade/rule-engine`, live canvas & sidebar diagnostics, rule-pack SDK).
* **M3 (v1 Takeoff):** Automated 6-Phase Material Takeoff & Cut Optimizer (`@subgrade/takeoff`, cut/sheet diagrams, regional Utah price book).
* **M4 (v1.0 GA):** Permit-Ready Vector PDF Submittal (`@subgrade/pdf-export` via `pdf-lib`, Letter/Tabloid architectural sheets).
* **M5 (SaaS Platform):** Cloud Sync, Auth, Revision History, Contractor Quoting & Team Collaboration.
* **M6 (Full Lifecycle):** Multi-Jurisdiction Rule Packs, Read-Only WebGL 3D Preview & Field Inspection Mode.
