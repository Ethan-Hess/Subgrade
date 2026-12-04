# Subgrade Rule-Pack SDK

> **Package:** `@subgrade/rule-engine` (`packages/rule-engine`)
> **Related Docs:** [ARCHITECTURE.md](./ARCHITECTURE.md) · [REQUIREMENTS.md](./REQUIREMENTS.md) · [ROADMAP.md](./ROADMAP.md)

The Subgrade Rule-Pack SDK lets contributors author, test, and register jurisdiction-specific residential building code rules (state IRC/NEC adoptions and municipal amendments) in pure TypeScript without touching `@subgrade/geometry` or `@subgrade/web`.

---

## 1. Non-Negotiable SDK Invariants

1. **100% Pure & Deterministic:** Rules run in `@subgrade/rule-engine` with zero DOM, React, Konva, or network dependencies. Identical `BasementProject` inputs must produce identical `RuleFinding[]` outputs.
2. **Exact Integer `EighthInches`:** All spatial coordinates and `ClearanceZone` dimensions use integer `EighthInches` (`1 = 1/8"`, `96 = 1'-0"`). Use `inchesToEighths`, `eighthsToInches`, and `distanceEighths` from `@subgrade/geometry`.
3. **No Magic Constants:** Centralize code thresholds in a jurisdiction constants object (e.g., `UTAH_IRC_2021_THRESHOLDS` in `packages/rule-engine/src/utah/rules.ts`).
4. **Actionable Findings:** Every `RuleFinding` must include a non-empty `entityIds` array and clear architectural dimensions in `message` (e.g., `7'-0" (84")`) so `@subgrade/web` can highlight offending entities and render clearance overlays.

---

## 2. Core Contracts (`RuleDefinition`, `RulePack`, `RuleFinding`)

### 2.1 `RuleDefinition`

A rule is a stateless descriptor implementing `evaluate(ast: SceneGraphAST): RuleFinding[]`:

```ts
export type RuleSeverity = "error" | "warning" | "info";

export interface RuleDefinition {
  id: string;            // Stable kebab-case ID, e.g. "utah-irc-r305-1-ceiling-height"
  jurisdiction: string;  // ISO-style jurisdiction code, e.g. "US-UT" or "US-UT-SouthJordan"
  title: string;         // Human-readable rule name
  codeReference: string; // Official citation, e.g. "2021 Utah IRC R305.1"
  sourceUrl?: string;    // Optional link to ICC / NFPA / municipal code text
  evaluate(ast: SceneGraphAST): RuleFinding[];
}
```

### 2.2 `RuleFinding` & `ClearanceZone`

When a rule detects a violation or advisory condition, it returns a `RuleFinding`:

```ts
export interface ClearanceZone {
  x: EighthInches;
  y: EighthInches;
  width: EighthInches;
  height: EighthInches;
  rotationDeg?: 0 | 90 | 180 | 270;
  label?: string;
}

export interface RuleFinding {
  ruleId: string;
  codeReference: string;
  sourceUrl?: string;
  severity: RuleSeverity;
  message: string;
  entityIds: string[];
  clearanceZone?: ClearanceZone;
}
```

* **`entityIds`**: IDs of offending `Room`, `FramedWall`, `FoundationWall`, `WindowBuck`, `WallOpening`, `StructuralBeam`, `HvacSoffit`, `ElectricalPanel`, or `BathFixture` entities. Clicking a finding in `@subgrade/web` highlights and pans/zooms to these entities.
* **`clearanceZone`**: Optional `EighthInches` bounding rectangle rendered by `@subgrade/web` Layer 4 as a semi-transparent compliance overlay (e.g., `30"x36"` NEC `110.26` electrical panel working space, `21"` IPC `405.3.1` front fixture clearance, `15"` toilet side centerline, or `30"x30"` shower headroom).

### 2.3 `RulePack` & `ComplianceSummary`

```ts
export interface RulePack {
  jurisdiction: string;
  title: string;
  baseJurisdiction?: string;
  rules: readonly RuleDefinition[];
}

export interface ComplianceSummary {
  jurisdiction: string;
  evaluatedAtIso: string;
  durationMs: number;
  errorCount: number;
  warningCount: number;
  infoCount: number;
  passed: boolean; // true when errorCount === 0
  findings: RuleFinding[];
}
```

---

## 3. `SceneGraphAST` Spatial Indexes & Geometry Helpers

`buildSceneGraphAST(project: BasementProject)` computes all spatial maps in a single pass so individual rules avoid repeated `O(N^2)` scans and total `evaluateRules()` latency stays `< 200 ms` on a 2,500 sq ft layout.

```ts
export interface SceneGraphAST {
  readonly project: Readonly<BasementProject>;
  readonly roomsById: ReadonlyMap<string, Room>;
  readonly roomPolygons: ReadonlyMap<string, Point2D[]>;
  readonly wallsById: ReadonlyMap<string, FramedWall>;
  readonly wallLengthsIn: ReadonlyMap<string, number>;
  readonly openingsByWallId: ReadonlyMap<string, WallOpening[]>;
  readonly openingsByRoomId: ReadonlyMap<string, WallOpening[]>;
  readonly windowBucksByWallId: ReadonlyMap<string, WindowBuck[]>;
  readonly windowBucksByRoomId: ReadonlyMap<string, WindowBuck[]>;
  readonly fixturesByRoomId: ReadonlyMap<string, BathFixture[]>;
  readonly panelClearanceBox: ClearanceZone | null;
}
```

### Pure 2D Geometry Helpers (`@subgrade/rule-engine`)

Rules should reuse the exported 2D clearance and intersection helpers in `engine.ts`:

* `boxesIntersect(a, b)` — Axis-aligned bounding-box intersection in `EighthInches`.
* `segmentIntersectsBox(p1, p2, box)` — Checks whether a wall or beam span intersects a `ClearanceZone`.
* `getFixtureFrontClearanceBox(fixture, depthIn)` — Computes the front clearance envelope (e.g., `21"` for toilets/vanities) oriented by `fixture.rotationDeg`.
* `getFixtureSideClearanceBoxes(fixture, sideIn)` — Computes side clearance zones (e.g., `15"` toilet centerline) oriented by `fixture.rotationDeg`.
* `getBeamBox(beam)` / `getSoffitBox(soffit)` — Converts `[Point2D, Point2D]` spans with `widthIn` into `ClearanceZone` bounding boxes for headroom/projection checks.

---

## 4. `RulePackRegistry` Registration & Municipal Fallback

`RulePackRegistry` resolves the active `RulePack` for `project.metadata.jurisdiction` without modifying core engine or canvas code. `defaultRulePackRegistry` ships pre-registered with `UTAH_2021_RULE_PACK` (`jurisdiction: "US-UT"`).

### Resolution & Inheritance Order

1. **Exact Match:** Look up `jurisdiction` directly (e.g., `"US-UT-SouthJordan"`).
2. **`baseJurisdiction` Inheritance:** If the matched pack declares `baseJurisdiction` (e.g., `"US-UT"`), rules from the base pack are merged with the child pack. Any rule in the child pack with the same `id` overrides the base rule; new `id`s are appended.
3. **Municipal Suffix Fallback:** If no exact pack is registered for `"US-UT-SouthJordan"`, `RulePackRegistry` strips trailing `"-<Segment>"` suffixes (`"US-UT-SouthJordan"` → `"US-UT"`) until a registered pack is found.

```ts
import {
  RulePackRegistry,
  UTAH_2021_RULE_PACK,
  evaluateProject,
  type RulePack,
} from "@subgrade/rule-engine";

// 1. Default evaluation (US-UT-SouthJordan automatically falls back to US-UT)
const summary = evaluateProject(project);

// 2. Registering a municipal override pack
const southJordanPack: RulePack = {
  jurisdiction: "US-UT-SouthJordan",
  title: "South Jordan City 2021 Utah IRC Amendments",
  baseJurisdiction: "US-UT",
  rules: [
    // Overrides a base rule if id matches, or adds a new municipal rule
  ],
};

const registry = new RulePackRegistry([UTAH_2021_RULE_PACK, southJordanPack]);
const customSummary = registry.evaluateProject(project);
```

---

## 5. `UTAH_IRC_2021_THRESHOLDS` Reference

All 2021 Utah IRC, NEC, IMC, and IPC numeric thresholds live in `UTAH_IRC_2021_THRESHOLDS` (`packages/rule-engine/src/utah/rules.ts`):

| Constant | Value | Code Reference | Meaning |
| :--- | :--- | :--- | :--- |
| `habitableMinCeilingIn` | `84.0` (`7'-0"`) | `IRC R305.1` | Minimum finished ceiling height for habitable rooms, bedrooms, and hallways |
| `bathroomLaundryMinCeilingIn` | `80.0` (`6'-8"`) | `IRC R305.1` | Minimum finished ceiling height for bathrooms and laundry rooms (and `30"x30"` shower headroom) |
| `projectionMinClearanceIn` | `76.0` (`6'-4"`) | `IRC R305.1` | Minimum clearance beneath structural beams and HVAC soffits |
| `egressMinAreaSqIn` | `820.8` (`5.7 sq ft`) | `IRC R310` | Minimum net clear opening area for bedroom egress windows |
| `egressMinHeightIn` | `24.0` | `IRC R310` | Minimum egress window clear opening height |
| `egressMinWidthIn` | `20.0` | `IRC R310` | Minimum egress window clear opening width |
| `egressMaxSillIn` | `44.0` | `IRC R310` | Maximum sill height above finished floor |
| `windowWellMinProjectionIn` | `36.0` | `IRC R310` | Minimum horizontal projection of window well |
| `windowWellLadderThresholdDepthIn` | `44.0` | `IRC R310` | Window well depth above which a permanent ladder or steps are required |
| `fireblockMaxRunFt` | `10.0` | `IRC R302.11` | Maximum continuous concealed wall run before fireblocking is required |
| `receptacleMaxSpacingFt` | `12.0` | `NEC 210.52` | Maximum wall spacing between receptacles (no point `> 6 ft` along wall) |
| `receptacleMinWallSegmentFt` | `2.0` | `NEC 210.52` | Minimum wall segment length requiring a receptacle |
| `bathMinExhaustCfm` | `50` | `M1505.4 / R303.3` | Minimum exterior-vented exhaust fan CFM when bathroom lacks an operable window |

---

## 6. Authoring a New Rule & Mandatory Pass/Fail Vitest Fixtures

Every rule added to `@subgrade/rule-engine` **must** include both a **passing** and a **failing** Vitest fixture in `packages/rule-engine/src/`.

### 6.1 Rule Template

```ts
import { inchesToEighths } from "@subgrade/geometry";
import type { RuleDefinition, RuleFinding } from "../types.js";
import { UTAH_IRC_2021_THRESHOLDS } from "./rules.js";

export const exampleMunicipalRule: RuleDefinition = {
  id: "utah-sj-example-rule",
  jurisdiction: "US-UT-SouthJordan",
  title: "Example Municipal Check",
  codeReference: "South Jordan Municipal Code 15.04",
  evaluate(ast) {
    const findings: RuleFinding[] = [];

    for (const room of ast.roomsById.values()) {
      if (
        room.targetUse === "bedroom" &&
        room.finishedCeilingHeightIn < UTAH_IRC_2021_THRESHOLDS.habitableMinCeilingIn
      ) {
        findings.push({
          ruleId: this.id,
          codeReference: this.codeReference,
          severity: "error",
          message: `Bedroom ${room.name} ceiling height is ${room.finishedCeilingHeightIn}". Minimum is 7'-0" (84").`,
          entityIds: [room.id],
        });
      }
    }

    return findings;
  },
};
```

### 6.2 Mandatory Pass/Fail Vitest Fixture Pattern

```ts
import { describe, expect, it } from "vitest";
import { inchesToEighths, type BasementProject } from "@subgrade/geometry";
import { evaluateRules } from "./engine.js";
import { exampleMunicipalRule } from "./utah/example.js";

function createBaseFixture(): BasementProject {
  return {
    id: "proj_fixture",
    metadata: {
      name: "Fixture Basement",
      address: "100 Main St, South Jordan, UT",
      jurisdiction: "US-UT-SouthJordan",
      defaultCeilingHeightIn: 96,
    },
    existingConditions: {
      foundationWalls: [],
      structuralPosts: [],
      structuralBeams: [],
      hvacSoffits: [],
      utilities: { plumbingStubOuts: [] },
      windowBucks: [],
    },
    proposedLayers: {
      framedWalls: [
        {
          id: "w1",
          startPoint: { x: 0, y: 0 },
          endPoint: { x: inchesToEighths(120), y: 0 },
          studSize: "2x4",
          studSpacingIn: 16,
          isFurringWall: false,
          gapToFoundationIn: 0,
          phase: "Framed",
        },
      ],
      openings: [],
      rooms: [
        {
          id: "room_1",
          name: "Bedroom 1",
          boundaryWallIds: ["w1"],
          targetUse: "bedroom",
          finishedCeilingHeightIn: 84,
          moistureProtectionRequired: false,
          phase: "Framed",
        },
      ],
      bathFixtures: [],
    },
  };
}

describe("exampleMunicipalRule", () => {
  it("passes when bedroom ceiling meets 84\" minimum", () => {
    const summary = evaluateRules(createBaseFixture(), [exampleMunicipalRule]);
    expect(summary.passed).toBe(true);
    expect(summary.findings).toHaveLength(0);
  });

  it("fails with error and room entityId when ceiling is below 84\"", () => {
    const project = createBaseFixture();
    project.proposedLayers.rooms[0]!.finishedCeilingHeightIn = 80;

    const summary = evaluateRules(project, [exampleMunicipalRule]);
    expect(summary.passed).toBe(false);
    expect(summary.errorCount).toBe(1);
    expect(summary.findings[0]).toMatchObject({
      ruleId: "utah-sj-example-rule",
      severity: "error",
      entityIds: ["room_1"],
    });
  });
});
```

### 6.3 Verification Command

Run typechecking and the rule-engine Vitest suite before committing:

```bash
pnpm --filter @subgrade/rule-engine typecheck && pnpm --filter @subgrade/rule-engine test
```
