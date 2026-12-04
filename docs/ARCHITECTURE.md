# Subgrade Architecture Specification

> **Status:** Living Architecture Document (Baseline: `M2` Completed → Target: Full-Lifecycle `M3–M6`)
> **Related Docs:** [PRD.md](./PRD.md) · [REQUIREMENTS.md](./REQUIREMENTS.md) · [ROADMAP.md](./ROADMAP.md) · [RULE_PACK_SDK.md](./RULE_PACK_SDK.md)

---

## 1. Architectural Principles & Open-Core Boundaries

Subgrade is a **2D-first CAD, code-compliance, and construction takeoff platform** for residential basement finishing. Its architecture is governed by five non-negotiable invariants:

1. **Pure, Deterministic Core:** Geometry math, building-code evaluation, and material optimization live in pure TypeScript packages (`@subgrade/geometry`, `@subgrade/rule-engine`, `@subgrade/takeoff`) with zero DOM, Canvas, React, or network dependencies. Given an identical `BasementProject` JSON input and rule pack, outputs are bit-for-bit deterministic across browser, CLI, and server runtimes.
2. **Exact Integer Spatial Units:** All coordinates and dimensions in the scene graph use integer **eighth-inches** (`EighthInches`, where `1 = 1/8"`). Floating-point inches are never stored in canonical project geometry, eliminating cumulative rounding drift during snapping, wall intersections, and cut-list generation.
3. **Existing vs. Proposed Separation:** Existing structural/utility conditions (`ExistingConditions`) are modeled independently from new work (`ProposedLayers`), allowing phased build-up, accurate furring gap tracking, and clean architectural vs. demolition/existing layer rendering.
4. **Local-First Before Cloud:** All v1 authoring, rule validation, takeoff calculation, and basic permit PDF generation (`M1–M4`) execute 100% client-side in the browser with no mandatory backend dependency.
5. **Clean Open-Core Boundary:**
   - **MIT Open-Source Core:** `@subgrade/geometry`, `@subgrade/rule-engine`, `@subgrade/takeoff`, `@subgrade/pdf-export` (standard permit packets), and the local `@subgrade/web` CAD shell.
   - **Commercial / SaaS Layer (`M5+`):** Hosted cloud persistence, multi-user collaboration, contractor team/brand templates, live regional retailer/lumber-yard price book feeds, and customer proposal/billing workflows.

---

## 2. Monorepo Package Topology

### 2.1 Dependency Graph

```mermaid
flowchart TD
    GEO["@subgrade/geometry (MIT)"]
    RULES["@subgrade/rule-engine (MIT)"]
    TAKEOFF["@subgrade/takeoff (MIT)"]
    PDF["@subgrade/pdf-export (Planned M4, MIT)"]
    VIEW3D["@subgrade/viewer-3d (Planned M6, MIT)"]
    WEB["@subgrade/web (React + Konva Shell)"]
    SAAS["Commercial SaaS API & Sync Adapter (Planned M5)"]

    RULES --> GEO
    TAKEOFF --> GEO
    PDF --> GEO
    PDF --> RULES
    PDF --> TAKEOFF
    VIEW3D --> GEO
    WEB --> GEO
    WEB --> RULES
    WEB --> TAKEOFF
    WEB -.-> PDF
    WEB -.-> VIEW3D
    WEB -.-> SAAS
    SAAS -.-> RULES
    SAAS -.-> TAKEOFF
```

### 2.2 Workspace Responsibilities

| Package / App | Current Status (`M2`) | Target Full-Lifecycle Scope |
| :--- | :--- | :--- |
| `packages/geometry` | Implemented (`M1`): `units.ts`, `math.ts`, `types.ts`, `schema.ts`, `segments.ts`, `rooms.ts` | Maintain exact `EighthInches` invariants, wall-splitting, room polygon solver, and `.subgrade.json` schema migrations. |
| `packages/rule-engine` | Implemented (`M2`): `engine.ts`, `types.ts`, `registry.ts`, full 2021 Utah IRC + NEC suite in `utah/rules.ts` | Multi-state/municipal rule packs (`M6`) registered via `RulePackRegistry` using [RULE_PACK_SDK.md](./RULE_PACK_SDK.md). |
| `packages/takeoff` | Implemented (`M0`): `packing-1d.ts`, `packing-2d.ts`, `utah-price-book.json` | Scene-graph-to-BOM extractor across all 6 construction phases (`M3`), multi-stock `96"/120"/144"` 1D optimizer, `4x8`/`4x12` 2D nesting, Taxicab MEP routing, cost rollups, CSV/JSON exporters. |
| `packages/pdf-export` | Planned (`M4`) | Pure TypeScript `pdf-lib` vector generator producing architectural-scale (`1/4" = 1'-0"`, `1/8" = 1'-0"`) Letter/Tabloid permit packets and compliance summaries. |
| `packages/viewer-3d` | Planned (`M6`) | Read-only WebGL/Three.js scene builder projecting 2D walls, soffits, beams, openings, and fixtures into 3D walkthrough meshes. |
| `apps/web` | Implemented (`M1–M2`): Interactive 2D CAD workspace, undo/redo, IndexedDB persistence, Layer 4 `ClearanceZone` overlays, interactive compliance inspector | Cut-diagram visualizers & BOM UI (`M3`), permit PDF export (`M4`), and optional SaaS sync client (`M5`). |

---

## 3. Canonical Data Model & Lifecycle State

### 3.1 Spatial Coordinate System (`@subgrade/geometry`)

- **Canonical Unit:** `EighthInches` (`1` unit = `1/8"` = `0.125"`). `1 foot = 96 eighth-inches`.
- **Snapping Steps:**
  - Coarse grid snap: `COARSE_SNAP_EIGHTHS = 8` (`1"`).
  - Fine grid snap: `FINE_SNAP_EIGHTHS = 2` (`1/4"`).
  - Anchor snap (`snapPointWithAnchors`): snaps to endpoints, midpoints, and wall faces within a configurable threshold before falling back to grid snap.
- **Display Formatting:** `formatArchitectural(eighths)` reduces fractions via GCD (e.g., `14'-6 3/8"`, `0'-8"`).
- **Canvas Projection:** World coordinates (`EighthInches`) map to screen pixels via `toPx(eighths) = (eighths / 8) * PX_PER_INCH * stageScale + stageOffset`. Screen pointer events invert this transform before snapping.

### 3.2 Scene Graph Schema (`BasementProject`)

```mermaid
erDiagram
    BASEMENT_PROJECT ||--|| PROJECT_METADATA : has
    BASEMENT_PROJECT ||--|| EXISTING_CONDITIONS : contains
    BASEMENT_PROJECT ||--|| PROPOSED_LAYERS : contains
    EXISTING_CONDITIONS ||--o{ FOUNDATION_WALL : includes
    EXISTING_CONDITIONS ||--o{ STRUCTURAL_POST : includes
    EXISTING_CONDITIONS ||--o{ STRUCTURAL_BEAM : includes
    EXISTING_CONDITIONS ||--o{ HVAC_SOFFIT : includes
    EXISTING_CONDITIONS ||--o{ WINDOW_BUCK : includes
    EXISTING_CONDITIONS ||--o{ PLUMBING_STUB_OUT : includes
    EXISTING_CONDITIONS ||--o| ELECTRICAL_PANEL : includes
    PROPOSED_LAYERS ||--o{ FRAMED_WALL : includes
    PROPOSED_LAYERS ||--o{ ROOM : defines
    PROPOSED_LAYERS ||--o{ BATH_FIXTURE : places
    FRAMED_WALL ||--o{ WALL_OPENING : "contains (M1)"
    PROPOSED_LAYERS ||--o{ MEP_ELEMENT : "routes (M3)"
```

#### Core Existing Entities (`ExistingConditions`)
- `FoundationWall`: closed or open polyline `path`, `thicknessIn`, `material` (`cast_concrete` | `cmu_block`), `slabToJoistHeightIn`.
- `StructuralPost`: `position`, `type` (`steel_telepost` | `wood_post` | `concrete_column`), `diameterIn`.
- `StructuralBeam` & `HvacSoffit`: `[Point2D, Point2D]` span, `dropDepthIn`, `widthIn`.
- `WindowBuck`: `wallId`, `offsetAlongWallIn`, `widthIn`, `heightIn`, `sillHeightAboveSlabIn`, `isEgress`, `windowWellProjectionIn`, `windowWellDepthIn`.
- `Utilities`: `mainElectricalPanel` (with `requiredClearanceDepthIn`, typically `36"`) and `plumbingStubOuts` (`toilet_rough`, `sink_drain`, `shower_drain`, `main_stack`).

#### Core & Planned Proposed Entities (`ProposedLayers`)
- **Implemented (`M0–M1`):**
  - `FramedWall`: `startPoint`, `endPoint`, `studSize` (`2x4` | `2x6`), `studSpacingIn` (`16` | `24`), `isFurringWall`, `gapToFoundationIn`, `phase`, with deterministic intersection splitting (`splitWallsAtIntersections`) and priority snapping (`snapPointWithAnchorsAndFaces`).
  - `WallOpening` (`M1`): `wallId`, `kind` (`interior_door` | `cased_opening` | `egress_window`), `offsetAlongWallEighths` (`EighthInches`), `widthIn`, `heightIn`, `sillHeightIn`, `hingeSide`, `swingDirection`, `isEgress`.
  - `Room`: `name`, `boundaryWallIds`, `targetUse` (`habitable` | `bedroom` | `bathroom` | `laundry` | `hallway` | `utility` | `storage`), `finishedCeilingHeightIn`, `moistureProtectionRequired`, `phase`, ventilation/alarm attributes, plus derived `polygon`, `areaSqFt`, and `perimeterLf` resolved via `detectRoomPolygons` / `reconcileRooms`.
  - `BathFixture`: `roomId`, `type` (`toilet` | `vanity` | `shower` | `tub_shower`), `position`, `widthIn`, `depthIn`, `rotationDeg`.
- **Planned Extensions (`M3`):**
  - `ElectricalDevice` & `CircuitRun` (`M3`): receptacles (`standard`, `gfci`, `afci`, `dedicated`), switches, light fixtures, `120V` interconnected smoke/CO alarms, and bath exhaust fans.
  - `PlumbingRun` (`M3`): PEX supply and PVC DWV segments connecting `plumbingStubOuts` to `BathFixture` / laundry nodes, flagging slab trenching when offset `> 12"`.

### 3.3 Six-Phase Construction State Machine

Every `FramedWall` and `Room` carries a `ConstructionPhase` (`CONSTRUCTION_PHASES`), enabling partial-finish basements (e.g., an already-framed rec room alongside an unframed bathroom) to compute accurate incremental takeoffs:

```mermaid
stateDiagram-v2
    [*] --> Unframed: Existing conditions modeled
    Unframed --> Framed: Studs, plates, headers, fireblocking
    Framed --> RoughIn: PEX/DWV, electrical boxes & Romex, HVAC
    RoughIn --> DrywallAndInsulation: Batts, gypsum/MR board, tape & mud
    DrywallAndInsulation --> FlooringAndTrim: Underlayment, LVP/tile/carpet, doors, base
    FlooringAndTrim --> PaintAndFinal: Primer/paint, cover plates, finish fixtures
    PaintAndFinal --> [*]
```

*Note: In TypeScript, phase enum literals use human-readable names (`"Unframed"`, `"Framed"`, `"Rough-In"`, `"Drywall & Insulation"`, `"Flooring & Trim"`, `"Paint & Final"`).*

Takeoff extraction skips materials for phases already marked complete (`projectCurrentPhase <= targetPhase` filtering) or allows toggling "work remaining from phase X forward" per room/wall.

### 3.4 Schema Versioning & Undo/Redo (`M1`)

- **Schema Migration:** Persisted `.subgrade.json` and `IndexedDB` records wrap `BasementProject` in `SubgradeDocument` (`CURRENT_SCHEMA_VERSION = 1`, `appVersion`, `updatedAtIso`) validated with `zod` (`createDocument`, `migrateDocument`, `safeParseDocument`, `DocumentValidationError`), including automatic `M0`/`v0` → `v1` up-migration.
- **Command Stack (`M1`):** Canvas and inspector mutations execute via immutable reducer actions in `editorReducer` (`MAX_HISTORY_STEPS = 100`) and `useKeyboardShortcuts`, keeping `past`/`present`/`future`, `reconcileRooms`, and `selectedEntity` synchronized.

---

## 4. 2D CAD Canvas & Interaction Architecture (`@subgrade/web`)

`BasementCanvas` uses `react-konva` layered rendering to separate static/low-frequency geometry from high-frequency pointer feedback:

```mermaid
flowchart TB
    Stage["Konva Stage (Pan, Wheel-Zoom, World Transform)"]
    L1["Layer 1: Drafting Grid (1' minor / 4' major, non-listening)"]
    L2["Layer 2: Existing Conditions (Foundation, Beams, Soffits, Posts, Stubs, Panel)"]
    L3["Layer 3: Proposed Layers (Framed Walls, Openings, Rooms, Fixtures, MEP)"]
    L4["Layer 4: Compliance & Clearance Overlays (Code Badges, ClearanceZone 21in/36in Zones)"]
    L5["Layer 5: Active Tool & Snap Overlay (Ghost Wall, Snap Reticle, Dimension Callout)"]

    Stage --> L1
    Stage --> L2
    Stage --> L3
    Stage --> L4
    Stage --> L5
```

- **Performance Strategy:**
  - `Layer 1` sets `listening={false}` to bypass hit-graph indexing on hundreds of grid lines.
  - Heavy derivations (`evaluateRules`, full BOM takeoff) run in `useMemo` or a dedicated Web Worker if entity count grows, keeping drag/pan/zoom at 60 fps while ghost-wall snapping updates at pointer frequency.
- **Tool State Machine (`M1`):** `Select` | `DrawFoundation` | `DrawFramedWall` | `PlaceOpening` | `PlaceFixture` | `PlaceUtility` | `Measure` | `Pan`. Each tool consumes normalized pointer coordinates in `EighthInches`.

---

## 5. Building Code Rule Engine (`@subgrade/rule-engine`)

### 5.1 Execution Pipeline

```mermaid
sequenceDiagram
    participant UI as Web Canvas / CLI
    participant Reg as RulePackRegistry
    participant AST as buildSceneGraphAST()
    participant Engine as evaluateRules()
    participant Rules as Active RulePack

    UI->>Reg: evaluateProject(project)
    Reg->>Reg: Resolve exact / baseJurisdiction / municipal fallback
    Reg->>AST: Readonly<BasementProject>
    AST-->>Engine: SceneGraphAST (spatial maps + panelClearanceBox)
    loop For each RuleDefinition in active pack
        Engine->>Rules: rule.evaluate(ast)
        Rules-->>Engine: RuleFinding[] (+ optional ClearanceZone)
    end
    Engine-->>UI: ComplianceSummary (durationMs, counts, passed, findings)
```

### 5.2 Design Contracts

- **`RuleDefinition` & `RulePack`:** Stateless pure descriptors (`{ id, jurisdiction, title, codeReference, sourceUrl?, evaluate(ast): RuleFinding[] }`) grouped into `RulePack` bundles (`{ jurisdiction, title, baseJurisdiction?, rules }`). See [RULE_PACK_SDK.md](./RULE_PACK_SDK.md) for authoring and pass/fail fixture requirements.
- **`RuleFinding` & `ClearanceZone`:** Always attaches `entityIds: string[]` so `@subgrade/web` can highlight violating walls, rooms, beams, soffits, windows, panels, or fixtures, plus an optional `clearanceZone?: ClearanceZone` (`x`, `y`, `width`, `height` in `EighthInches`, optional `rotationDeg` and `label`) rendered on Layer 4.
- **Spatial Indexing (`M2`):** `buildSceneGraphAST(project)` computes `roomsById`, `roomPolygons`, `wallsById`, `wallLengthsIn`, `openingsByWallId`, `openingsByRoomId`, `windowBucksByWallId`, `windowBucksByRoomId`, `fixturesByRoomId`, and `panelClearanceBox` in a single pass, alongside pure 2D clearance helpers (`boxesIntersect`, `segmentIntersectsBox`, `getFixtureFrontClearanceBox`, `getFixtureSideClearanceBoxes`, `getBeamBox`, `getSoffitBox`), keeping total evaluation latency `< 200 ms`.
- **Jurisdiction Packs & `RulePackRegistry` (`M2` → `M6`):** `defaultRulePackRegistry` ships with `UTAH_2021_RULE_PACK` (`US-UT`) covering `R305.1`, `R310`, `R302.11`, `R314/R315`, `NEC 110.26/210.52/210.8/210.12`, `M1505.4/R303.3`, and `IPC 405.3.1/P2705.1`. `RulePackRegistry` supports exact jurisdiction match, `baseJurisdiction` rule inheritance/override, and municipal suffix fallback (e.g., `US-UT-SouthJordan` → `US-UT`).

---

## 6. Phased Takeoff, Optimization & Costing Pipeline (`@subgrade/takeoff`)

```mermaid
flowchart LR
    Project["BasementProject + Room/Wall Phases"] --> Extract["Phase Quantity Extractor (M3)"]
    Extract --> Lumber["1D FFD Lumber Packer (pack1DLumber)"]
    Extract --> Drywall["2D Guillotine Sheet Packer (pack2DDrywallSheets)"]
    Extract --> MEP["Taxicab MEP & Finish Calculators"]
    Lumber --> BOM["Aggregated Bill of Materials (BOM)"]
    Drywall --> BOM
    MEP --> BOM
    PriceBook["Regional PriceBook JSON / Feed"] --> Cost["Line-Item Cost Estimator"]
    BOM --> Cost
    Cost --> Export["UI Cut Diagrams / CSV / JSON / PDF"]
```

- **Phase 1 (Framing):** Extracts stud counts (16"/24" OC + corner tees + king/jack studs + cripples), headers, sole plates (pressure-treated on slab), double top plates, and mid-span fireblocking; optimizes across `96"`, `120"`, and `144"` stock with `0.125"` saw kerf (`DEFAULT_SAW_KERF_IN`).
- **Phase 2 (Rough Plumbing):** Sums `3/4"` & `1/2"` PEX runs (`+15%` slack) and `3"`/`2"`/`1.5"` PVC DWV runs; flags concrete slab trenching where fixture drains exceed `12"` from existing stub-outs.
- **Phase 3 (Rough Electrical):** Generates compliant receptacle placements (`<= 12'` spacing, walls `>= 2'` wide) and routes `12/2`, `14/2`, `14/3` NM-B Romex via Manhattan/taxicab distance (`distance * 1.10 + boxCount * 12"`).
- **Phase 4 (Insulation & Drywall):** Computes R-13/R-20 cavity insulation and extracts rectangular wall/ceiling sheet panels separated by `moistureResistant` flag (standard vs. green/purple board vs. wet-area backer), nested via shelf-based 2D guillotine packing on `4x8` (`96"x48"`) or `4x12` (`144"x48"`) sheets.
- **Phase 5 (Flooring, Trim & Doors):** Room polygon area `* 1.10` waste factor, perimeter baseboard linear feet `* 1.10`, pre-hung door count `+ 2` casing sets per door.
- **Phase 6 (Paint & Final):** `(wallArea + ceilingArea) / 375 sq ft/gal * 2 coats`, trim paint (`500 lf/gal`), outlet/switch cover plates, and finish plumbing/lighting fixtures.

---

## 7. Permit Submittal & Vector PDF Pipeline (`@subgrade/pdf-export`, Planned `M4`)

- **Rendering Engine:** Pure TypeScript using `pdf-lib` (no headless browser dependency) converting `EighthInches` vector paths directly to PDF points (`72 pt/in`) at exact architectural scale (`1/4" = 1'-0"` or `1/8" = 1'-0"`).
- **Standard Sheet Set:**
  1. **Sheet A0 — Cover, Code Summary & Project Data:** Address, jurisdiction, square-footage breakdown, room finish schedule, and pass/fail Utah IRC compliance table.
  2. **Sheet A1 — Existing Conditions vs. Proposed Floorplan:** Hatch-differentiated concrete foundation vs. new stud framing, continuous outer/inner dimension chains, door/egress window tags, and room labels.
  3. **Sheet A2 — Electrical, Life-Safety & Mechanical Plan:** AIA symbols for GFCI/AFCI circuits, `120V` smoke/CO alarms, exhaust fans, HVAC soffits, and `30"x36"` panel clearance zone.
  4. **Sheet A3 — Plumbing Layout & Framing/Takeoff Schedules:** Stub-outs, trenching callouts, fixture clearances, and cut-list/BOM summary (optional contractor sheet).

---

## 8. Full-Lifecycle Platform, Operations & Quality Architecture

### 8.1 Persistence & Sync Evolution

| Lifecycle Stage | Storage Mechanism | Capabilities |
| :--- | :--- | :--- |
| **`M1–M4` (Local-First)** | Browser `IndexedDB` + `.subgrade.json` file export/import | Instant offline autosave, zero account friction, portable project files, versioned JSON migrations. |
| **`M5` (Cloud & Collaboration)** | Cloud API + Relational DB (project metadata, users, teams) + Object/JSONB store (versioned scene snapshots) | Auth (OAuth/passkey), optimistic concurrency (`etag`/revision), shareable read-only client/inspector links, contractor team workspaces, vendor price-book sync. |
| **`M6` (Field Execution)** | Offline-capable PWA cache + incremental sync | On-site tablet phase checklist (`Framed` → `Rough-In` → `Drywall`...), photo/note attachments pinned to `entityIds`, inspection pass tracking. |

### 8.2 Security, Privacy & Reliability Boundaries

- **Client-Side Privacy (`M1–M4`):** Homeowner floorplans and addresses never leave the browser unless explicitly exported or synced in `M5`.
- **Multi-Tenant Isolation (`M5`):** Project ownership and contractor-client permissions enforced server-side per workspace/tenant; read-only permit share tokens scoped strictly to snapshot IDs without write or price-markup visibility.
- **Schema Validation:** All imported `.subgrade.json` payloads and API requests validated against strict runtime schemas (e.g., Zod) before entering the scene graph.

### 8.3 Quality & Testing Pyramid

1. **Unit & Property Tests (`Vitest`):** Exact arithmetic round-trips (`inchesToEighths` ↔ `formatArchitectural`), polygon winding/area, 1D/2D packer invariants (no overlapping cuts, kerf respected, utilization bounds), and rule-by-rule pass/fail fixtures.
2. **Golden Project Snapshot Tests:** End-to-end deterministic snapshots on reference basements (e.g., `SAMPLE_UTAH_PROJECT`) asserting exact `ComplianceSummary` findings and BOM quantities.
3. **Browser & Visual E2E Tests (`Playwright`, `M1+`):** Interactive wall drawing, grid snapping, zoom/pan, persistence reload, and PDF byte/page-count verification.
4. **CI Gate:** Every PR executes `pnpm typecheck`, `pnpm test`, and `pnpm build` across all workspace packages.
