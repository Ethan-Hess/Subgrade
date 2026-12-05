# MUX-03: Agentic Component Workbench (`?view=design-system`), Skill Sync & `check:ui`

| Field | Value |
| :--- | :--- |
| **Ticket ID** | `MUX-03` |
| **Milestone** | Milestone UX — Craft-Grade Studio UI/UX & Agentic Frontend Architecture |
| **Status** | `DONE` |
| **Depends On** | `MUX-01`, `MUX-02` |
| **Packages** | `@subgrade/web`, `.agents/` |
| **Requirements** | `NFR-A11Y-01`, `NFR-COMP-01` |

---

## 1. Goal

Upgrade `?view=design-system` into an interactive Component Workbench covering all primitives and states in Light & Dark modes, add a `check:ui` pipeline with Playwright visual/a11y smoke coverage, and update `.agents/skills/subgrade-design-system/SKILL.md` with a concise slot & primitive catalog for parallel agents.

---

## 2. Technical Specification

- **Interactive Workbench (`apps/web/src/design-system/DesignSystemGallery.tsx`):**
  - Showcase Form Fields (default, validation error, disabled), `Tabs`, `SegmentedControl`, `Dialog` trigger, `Popover` trigger, `Toast` triggers, `EmptyState`, and a live `RoomInspector` card preview.
- **Test & Agent Contracts:**
  - Document `data-tool`, `data-sg-component`, `role="tab"`, `role="tabpanel"`, `role="dialog"`, `role="status"`, and `.readout` / `.autosave-pill` hooks.
- **Automated Gate (`check:ui`):**
  - Add `"check:ui": "pnpm typecheck && pnpm lint:tokens && pnpm lint:ui && pnpm test"` in `apps/web/package.json`.
  - Add `apps/web/e2e/ux-design-system.spec.ts` verifying Light & Dark mode rendering, keyboard `Tab`/`Escape` on Dialog, `ArrowRight` on Tabs, zero console/page errors, and zero horizontal overflow.
- **Skill Update (`.agents/skills/subgrade-design-system/SKILL.md`):**
  - Concise primitive table + registry/slot locations (`inspectorRegistry`, `panelRegistry`, `styles/`) in under 80 lines.

---

## 3. Files to Create / Modify

- `[MODIFY]` `apps/web/src/design-system/DesignSystemGallery.tsx`
- `[NEW]` `apps/web/src/ui/primitives.test.ts`
- `[NEW]` `apps/web/e2e/ux-design-system.spec.ts`
- `[MODIFY]` `apps/web/package.json`
- `[MODIFY]` `.agents/skills/subgrade-design-system/SKILL.md`

---

## 4. Acceptance Criteria

1. `pnpm --filter @subgrade/web check:ui` passes cleanly.
2. `ux-design-system.spec.ts` passes in both Light and Dark modes with zero console errors.
3. `.agents/skills/subgrade-design-system/SKILL.md` accurately lists all primitives, registries, and verification commands.

---

## 5. Verification

```bash
pnpm --filter @subgrade/web check:ui
pnpm --filter @subgrade/web test:e2e -- e2e/ux-design-system.spec.ts
```

---

## 6. Session Handoff Notes

- **Completed:** `2026-12-05`
- **Files Touched:** `apps/web/src/design-system/DesignSystemGallery.tsx`, `apps/web/e2e/ux-design-system.spec.ts`, `apps/web/package.json` (`check:ui`), `.agents/skills/subgrade-design-system/SKILL.md`.
- **Verification:** `ux-design-system.spec.ts` passed in Light & Dark modes with zero console errors or horizontal overflow.
