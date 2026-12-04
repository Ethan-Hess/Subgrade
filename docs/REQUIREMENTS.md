# Subgrade Requirements Specification

> **Status:** Active Specification (`M2` Completed → `M6` Full Lifecycle)
> **Related Docs:** [PRD.md](./PRD.md) · [ARCHITECTURE.md](./ARCHITECTURE.md) · [ROADMAP.md](./ROADMAP.md) · [RULE_PACK_SDK.md](./RULE_PACK_SDK.md)

---

## 1. Stakeholder Personas

| Persona | Primary Objective | Key Friction Addressed |
| :--- | :--- | :--- |
| **DIY Homeowner** | Design a code-compliant basement layout, avoid failed city inspections, and buy accurate lumber/drywall quantities. | Cryptic IRC/NEC rules (egress, fireblocking, GFCI/AFCI), manual cut planning waste, confusing permit submittal packets. |
| **Small Contractor / Estimator** | Turn basement walk-through measurements into accurate phased BOM quotes, cut lists, and permit plans in minutes. | Partial-finish existing conditions vary room-to-room; lumber prices fluctuate; manual quoting takes hours per bid. |
| **Building Inspector / Plan Reviewer** | Verify submitted floorplans against local residential building codes quickly and unambiguously. | Missing dimension chains, unlabeled ceiling heights/soffits, unclear egress window well dimensions, unindexed electrical layouts. |
| **Open-Source Rule Contributor** | Author, test, and maintain state/municipal amendments without modifying canvas or CAD internals. | Rigid proprietary CAD engines that hardcode a single jurisdiction's rules. |

---

## 2. Functional Requirements

### 2.1 Interactive 2D CAD & Scene Modeling (`FR-CAD`)

| ID | Requirement | Acceptance Criteria | Target |
| :--- | :--- | :--- | :--- |
| `FR-CAD-01` | **Architectural Units & Snapping** | All geometry coordinates stored as exact integer `EighthInches` (`1/8"`). Cursor and tools support toggling `1"` coarse grid snap, `1/4"` fine grid snap, and endpoint/face anchor snap (`snapPointWithAnchors`), displaying live architectural feet-inches (`14'-6 3/8"`). | `M0`–`M1` (`Done`) |
| `FR-CAD-02` | **Existing Conditions Modeling** | Users can draw, resize, and edit `FoundationWall` perimeters (cast concrete or CMU, thickness, `slabToJoistHeightIn`), `StructuralPost` columns, `StructuralBeam` spans, `HvacSoffit` drops, `ElectricalPanel` locations, `PlumbingStubOut` roughs, and `WindowBuck` openings. | `M1` (`Done`) |
| `FR-CAD-03` | **Proposed Framing & Openings** | Users can draw `FramedWall` segments (`2x4` or `2x6`, `16"` or `24"` OC, furring wall toggle + concrete gap) and insert parametric `WallOpening` elements (interior pre-hung doors, cased openings, egress windows) with automatic wall segmentation and swing/rough-opening dimensions. | `M1` (`Done`) |
| `FR-CAD-04` | **Room Detection & Finish State** | Closed wall loops automatically resolve into `Room` polygons with computed area (`sq ft`), perimeter (`lf`), `targetUse` classification (`habitable`, `bedroom`, `bathroom`, `laundry`, `hallway`, `utility`, `storage`), `finishedCeilingHeightIn`, and per-room/wall `ConstructionPhase`. | `M1` (`Done`) |
| `FR-CAD-05` | **Parametric Bathroom & Fixture Presets** | Users can place and rotate (`0°/90°/180°/270°`) standard presets: Toilet (`30"x30"` envelope, `15"` side centerline, `21"` front clearance), Vanity (`30"/36"/48"/60"`, `21"` front clearance), Shower (`32"x32"` min / `36"x36"` std), and Tub/Shower (`30"x60"`). | `M1` (`Done`) |
| `FR-CAD-06` | **Command Undo/Redo & Dimension Entry** | Canvas supports keyboard/toolbar undo & redo (100+ steps) and direct numeric feet-inches length entry during wall drawing or property inspection. | `M1` (`Done`) |
| `FR-CAD-07` | **MEP Overlay Authoring** | Users can inspect and override auto-placed electrical receptacles, switches, smoke/CO alarms, bath exhaust fans, and PEX/DWV plumbing runs on the 2D canvas. | `M3` |

### 2.2 Building Code Compliance Engine (`FR-CODE`)

| ID | Requirement | Acceptance Criteria | Target |
| :--- | :--- | :--- | :--- |
| `FR-CODE-01` | **Ceiling & Projection Heights (IRC R305.1)** | Flags `error` if habitable/bedroom/hallway finished height `< 84.0"` (`7'-0"`), bathroom/laundry `< 80.0"` (`6'-8"`), beam/HVAC soffit clearance `< 76.0"` (`6'-4"`), or shower `30"x30"` headroom `< 80.0"`. | `M0`–`M2` (`Done`) |
| `FR-CODE-02` | **Bedroom Egress Windows & Wells (IRC R310)** | Every `bedroom` requires an egress window with net clear opening `>= 5.7 sq ft` (`820.8 sq in`), height `>= 24"`, width `>= 20"`, sill `<= 44"`, window well horizontal projection `>= 36"`, and permanent ladder/steps flagged when well depth `> 44"`. | `M2` (`Done`) |
| `FR-CODE-03` | **Fireblocking (IRC R302.11)** | Flags `warning` on continuous framed walls `> 10.0 ft` and at furring-to-joist concealed space transitions requiring horizontal/vertical fireblocking. | `M0`–`M2` (`Done`) |
| `FR-CODE-04` | **Smoke & CO Alarms (IRC R314 / R315)** | Validates `120V` hardwired battery-backed smoke alarm inside every bedroom and interconnected smoke + CO alarm outside bedroom suites/sleeping areas. | `M2` (`Done`) |
| `FR-CODE-05` | **Electrical Spacing, GFCI/AFCI & Panel Clearance (NEC 110.26 / 210.52 / 210.8 / 210.12)** | Validates max `12 ft` receptacle spacing (`NEC 210.52`, no wall point `> 6 ft` from outlet) on walls `>= 2 ft` wide, GFCI (`NEC 210.8`) in bathrooms/wet/unfinished zones, AFCI (`NEC 210.12`) in bedrooms/living spaces, and unobstructed `30"x36"` `ClearanceZone` (`NEC 110.26`) in front of `mainElectricalPanel`. | `M2` (`Done`) |
| `FR-CODE-06` | **Bathroom Ventilation & Fixture Clearances (M1505.4 / R303.3, IPC 405.3.1 / P2705.1)** | Requires `>= 50 CFM` exterior-vented fan when bathroom lacks an operable `>= 3 sq ft` window (`M1505.4 / R303.3`), plus `15"` toilet side centerline and `21"` front fixture `ClearanceZone` checks (`IPC 405.3.1 / P2705.1`). | `M0`–`M2` (`Done`) |
| `FR-CODE-07` | **Interactive Canvas Diagnostics** | Clicking any finding in the compliance panel highlights and pans/zooms to the offending `entityIds` on the canvas, renders `ClearanceZone` overlays, and provides an inline code citation and URL. | `M2` (`Done`) |
| `FR-CODE-08` | **Pluggable Multi-Jurisdiction Packs (`RulePackRegistry`)** | `RulePackRegistry` loads jurisdiction-specific `RulePack`s with `baseJurisdiction` inheritance and municipal suffix fallback (Utah baseline in `M2` + state/municipal overrides in `M6`) without altering `@subgrade/geometry` or canvas code. | `M2` (`Done`), `M6` |

### 2.3 Phased Material Takeoff, Optimization & Costing (`FR-TAKEOFF`)

| ID | Requirement | Acceptance Criteria | Target |
| :--- | :--- | :--- | :--- |
| `FR-TAKEOFF-01` | **6-Phase Quantity Extraction** | Derives deterministic material quantities directly from `BasementProject` entities for Phases 1–6 (`Framing`, `Rough Plumbing`, `Rough Electrical`, `Insulation & Drywall`, `Flooring & Trim`, `Paint & Final`), excluding phases already completed per room/wall. | `M3` |
| `FR-TAKEOFF-02` | **1D Multi-Stock Lumber Optimization** | Packs studs, plates, headers, and fireblocking using FFD (`pack1DLumber`) across selectable/mixed `96"`, `120"`, `144"` stock with `0.125"` saw kerf, reporting total boards, cut offsets, and waste %. | `M0`–`M3` |
| `FR-TAKEOFF-03` | **2D Drywall Sheet Nesting** | Nests wall/ceiling panels onto `4x8` (`96"x48"`) and `4x12` (`144"x48"`) sheets (`pack2DDrywallSheets`), segregating standard gypsum, moisture-resistant board, and wet-area tile backer, reporting scrap efficiency %. | `M0`–`M3` |
| `FR-TAKEOFF-04` | **MEP & Slab Trenching Estimators** | Calculates PEX (`+15%` slack), PVC DWV runs, concrete trenching linear feet (fixture drains `> 12"` from stub-outs), and Romex `12/2`, `14/2`, `14/3` runs (`taxicab * 1.10 + boxCount * 12"`). | `M3` |
| `FR-TAKEOFF-05` | **Visual Cut Diagrams & Price Book Costing** | Renders interactive 1D board-cut bars and 2D drywall sheet layouts; resolves BOM line items against regional `PriceBook` JSON with user unit-price overrides and contractor markup %; exports CSV & JSON. | `M3`, `M5` |

### 2.4 Permit Submittal & Export (`FR-PDF`)

| ID | Requirement | Acceptance Criteria | Target |
| :--- | :--- | :--- | :--- |
| `FR-PDF-01` | **Scaled Vector Permit PDF Packet** | Generates multi-page vector PDFs (`@subgrade/pdf-export` via `pdf-lib`) in `8.5x11"` Letter or `11x17"` Tabloid at `1/4" = 1'-0"` or `1/8" = 1'-0"` with title block, scale bar, and north/orientation note. | `M4` |
| `FR-PDF-02` | **Architectural Symbols, Dimensions & Schedules** | Includes hatched foundation vs. framed walls, continuous dimension chains, egress window/well schedules, AIA electrical symbols, plumbing stub/run diagram, and a signed-off Utah IRC Compliance Summary page. | `M4` |
| `FR-PDF-03` | **Contractor Branded Proposals** | Commercial SaaS tier supports custom contractor logo, license number, client quote summary, and itemized/grouped cost breakdown in exported PDFs. | `M5` |

### 2.5 Persistence, Collaboration & Full-Lifecycle Execution (`FR-PLATFORM` / `FR-FIELD`)

| ID | Requirement | Acceptance Criteria | Target |
| :--- | :--- | :--- | :--- |
| `FR-PLATFORM-01` | **Local-First Autosave & Portable Files** | Projects persist automatically to browser `IndexedDB` and export/import as schema-versioned `.subgrade.json` files with validation and automatic up-migration. | `M1` (`Done`) |
| `FR-PLATFORM-02` | **Cloud Sync, Auth & Revision History** | Authenticated users can sync projects to cloud storage, restore prior snapshots, and share read-only review links with homeowners or plan reviewers. | `M5` |
| `FR-FIELD-01` | **3D Read-Only Walkthrough Preview** | Projects the 2D `BasementProject` into a read-only WebGL 3D view showing soffits, beams, ceiling height drops, egress wells, and bath clearances. | `M6` |
| `FR-FIELD-02` | **On-Site Construction & Inspection Tracker** | Mobile/tablet field mode lets users advance rooms across the 6 `ConstructionPhase` stages, attach jobsite photos/notes to walls/rooms, and check off rough-in/framing/final inspection items. | `M6` |

---

## 3. Non-Functional Requirements (`NFR`)

| ID | Category | Requirement & Target Metric |
| :--- | :--- | :--- |
| `NFR-PREC-01` | **Precision & Determinism** | Zero floating-point drift in stored geometry (`EighthInches` integers). Identical inputs must produce identical `ComplianceSummary`, `BinPack1DResult`, `BinPack2DResult`, and BOM outputs across platforms. |
| `NFR-PERF-01` | **Rule Engine Latency** | `evaluateRules()` completes in `< 200 ms` on a typical 2,500 sq ft basement (`~80` walls, `~15` rooms, `~50` openings/fixtures). |
| `NFR-PERF-02` | **Canvas Responsiveness** | Interactive pan, zoom, and grid-snapped dragging maintain `>= 60 fps` (`< 16 ms` frame budget) up to 250 scene entities. |
| `NFR-PERF-03` | **PDF Generation Speed** | Full 4-sheet vector permit PDF generates client-side in `< 3 seconds` for standard residential layouts. |
| `NFR-REL-01` | **Offline & Data Safety** | Local-first workflows (`M1–M4`) work offline after initial app load; autosave debounces within `<= 1 second` without blocking pointer input; invalid `.subgrade.json` imports fail gracefully with actionable errors. |
| `NFR-SEC-01` | **Privacy & Multi-Tenancy** | No user floorplan data leaves the client before `M5` opt-in cloud sync. `M5` SaaS enforces per-tenant authorization, encrypted transport (`TLS 1.3`), and scoped read-only share tokens. |
| `NFR-A11Y-01` | **Accessibility** | Full keyboard navigation for phase toggles, snap controls, property editing, and compliance findings; ARIA labels and non-color-only severity indicators (`ERROR` / `WARNING` text + icons). |
| `NFR-COMP-01` | **Browser & Runtime Support** | Modern evergreen Chromium, Firefox, and Safari desktop browsers for CAD authoring (`M1–M5`); responsive tablet/mobile viewport support for read-only review and field inspection mode (`M6`); Node `>= 22` for core packages and CLI/CI. |

---

## 4. Verification & Traceability Matrix

| Requirement Group | Primary Package(s) | Verification Method |
| :--- | :--- | :--- |
| `FR-CAD-*`, `NFR-PREC-01` | `@subgrade/geometry`, `@subgrade/web` | Vitest unit/property tests (units, snapping, polygon closure) + Playwright canvas E2E (`M1`). |
| `FR-CODE-*`, `NFR-PERF-01` | `@subgrade/rule-engine` | Per-rule positive/negative Vitest fixture suite + benchmark assertion `< 200 ms`. |
| `FR-TAKEOFF-*` | `@subgrade/takeoff` | Packing invariant tests (no cut overlap, kerf & sheet bounds) + golden BOM snapshot tests (`M3`). |
| `FR-PDF-*`, `NFR-PERF-03` | `@subgrade/pdf-export` | PDF structural assertions (`pdf-lib` page count, scale metadata, vector text extraction) + visual inspection (`M4`). |
| `FR-PLATFORM-*`, `FR-FIELD-*` | `@subgrade/web`, SaaS API, `@subgrade/viewer-3d` | Integration tests for IndexedDB migrations, API auth/sync conflict tests (`M5`), WebGL render & mobile viewport E2E (`M6`). |
