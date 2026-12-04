import { describe, expect, it } from "vitest";
import { inchesToEighths, type BasementProject, type BathFixture } from "@subgrade/geometry";
import {
  RulePackRegistry,
  UTAH_2021_RULE_PACK,
  boxesIntersect,
  buildSceneGraphAST,
  defaultRulePackRegistry,
  evaluateProject,
  getBeamBox,
  getFixtureFrontClearanceBox,
  getFixtureSideClearanceBoxes,
  getSoffitBox,
  polylineIntersectsBoxWithThickness,
  segmentIntersectsBox,
  segmentIntersectsBoxWithThickness,
  type RuleDefinition,
} from "./index.js";

function createTestProject(): BasementProject {
  return {
    id: "proj_ast_test",
    metadata: {
      name: "AST Test",
      address: "123 Test St",
      jurisdiction: "US-UT-SouthJordan",
      defaultCeilingHeightIn: 96,
    },
    existingConditions: {
      foundationWalls: [
        {
          id: "fw1",
          path: [
            { x: 0, y: 0 },
            { x: inchesToEighths(240), y: 0 },
            { x: inchesToEighths(240), y: inchesToEighths(180) },
            { x: 0, y: inchesToEighths(180) },
          ],
          thicknessIn: 8,
          material: "cast_concrete",
          slabToJoistHeightIn: 96,
        },
      ],
      structuralPosts: [],
      structuralBeams: [
        {
          id: "b1",
          path: [
            { x: 0, y: inchesToEighths(90) },
            { x: inchesToEighths(240), y: inchesToEighths(90) },
          ],
          dropDepthIn: 10,
          widthIn: 8,
        },
      ],
      hvacSoffits: [
        {
          id: "s1",
          path: [
            { x: inchesToEighths(120), y: 0 },
            { x: inchesToEighths(120), y: inchesToEighths(180) },
          ],
          dropDepthIn: 12,
          widthIn: 24,
        },
      ],
      utilities: {
        mainElectricalPanel: {
          id: "ep1",
          position: { x: inchesToEighths(16), y: inchesToEighths(8) },
          widthIn: 14.5,
          requiredClearanceDepthIn: 36,
        },
        plumbingStubOuts: [],
      },
      windowBucks: [
        {
          id: "wb1",
          wallId: "fw1",
          offsetAlongWallIn: 48,
          widthIn: 36,
          heightIn: 36,
          sillHeightAboveSlabIn: 40,
          isEgress: true,
        },
      ],
    },
    proposedLayers: {
      framedWalls: [
        {
          id: "pw1",
          startPoint: { x: inchesToEighths(8), y: inchesToEighths(8.5) },
          endPoint: { x: inchesToEighths(120), y: inchesToEighths(8.5) },
          studSize: "2x4",
          studSpacingIn: 16,
          isFurringWall: true,
          gapToFoundationIn: 0.5,
          phase: "Framed",
        },
      ],
      openings: [
        {
          id: "op1",
          wallId: "pw1",
          kind: "interior_door",
          offsetAlongWallEighths: inchesToEighths(12),
          widthIn: 32,
          heightIn: 80,
        },
      ],
      rooms: [
        {
          id: "r1",
          name: "Bedroom 1",
          boundaryWallIds: ["pw1"],
          targetUse: "bedroom",
          finishedCeilingHeightIn: 86,
          moistureProtectionRequired: false,
          phase: "Framed",
          polygon: [
            { x: inchesToEighths(8), y: inchesToEighths(8.5) },
            { x: inchesToEighths(120), y: inchesToEighths(8.5) },
            { x: inchesToEighths(120), y: inchesToEighths(120) },
            { x: inchesToEighths(8), y: inchesToEighths(120) },
          ],
        },
      ],
      bathFixtures: [
        {
          id: "fix1",
          roomId: "r1",
          type: "toilet",
          position: { x: inchesToEighths(20), y: inchesToEighths(20) },
          widthIn: 30,
          depthIn: 28,
          rotationDeg: 0,
        },
      ],
    },
  };
}

describe("buildSceneGraphAST", () => {
  it("populates all spatial maps and panelClearanceBox in integer EighthInches", () => {
    const project = createTestProject();
    const ast = buildSceneGraphAST(project);

    expect(ast.roomsById.get("r1")?.name).toBe("Bedroom 1");
    expect(ast.roomPolygons.get("r1")?.length).toBe(4);
    expect(ast.wallsById.get("pw1")?.id).toBe("pw1");
    expect(ast.wallLengthsIn.get("pw1")).toBe(112);
    expect(ast.openingsByWallId.get("pw1")?.map((o) => o.id)).toEqual(["op1"]);
    expect(ast.openingsByRoomId.get("r1")?.map((o) => o.id)).toEqual(["op1"]);
    expect(ast.windowBucksByWallId.get("fw1")?.map((b) => b.id)).toEqual(["wb1"]);
    expect(ast.windowBucksByRoomId.get("r1")?.map((b) => b.id)).toEqual(["wb1"]);
    expect(ast.fixturesByRoomId.get("r1")?.map((f) => f.id)).toEqual(["fix1"]);

    expect(ast.panelClearanceBox).toEqual({
      x: inchesToEighths(16) - Math.round(inchesToEighths(30 - 14.5) / 2),
      y: inchesToEighths(8),
      width: inchesToEighths(30),
      height: inchesToEighths(36),
      label: "Electrical Panel Working Space",
    });
  });

  it("clamps panelClearanceBox depth to at least 36 inches", () => {
    const project = createTestProject();
    project.existingConditions.utilities.mainElectricalPanel = {
      id: "ep_shallow",
      position: { x: inchesToEighths(20), y: inchesToEighths(10) },
      widthIn: 32,
      requiredClearanceDepthIn: 24,
    };
    const ast = buildSceneGraphAST(project);
    expect(ast.panelClearanceBox).toEqual({
      x: inchesToEighths(20),
      y: inchesToEighths(10),
      width: inchesToEighths(32),
      height: inchesToEighths(36),
      label: "Electrical Panel Working Space",
    });
  });

  it("does not cross-assign WindowBucks near interior partition walls to adjacent rooms", () => {
    const project = createTestProject();
    // Place wb1 near x=110" (close to the partition wall at x=120" between r1 and r2)
    project.existingConditions.windowBucks[0]!.offsetAlongWallIn = 92; // mid at 92 + 18 = 110"
    project.proposedLayers.rooms.push({
      id: "r2",
      name: "Adjacent Bath",
      boundaryWallIds: [],
      targetUse: "bathroom",
      finishedCeilingHeightIn: 84,
      moistureProtectionRequired: true,
      phase: "Framed",
      polygon: [
        { x: inchesToEighths(120), y: inchesToEighths(8.5) },
        { x: inchesToEighths(220), y: inchesToEighths(8.5) },
        { x: inchesToEighths(220), y: inchesToEighths(120) },
        { x: inchesToEighths(120), y: inchesToEighths(120) },
      ],
    });
    const ast = buildSceneGraphAST(project);
    expect(ast.windowBucksByRoomId.get("r1")?.map((b) => b.id)).toEqual(["wb1"]);
    expect(ast.windowBucksByRoomId.get("r2")).toBeUndefined();
  });

  it("sets panelClearanceBox to null when no panel is present", () => {
    const project = createTestProject();
    delete project.existingConditions.utilities.mainElectricalPanel;
    const ast = buildSceneGraphAST(project);
    expect(ast.panelClearanceBox).toBeNull();
  });
});

describe("2D geometry helpers", () => {
  it("detects strict box intersections and ignores touching edges", () => {
    const a = { x: 0, y: 0, width: 100, height: 100 };
    expect(boxesIntersect(a, { x: 50, y: 50, width: 100, height: 100 })).toBe(true);
    expect(boxesIntersect(a, { x: 100, y: 0, width: 100, height: 100 })).toBe(false);
    expect(boxesIntersect(a, { x: 200, y: 200, width: 50, height: 50 })).toBe(false);
  });

  it("detects segment-box interior intersections and ignores boundary-collinear segments", () => {
    const box = { x: 100, y: 100, width: 200, height: 100 };
    expect(segmentIntersectsBox({ x: 50, y: 150 }, { x: 350, y: 150 }, box)).toBe(true);
    expect(segmentIntersectsBox({ x: 100, y: 50 }, { x: 100, y: 250 }, box)).toBe(false);
    expect(segmentIntersectsBox({ x: 0, y: 50 }, { x: 400, y: 50 }, box)).toBe(false);
  });

  it("detects thickness-aware segment and polyline intersections", () => {
    const box = { x: inchesToEighths(20), y: inchesToEighths(20), width: inchesToEighths(30), height: inchesToEighths(30) };
    // Centerline at y = 19" is 1" outside box (y=20..50); 2x4 half-thickness (1.75") intrudes!
    expect(
      segmentIntersectsBoxWithThickness(
        { x: inchesToEighths(10), y: inchesToEighths(19) },
        { x: inchesToEighths(60), y: inchesToEighths(19) },
        box,
        3.5,
      ),
    ).toBe(true);
    // Centerline at y = 18" is 2" outside box; 2x4 (1.75") clears, 2x6 (2.75") intrudes!
    expect(
      segmentIntersectsBoxWithThickness(
        { x: inchesToEighths(10), y: inchesToEighths(18) },
        { x: inchesToEighths(60), y: inchesToEighths(18) },
        box,
        3.5,
      ),
    ).toBe(false);
    expect(
      segmentIntersectsBoxWithThickness(
        { x: inchesToEighths(10), y: inchesToEighths(18) },
        { x: inchesToEighths(60), y: inchesToEighths(18) },
        box,
        5.5,
      ),
    ).toBe(true);
    // Foundation wall with thicknessIn = 8 (half = 4") at y = 17" intrudes into y=20..50
    expect(
      polylineIntersectsBoxWithThickness(
        [
          { x: inchesToEighths(10), y: inchesToEighths(17) },
          { x: inchesToEighths(60), y: inchesToEighths(17) },
        ],
        box,
        8,
      ),
    ).toBe(true);
  });

  it("computes fixture front and side clearance boxes across rotations", () => {
    const base: BathFixture = {
      id: "t1",
      roomId: "r1",
      type: "toilet",
      position: { x: 800, y: 800 },
      widthIn: 30,
      depthIn: 28,
      rotationDeg: 0,
    };

    expect(getFixtureFrontClearanceBox(base)).toMatchObject({
      x: 800,
      y: 800 + inchesToEighths(28),
      width: inchesToEighths(30),
      height: inchesToEighths(21),
    });

    expect(getFixtureFrontClearanceBox({ ...base, rotationDeg: 90 })).toMatchObject({
      x: 800 - inchesToEighths(28) - inchesToEighths(21),
      y: 800,
      width: inchesToEighths(21),
      height: inchesToEighths(30),
    });

    expect(getFixtureFrontClearanceBox({ ...base, rotationDeg: 180 })).toMatchObject({
      x: 800 - inchesToEighths(30),
      y: 800 - inchesToEighths(28) - inchesToEighths(21),
      width: inchesToEighths(30),
      height: inchesToEighths(21),
    });

    expect(getFixtureFrontClearanceBox({ ...base, rotationDeg: 270 })).toMatchObject({
      x: 800 + inchesToEighths(28),
      y: 800 - inchesToEighths(30),
      width: inchesToEighths(21),
      height: inchesToEighths(30),
    });

    const [left, right] = getFixtureSideClearanceBoxes(base);
    expect(left).toMatchObject({
      x: 800,
      y: 800,
      width: inchesToEighths(15),
      height: inchesToEighths(28),
    });
    expect(right).toMatchObject({
      x: 800 + inchesToEighths(15),
      y: 800,
      width: inchesToEighths(15),
      height: inchesToEighths(28),
    });

    // Fixtures wider than 30" already satisfy 15" centerline clearance without collapsing inside
    const [wideLeft, wideRight] = getFixtureSideClearanceBoxes({ ...base, widthIn: 36 });
    expect(wideLeft).toMatchObject({
      x: 800,
      y: 800,
      width: 0,
      height: inchesToEighths(28),
    });
    expect(wideRight).toMatchObject({
      x: 800 + inchesToEighths(36),
      y: 800,
      width: 0,
      height: inchesToEighths(28),
    });
  });

  it("computes beam and soffit bounding boxes", () => {
    const beamBox = getBeamBox({
      id: "b1",
      path: [
        { x: 0, y: inchesToEighths(90) },
        { x: inchesToEighths(240), y: inchesToEighths(90) },
      ],
      dropDepthIn: 10,
      widthIn: 8,
    });
    expect(beamBox).toMatchObject({
      x: 0,
      y: inchesToEighths(86),
      width: inchesToEighths(240),
      height: inchesToEighths(8),
    });

    const soffitBox = getSoffitBox({
      id: "s1",
      path: [
        { x: inchesToEighths(120), y: 0 },
        { x: inchesToEighths(120), y: inchesToEighths(180) },
      ],
      dropDepthIn: 12,
      widthIn: 24,
    });
    expect(soffitBox).toMatchObject({
      x: inchesToEighths(108),
      y: 0,
      width: inchesToEighths(24),
      height: inchesToEighths(180),
    });
  });
});

describe("RulePackRegistry", () => {
  it("resolves US-UT-SouthJordan via municipal fallback in defaultRulePackRegistry", () => {
    expect(defaultRulePackRegistry.has("US-UT")).toBe(true);
    const rules = defaultRulePackRegistry.resolveRules("US-UT-SouthJordan");
    expect(rules.length).toBe(UTAH_2021_RULE_PACK.rules.length);

    const project = createTestProject();
    project.existingConditions.utilities.mainElectricalPanel = {
      id: "ep1",
      position: { x: inchesToEighths(180), y: inchesToEighths(24) },
      widthIn: 20,
      requiredClearanceDepthIn: 36,
    };
    project.proposedLayers.rooms[0]!.hasSmokeAlarm = true;
    project.proposedLayers.rooms.push({
      id: "r_hall",
      name: "Hallway",
      boundaryWallIds: [],
      targetUse: "hallway",
      finishedCeilingHeightIn: 84,
      moistureProtectionRequired: false,
      phase: "Framed",
      hasSmokeAlarm: true,
      hasCoAlarm: true,
    });
    const summary = evaluateProject(project);
    expect(summary.jurisdiction).toBe("US-UT-SouthJordan");
    expect(summary.passed).toBe(true);
  });

  it("supports baseJurisdiction inheritance, real rule-ID overrides, unknown jurisdiction errors, and cycle detection", () => {
    const overrideCeilingRule: RuleDefinition = {
      id: "utah-irc-r305-1-ceiling-height",
      jurisdiction: "US-UT-LocalCity",
      title: "Local Ceiling Override",
      codeReference: "Local R305.1",
      evaluate: (ast) => [
        {
          ruleId: "utah-irc-r305-1-ceiling-height",
          codeReference: "Local R305.1",
          severity: "info",
          message: `Override ran for ${ast.project.id}`,
          entityIds: ["override_entity"],
        },
      ],
    };
    const customRule: RuleDefinition = {
      id: "custom-local-rule",
      jurisdiction: "US-UT-LocalCity",
      title: "Local Rule",
      codeReference: "Local 1.1",
      evaluate: () => [],
    };
    const registry = new RulePackRegistry()
      .register(UTAH_2021_RULE_PACK)
      .register({
        jurisdiction: "US-UT-LocalCity",
        title: "Local City",
        baseJurisdiction: "US-UT",
        rules: [overrideCeilingRule, customRule],
      });

    const resolved = registry.resolveRules("US-UT-LocalCity");
    expect(resolved).toHaveLength(UTAH_2021_RULE_PACK.rules.length + 1);
    const resolvedCeiling = resolved.find((r) => r.id === "utah-irc-r305-1-ceiling-height");
    expect(resolvedCeiling?.jurisdiction).toBe("US-UT-LocalCity");
    expect(resolved.some((r) => r.id === "custom-local-rule")).toBe(true);

    // Unknown jurisdiction throws instead of silently returning passed: true
    expect(() => registry.resolveRules("US-CA")).toThrow(/No rule pack registered/);
    const unknownProj = createTestProject();
    unknownProj.metadata.jurisdiction = "US-CA";
    expect(() => registry.evaluate(unknownProj)).toThrow(/No rule pack registered/);

    // Cycle detection
    const cyclicRegistry = new RulePackRegistry()
      .register({
        jurisdiction: "US-UT-A",
        title: "Cycle A",
        baseJurisdiction: "US-UT-B",
        rules: [],
      })
      .register({
        jurisdiction: "US-UT-B",
        title: "Cycle B",
        baseJurisdiction: "US-UT-A",
        rules: [],
      });
    expect(() => cyclicRegistry.resolveRules("US-UT-A")).toThrow(/cycle/i);
  });
});
