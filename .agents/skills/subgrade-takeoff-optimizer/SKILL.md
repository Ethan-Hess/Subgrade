---
name: subgrade-takeoff-optimizer
description: >-
  Use when working on @subgrade/takeoff (M3): 6-phase BOM extraction, 1D lumber FFD packing, 2D
  drywall guillotine nesting, MEP routing, or utah-price-book.json costing.
---

# Subgrade Takeoff & Cut Optimization

## Core Invariants (`packages/takeoff`)
- **Phase Awareness:** Filter materials using `CONSTRUCTION_PHASES` so rooms/walls already past a target phase are excluded deterministically.
- **1D Lumber (`pack1DLumber`):** Account for `DEFAULT_SAW_KERF_IN` (`0.125"`) between cuts on the same board, support `STANDARD_STOCK_LENGTHS_IN` (`96"`, `120"`, `144"`), and reject demands exceeding stock length.
- **2D Drywall (`pack2DDrywallSheets`):** Segregate `moistureResistant` (and tile backer) demands from standard gypsum so sheets never mix board types.
- **Price Book:** Keep SKUs and units aligned with `packages/takeoff/data/utah-price-book.json` (`UTAH_PRICE_BOOK`).

## Verification Pattern
- Write randomized property tests for packing invariants (no overlapping cuts, exact kerf accounting, bounds respected) and deterministic golden BOM snapshot tests across all 6 phases.

## Targeted Check
`pnpm --filter @subgrade/takeoff typecheck && pnpm --filter @subgrade/takeoff test`
