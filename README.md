# Subgrade

A browser-based, 2D-first interactive CAD, building-code compliance validation, and construction takeoff application tailored for residential basement finishing projects.

## Architecture (Open-Core Monorepo)

```text
Subgrade/
├── packages/
│   ├── geometry/      # @subgrade/geometry (MIT) — 2D vector math, exact eighth-inch units, snapping, scene graph types
│   ├── rule-engine/   # @subgrade/rule-engine (MIT) — AST construction, 2021 Utah IRC rule pack, compliance checks
│   └── takeoff/       # @subgrade/takeoff (MIT) — 1D FFD bin packing, 2D guillotine nesting, BOM & Utah price book
├── apps/
│   └── web/           # @subgrade/web — React + Vite + Konva.js 2D vector canvas & UI shell
└── docs/
    ├── PRD.md           # Product Requirements Document (vision & v1 scope)
    ├── ARCHITECTURE.md  # Full-lifecycle technical architecture & data model
    ├── REQUIREMENTS.md  # Traceable functional (FR-*) & non-functional (NFR-*) specs
    └── ROADMAP.md       # Sequenced M0–M6 milestones, exit criteria & risks
```

## Documentation

- [Product Requirements Document (PRD)](./docs/PRD.md) — Product vision, target personas, and construction phases
- [Architecture Specification](./docs/ARCHITECTURE.md) — Monorepo topology, `EighthInches` scene graph, compliance & takeoff pipelines, PDF export, and SaaS evolution
- [Requirements Specification](./docs/REQUIREMENTS.md) — Traceable functional (`FR-*`) and non-functional (`NFR-*`) acceptance criteria
- [Product & Engineering Roadmap](./docs/ROADMAP.md) — Sequenced `M0`–`M6` milestones, deliverables, exit gates, and risk mitigations

## Quick Start

```bash
pnpm install
pnpm test
pnpm build
pnpm dev
```

## Workspace Commands

- `pnpm dev` — Start the `@subgrade/web` Vite dev server
- `pnpm build` — Build all packages and the web app
- `pnpm test` — Run Vitest unit tests across all workspace packages
- `pnpm typecheck` — Run `tsc --noEmit` across all packages

## License

Subgrade and its workspace packages (`@subgrade/geometry`, `@subgrade/rule-engine`, `@subgrade/takeoff`, and `@subgrade/web`) are open source under the [MIT License](./LICENSE).
