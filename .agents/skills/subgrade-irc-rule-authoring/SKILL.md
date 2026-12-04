---
name: subgrade-irc-rule-authoring
description: >-
  Use when adding, modifying, or debugging building-code rules, spatial AST checks, or jurisdiction
  packs in @subgrade/rule-engine (M2, M6).
---

# Subgrade Building-Code Rule Authoring

## Rule Contract (`packages/rule-engine`)
- Keep all rule evaluators 100% pure and deterministic over `SceneGraphAST` (`buildSceneGraphAST(project)`).
- Reuse `UTAH_IRC_2021_THRESHOLDS` in `packages/rule-engine/src/utah/rules.ts` instead of duplicating magic inch/area constants.
- Every `RuleFinding` must populate:
  - `ruleId`, `codeReference`, optional `sourceUrl`
  - `severity`: `"error"` | `"warning"` | `"info"`
  - `message`: clear architectural dimensions (e.g., `7'-0" (84")`)
  - `entityIds`: non-empty array of offending `Room`, `FramedWall`, `WindowBuck`, `ElectricalPanel`, or `BathFixture` IDs so the canvas can highlight them.

## Mandatory Test Pattern
- Every rule must have **both passing and failing** Vitest fixture tests in `packages/rule-engine/src/`.
- Keep total `evaluateRules()` latency `< 200 ms` on a 2,500 sq ft (~80 walls, ~15 rooms) project by precomputing spatial maps inside `buildSceneGraphAST`.

## Targeted Check
`pnpm --filter @subgrade/rule-engine typecheck && pnpm --filter @subgrade/rule-engine test`
