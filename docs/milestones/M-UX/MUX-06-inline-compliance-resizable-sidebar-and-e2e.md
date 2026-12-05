# MUX-06: Inline Compliance Coaching, Quick-Picks, Resizable Sidebar & E2E Suite

| Field | Value |
| :--- | :--- |
| **Ticket ID** | `MUX-06` |
| **Milestone** | Milestone UX — Craft-Grade Studio UI/UX & Agentic Frontend Architecture |
| **Status** | `DONE` |
| **Depends On** | `MUX-03`, `MUX-04`, `MUX-05` |
| **Packages** | `@subgrade/web`, `docs/` |
| **Requirements** | `FR-CODE-07`, `NFR-A11Y-01`, `NFR-PERF-02` |

---

## 1. Goal

Surface actionable code compliance feedback directly inside the Property Inspector, add architectural quick-pick presets, enable drag-resizable Sidebar width + responsive compact viewports, and verify the full UX + CAD + 60 fps pipeline with Playwright E2E tests.

---

## 2. Technical Specification

- **Inline Compliance Coaching (`apps/web/src/components/inspector/InlineComplianceBanner.tsx`):**
  - Filter `compliance.findings` by `selectedEntity.id` and display matching errors/warnings/info at the top of the Inspector panel with plain-English actionable remediation hints and external code reference links.
- **Architectural Quick-Picks:**
  - In `RoomInspector.tsx`: quick-pick chips for common Utah IRC ceiling heights (`80"` Bath, `84"` Habitable, `96"` 8'-0") and quick-add toggles.
  - In `OpeningInspector.tsx`: quick egress preset button when a bedroom lacks compliant egress dimensions.
- **Resizable & Responsive Workspace (`apps/web/src/components/sidebar/ResizableSidebar.tsx`):**
  - Keyboard- and pointer-accessible splitter (`role="separator"`, `aria-orientation="vertical"`, `280px`–`420px`, persisted in `localStorage`).
  - Auto-collapse left tool rail on compact viewports (`<= 1180px`) while keeping `data-tool` buttons accessible.
- **E2E Verification (`apps/web/e2e/ux-workflows.spec.ts` + updated `m1-cad-workflow.spec.ts`):**
  - Test Command Palette (`Cmd/Ctrl+K`), Rectangular Basement Wizard, Selection Context Bar actions, Layers Popover toggles, Inline Compliance Banner, and Sidebar resize, plus re-run `m1-cad-workflow.spec.ts`, `m1-perf.spec.ts`, `m2-compliance-ux.spec.ts`, and `ux-design-system.spec.ts`.

---

## 3. Files to Create / Modify

- `[NEW]` `apps/web/src/components/inspector/InlineComplianceBanner.tsx`
- `[MODIFY]` `apps/web/src/components/inspector/{RoomInspector,OpeningInspector}.tsx`, `PropertyInspector.tsx`, `Sidebar.tsx`
- `[NEW]` `apps/web/src/components/sidebar/ResizableSidebar.tsx`
- `[MODIFY]` `apps/web/src/App.tsx`, `apps/web/e2e/m1-cad-workflow.spec.ts`
- `[NEW]` `apps/web/e2e/ux-workflows.spec.ts`
- `[MODIFY]` `docs/milestones/M-UX/README.md`, `docs/ROADMAP.md` (mark `M-UX` done upon verification)

---

## 4. Acceptance Criteria

1. Inspecting any non-compliant entity surfaces its exact `RuleFinding`s + code link directly in the Inspector.
2. Sidebar resizes smoothly between `280px` and `420px` and persists across reload.
3. Full `pnpm typecheck && pnpm test && pnpm build` and `pnpm --filter @subgrade/web test:e2e` pass across all specs.

---

## 5. Verification

```bash
pnpm --filter @subgrade/web check:ui
pnpm typecheck && pnpm test && pnpm build
pnpm --filter @subgrade/web test:e2e
```

---

## 6. Session Handoff Notes

- **Completed:** `2026-12-05`
- **Files Touched:** `apps/web/src/components/inspector/InlineComplianceBanner.tsx`, `apps/web/src/components/inspector/{RoomInspector,OpeningInspector}.tsx`, `apps/web/src/components/sidebar/ResizableSidebar.tsx`, `apps/web/e2e/{m1-cad-workflow.spec.ts,ux-workflows.spec.ts}`, `docs/`.
- **Verification:** `check:ui`, `pnpm typecheck && pnpm test && pnpm build`, and all 5 Playwright E2E specs passed.
