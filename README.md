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
    └── PRD.md         # Product Requirements Document (v1 MVP)
```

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
