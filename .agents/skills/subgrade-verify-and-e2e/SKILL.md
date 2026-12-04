---
name: subgrade-verify-and-e2e
description: >-
  Use before committing or closing a ticket to run tiered typecheck, Vitest, build, Playwright E2E,
  or 60 fps canvas benchmarks without burning context on noisy output.
---

# Subgrade Verification & E2E Ladder

Run the smallest check needed while iterating, and the full workspace gate only before finishing a ticket or PR.

## 1. Fast Inner Loop (During Edits)
- Single test file: `pnpm --filter @subgrade/<pkg> exec vitest run src/<file>.test.ts`
- Single package gate: `pnpm --filter @subgrade/<pkg> typecheck && pnpm --filter @subgrade/<pkg> test`

## 2. Ticket / PR Completion Gate
```bash
pnpm typecheck && pnpm test && pnpm build
```

## 3. UI / Persistence E2E & Performance (`M1-09`+)
- Run Playwright only when canvas, inspector, persistence, or PDF UI changed:
  ```bash
  pnpm --filter @subgrade/web test:e2e
  ```

## 4. Lifecycle Doc Sync
- If exported types, `schemaVersion`, rule IDs, or requirements changed, update `docs/ARCHITECTURE.md` and `docs/REQUIREMENTS.md` in the same PR.
