---
name: subgrade-design-system
description: Use when creating or modifying React UI components, CSS, or Konva canvas styling in @subgrade/web. Enforces semantic tokens, Light/Dark mode compatibility, typed UI primitives, and modular registries.
---

# Subgrade Design System (`@subgrade/web`)

## Core Rules
1. **No raw color literals** (`#hex`, `rgb(...)`, `rgba(...)`) in `apps/web/src/components/`, `apps/web/src/ui/`, `apps/web/src/styles/`, or `App.css`.
   - DOM/CSS: use `--sg-*` tokens from `apps/web/src/design-system/tokens.css`.
   - Konva canvas (`components/canvas/`): use `getCanvasTheme(theme)` from `apps/web/src/design-system/tokens.ts`.
2. **No raw `<input>`, `<select>`, `<textarea>`, or `<button>` in `components/` or `App.tsx`:** use typed primitives from `apps/web/src/ui/`:
   - Actions: `Button`, `IconButton`, `ListRowButton`, `ChipButton`, `SegmentedControl`
   - Forms (`ui/fields.tsx`): `TextField`, `NumericField`, `ArchitecturalLengthField`, `SelectField`, `CheckboxField`, `FieldGroup`, `TextInput`
   - Overlays (`ui/overlays.tsx`): `Dialog`, `Popover`, `ToastProvider`, `useToast`
   - Layout & Nav: `Tabs`, `PanelSection`, `Stack`, `Inline`, `Divider`, `FloatingBar`, `Badge`, `Kbd`, `EmptyState`
   - Icons: `apps/web/src/ui/icons.tsx`
3. **Extend via Registries (Avoid Monolith Edits):**
   - Entity Inspectors: add module under `components/inspector/` and register in `INSPECTOR_REGISTRY` (`components/inspector/inspectorRegistry.ts`).
   - Sidebar Tabs (`M3`/`M4` panels): register in `SIDEBAR_PANEL_REGISTRY` (`components/sidebar/panelRegistry.tsx`).
   - Canvas Layers: add/edit individual layers in `components/canvas/layers/`.
   - Styles: place feature styles in `apps/web/src/styles/` imported by `App.css`.
4. **Light/Dark & CAD Typography:** Test both `[data-theme="light"]` and `[data-theme="dark"]`; use `tabular-nums` for coordinates, dimensions, counts, and zoom readouts.
5. **Preserve E2E & A11Y Contracts:** Keep `data-tool`, `data-sg-component`, `aria-label`, `aria-pressed`, `role="tab"`, `role="tabpanel"`, `#room-use`, `#room-ceiling`, `.autosave-pill`, and `.readout` intact.

## Verification
- Run `pnpm --filter @subgrade/web check:ui` (typecheck + `lint:tokens` + `lint:ui` + Vitest).
- Run `pnpm --filter @subgrade/web test:e2e -- e2e/ux-design-system.spec.ts` or inspect `?view=design-system`.
