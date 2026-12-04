---
name: subgrade-design-system
description: Use when creating or modifying React UI components, CSS, or Konva canvas styling in @subgrade/web. Enforces semantic tokens, Light/Dark mode compatibility, and typed UI primitives.
---

# Subgrade Design System (`@subgrade/web`)

## Core Rules
1. **No raw color literals** (`#hex`, `rgb(...)`, `rgba(...)`) in `apps/web/src/components/`, `apps/web/src/ui/`, or `App.css`.
   - In CSS/DOM: use `--sg-*` custom properties from `apps/web/src/design-system/tokens.css`.
   - In Konva canvas (`BasementCanvas.tsx`, `FixtureShape.tsx`, `OpeningShape.tsx`): use `getCanvasTheme(theme)` from `apps/web/src/design-system/tokens.ts`.
2. **Use typed primitives** from `apps/web/src/ui/` instead of ad-hoc `<button>` or wrapper styles:
   - `Button` (`variant`: `"primary" | "secondary" | "ghost" | "danger"`, `size`: `"sm" | "md"`)
   - `IconButton` (requires `aria-label`, supports `active` and `size`)
   - `Badge` (`tone`: `"neutral" | "pass" | "warning" | "error" | "info"`)
   - `PanelSection`, `Stack`, `Inline`, `Divider`, `FloatingBar`, `Select`, `Kbd`
   - Icons from `apps/web/src/ui/icons.tsx`
3. **Light & Dark Mode:** Every UI change must work in both `[data-theme="light"]` and `[data-theme="dark"]`. Never assume a light-only or dark-only background.
4. **CAD Typography:** Always use `font-variant-numeric: tabular-nums` for coordinates, zoom levels, counts, and dimension readouts.
5. **Preserve E2E & Accessibility Contracts:** Keep `data-tool`, `aria-label`, `aria-pressed`, `role="tab"`, `role="tabpanel"`, and `.autosave-pill` / `.readout` hooks intact.

## Verification
- Run `pnpm --filter @subgrade/web lint:tokens` to verify zero raw color literals outside `design-system/tokens.*`.
- Inspect `?view=design-system` in both Light and Dark modes when adding new primitives.
