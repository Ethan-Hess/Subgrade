# Subgrade Agent Guidelines

Subgrade is an open-core TypeScript monorepo (`pnpm` workspaces) for 2D basement CAD, Utah building-code compliance, and phased construction takeoff.

## Non-Negotiable Invariants
1. **Exact Integer Units:** Store all spatial coordinates in integer `EighthInches` (`1 = 1/8"`, `96 = 1'-0"`). Never store floating-point inches in `BasementProject` geometry.
2. **Pure Core Packages:** `packages/geometry`, `packages/rule-engine`, and `packages/takeoff` must remain 100% pure TypeScript with zero DOM, React, Konva, or network dependencies.
3. **Existing vs. Proposed Separation:** Keep `existingConditions` separate from `proposedLayers` in scene graph types and render layers.
4. **Schema Validation:** Validate external/persisted `.subgrade.json` payloads via `zod` schemas and versioned migrations in `@subgrade/geometry`.
5. **Design System & Tokens:** In `@subgrade/web`, use `apps/web/src/ui/` primitives and semantic `--sg-*` / `getCanvasTheme(theme)` tokens; never introduce raw hex/rgb color literals outside `apps/web/src/design-system/tokens.*`. See `.agents/skills/subgrade-design-system/SKILL.md`.

## Token-Efficient Navigation
- **Do not read all `docs/*.md` files by default.** Start by reading only the active milestone index (`docs/milestones/M1/README.md`) and the single ticket being executed (`M1-XX-*.md`).
- Use targeted searches (`rg -n`) and line-ranged reads instead of reading large files end-to-end.
- Check `.agents/skills/` and load a skill only when working in its domain.

## Targeted Verification Commands
- **Inner loop (single package):**
  - `pnpm --filter @subgrade/geometry typecheck && pnpm --filter @subgrade/geometry test`
  - `pnpm --filter @subgrade/rule-engine typecheck && pnpm --filter @subgrade/rule-engine test`
  - `pnpm --filter @subgrade/takeoff typecheck && pnpm --filter @subgrade/takeoff test`
  - `pnpm --filter @subgrade/web typecheck && pnpm --filter @subgrade/web test`
- **Before finishing a ticket or PR:** `pnpm typecheck && pnpm test && pnpm build`
