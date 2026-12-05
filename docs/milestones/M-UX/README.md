# Milestone UX — Craft-Grade Studio UI/UX & Agentic Frontend Architecture

> **Status:** `COMPLETED` (`MUX-01`–`MUX-06` Done)
> **Roadmap Reference:** [ROADMAP.md](../../ROADMAP.md) · [ARCHITECTURE.md](../../ARCHITECTURE.md) · [REQUIREMENTS.md](../../REQUIREMENTS.md)

---

## 1. Epic Goal

Deliver a crisp, homeowner- and contractor-friendly 2D CAD studio UI/UX in `@subgrade/web` while structuring the frontend for **high-velocity parallel agentic development** (`M3`, `M4`, `M5`, `M6`): small single-purpose modules, typed form/overlay primitives enforced by `lint:ui`, slot-based `Sidebar` and `Inspector` registries, and an interactive `?view=design-system` verification workbench.

**Target Requirements:** `NFR-A11Y-01`, `NFR-PERF-02`, `NFR-COMP-01`, `FR-CAD-01`–`FR-CAD-06`, `FR-CODE-07`.

---

## 2. Ticket Dependency Graph

```mermaid
flowchart LR
    T1["MUX-01: Typed Primitives, Co-located CSS & lint:ui"] --> T2["MUX-02: Modular Canvas, Inspector & Sidebar Registries"]
    T1 --> T3["MUX-03: Component Workbench & check:ui Pipeline"]
    T2 --> T3
    T1 --> T4["MUX-04: Studio Chrome, Command Palette & Starter Templates"]
    T2 --> T4
    T2 --> T5["MUX-05: Selection Context Bar, Layers & Alignment Guides"]
    T2 --> T6["MUX-06: Inline Compliance Coaching & Resizable Sidebar"]
    T3 --> T6
    T4 --> T6
    T5 --> T6
```

---

## 3. Ticket Index

| Ticket | Title | Package(s) | Depends On | Requirements | Status |
| :--- | :--- | :--- | :--- | :--- | :--- |
| [MUX-01](./MUX-01-ui-primitives-and-lint-gate.md) | Complete Typed UI Primitive & Form Kit + Co-Located CSS + `lint:ui` Gate | `@subgrade/web` | `M1`, `M2` | `NFR-A11Y-01` | `DONE` |
| [MUX-02](./MUX-02-modular-decomposition-and-registries.md) | Modular Canvas, Inspector & Sidebar Slot Registries | `@subgrade/web` | `MUX-01` | `NFR-PERF-02`, `NFR-A11Y-01` | `DONE` |
| [MUX-03](./MUX-03-agentic-workbench-and-check-ui.md) | Agentic Component Workbench (`?view=design-system`), Skill Sync & `check:ui` | `@subgrade/web`, `.agents/` | `MUX-01`, `MUX-02` | `NFR-A11Y-01`, `NFR-COMP-01` | `DONE` |
| [MUX-04](./MUX-04-command-palette-chrome-and-templates.md) | Studio Topbar, Command Palette (`Cmd/Ctrl+K`) & Starter Templates | `@subgrade/web` | `MUX-01`, `MUX-02` | `FR-CAD-02`, `NFR-A11Y-01` | `DONE` |
| [MUX-05](./MUX-05-canvas-context-bar-layers-and-guides.md) | Canvas Ergonomics: Selection Context Bar, Layers Popover & Alignment Guides | `@subgrade/web` | `MUX-02` | `FR-CAD-01`, `FR-CAD-05`, `NFR-PERF-02` | `DONE` |
| [MUX-06](./MUX-06-inline-compliance-resizable-sidebar-and-e2e.md) | Inline Compliance Coaching, Quick-Picks, Resizable Sidebar & E2E Suite | `@subgrade/web`, `docs/` | `MUX-03`–`MUX-05` | `FR-CODE-07`, `NFR-A11Y-01`, `NFR-PERF-02` | `DONE` |

---

## 4. Parallelism & Non-Interference Notes

- **Core Packages Untouched:** `@subgrade/geometry`, `@subgrade/rule-engine`, and `@subgrade/takeoff` remain 100% pure TypeScript with zero changes required by `M-UX`.
- **Unblocking `M3` & `M4`:** `MUX-01` and `MUX-02` give `M3` (Takeoff diagrams & price book editor) and `M4` (Permit PDF readiness modal) ready-made `Dialog`, `Tabs`, `NumericField`, and `SIDEBAR_PANEL_REGISTRY` slots.

---

## 5. Milestone UX Exit Criteria Checklist

- [x] `pnpm --filter @subgrade/web check:ui` (`typecheck` + `lint:tokens` + `lint:ui` + `test`) passes with 0 raw color literals and 0 raw form controls outside `apps/web/src/ui/`.
- [x] `pnpm typecheck`, `pnpm test`, and `pnpm build` pass across all workspace packages.
- [x] Playwright E2E verifies `m1-cad-workflow.spec.ts`, `m1-perf.spec.ts` (`>= 60 fps`), `m2-compliance-ux.spec.ts`, `ux-design-system.spec.ts`, and `ux-workflows.spec.ts`.
- [x] `?view=design-system` showcases all primitives, form states, overlays, and sample inspector cards in both Light and Dark themes.
