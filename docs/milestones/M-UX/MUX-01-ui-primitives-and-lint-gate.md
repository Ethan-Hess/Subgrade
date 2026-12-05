# MUX-01: Complete Typed UI Primitive & Form Kit + Co-Located CSS + `lint:ui` Gate

| Field | Value |
| :--- | :--- |
| **Ticket ID** | `MUX-01` |
| **Milestone** | Milestone UX — Craft-Grade Studio UI/UX & Agentic Frontend Architecture |
| **Status** | `DONE` |
| **Depends On** | `M1`, `M2` |
| **Packages** | `@subgrade/web` |
| **Requirements** | `NFR-A11Y-01` |

---

## 1. Goal

Complete the typed UI primitive kit in `apps/web/src/ui/` (form fields, accessible `Dialog`/`Popover`/`Tooltip`/`Toast`, `Tabs`, `SegmentedControl`, `EmptyState`), split monolithic `App.css` into domain-scoped stylesheets, and add `lint:ui` so both color tokens and UI primitives are machine-enforced.

---

## 2. Technical Specification

- **Form Field Primitives (`apps/web/src/ui/fields.tsx`):**
  - `FieldGroup`: label (`htmlFor`), optional hint, optional inline error (`role="alert"` / `aria-invalid`).
  - `TextField`, `NumericField` (preserves intermediate empty draft before Enter/blur commit), `ArchitecturalLengthField` (parses ft-in via `parseArchitecturalLength`, inline error feedback), `SelectField`, `CheckboxField`.
- **Overlay & Feedback Primitives (`apps/web/src/ui/overlays.tsx`):**
  - `Dialog`: accessible modal with `role="dialog"`, `aria-modal="true"`, Escape close, backdrop close, initial focus management.
  - `Popover`: anchored floating surface with Escape and outside-click dismissal.
  - `ToastViewport` + `useToast`: non-blocking status notifications (`info`, `pass`, `warning`, `error`).
- **Navigation & Empty Primitives (`apps/web/src/ui/navigation.tsx`):**
  - `Tabs`: full `role="tablist"` / `role="tab"` / `role="tabpanel"` keyboard navigation (`ArrowLeft`/`ArrowRight`).
  - `SegmentedControl`, `EmptyState`.
- **Modular CSS (`apps/web/src/styles/`):**
  - Extract `App.css` sections into `shell.css`, `toolbar.css`, `sidebar.css`, `inspector.css`, and `canvas-hud.css`.
- **Static Conformance Gate (`apps/web/scripts/check-ui.mjs`):**
  - Verify zero raw `<input`, `<select`, `<textarea`, or non-primitive `<button` tags inside `apps/web/src/components/` (except explicitly annotated `sr-only` file input).

---

## 3. Files to Create / Modify

- `[NEW]` `apps/web/src/ui/fields.tsx`
- `[NEW]` `apps/web/src/ui/overlays.tsx`
- `[NEW]` `apps/web/src/ui/navigation.tsx`
- `[MODIFY]` `apps/web/src/ui/index.ts`, `apps/web/src/ui/primitives.css`
- `[NEW]` `apps/web/src/styles/{shell,toolbar,sidebar,inspector,canvas-hud}.css`
- `[MODIFY]` `apps/web/src/App.css`, `apps/web/src/main.tsx`
- `[NEW]` `apps/web/scripts/check-ui.mjs`
- `[MODIFY]` `apps/web/package.json` (add `"lint:ui"`)

---

## 4. Acceptance Criteria

1. All new UI primitives render cleanly in Light and Dark mode using `--sg-*` tokens only.
2. `pnpm --filter @subgrade/web lint:tokens` and `pnpm --filter @subgrade/web lint:ui` pass with 0 violations once components migrate in `MUX-02`.
3. Vitest tests cover `NumericField`, `ArchitecturalLengthField`, `Tabs`, and `Dialog` accessibility markup.

---

## 5. Verification

```bash
pnpm --filter @subgrade/web typecheck
pnpm --filter @subgrade/web lint:tokens
pnpm --filter @subgrade/web test
```

---

## 6. Session Handoff Notes

- **Completed:** `2026-12-05`
- **Files Touched:** `apps/web/src/ui/{fields,overlays,navigation,primitives,icons,index}.ts(x)`, `apps/web/src/ui/primitives.css`, `apps/web/src/design-system/tokens.css`, `apps/web/src/styles/{shell,toolbar,sidebar,inspector,canvas-hud}.css`, `apps/web/src/App.css`, `apps/web/scripts/{check-tokens,check-ui}.mjs`, `apps/web/src/ui/primitives.test.tsx`.
- **Verification:** `lint:tokens` (50 files, 0 raw colors), `lint:ui` (30 files, 0 raw form/button elements), Vitest primitive ARIA tests passed.
