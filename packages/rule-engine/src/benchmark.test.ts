import { describe, expect, it } from "vitest";
import { inchesToEighths, type BasementProject } from "@subgrade/geometry";
import { UTAH_2021_RULES, evaluateRules } from "./index.js";

function createLargeSyntheticProject(): BasementProject {
  const framedWalls = Array.from({ length: 80 }, (_, idx) => {
    const row = Math.floor(idx / 10);
    const col = idx % 10;
    const x0 = inchesToEighths(col * 60 + 12);
    const y0 = inchesToEighths(row * 60 + 12);
    return {
      id: `wall_${idx}`,
      startPoint: { x: x0, y: y0 },
      endPoint: { x: x0 + inchesToEighths(48), y: y0 },
      studSize: "2x4" as const,
      studSpacingIn: 16 as const,
      isFurringWall: idx % 8 === 0,
      gapToFoundationIn: 0.5,
      phase: "Framed" as const,
    };
  });

  const rooms = Array.from({ length: 15 }, (_, idx) => {
    const uses = ["bedroom", "habitable", "bathroom", "hallway", "laundry"] as const;
    const targetUse = uses[idx % uses.length]!;
    return {
      id: `room_${idx}`,
      name: `Room ${idx}`,
      boundaryWallIds: [`wall_${idx * 5}`, `wall_${idx * 5 + 1}`],
      targetUse,
      finishedCeilingHeightIn: 84,
      moistureProtectionRequired: targetUse === "bathroom",
      phase: "Framed" as const,
      hasSmokeAlarm: true,
      hasCoAlarm: targetUse === "hallway" || targetUse === "habitable",
      hasExhaustFanCfm: targetUse === "bathroom" ? 80 : undefined,
    };
  });

  const openings = Array.from({ length: 25 }, (_, idx) => ({
    id: `op_${idx}`,
    wallId: `wall_${idx}`,
    kind: idx % 3 === 0 ? ("egress_window" as const) : ("interior_door" as const),
    offsetAlongWallEighths: inchesToEighths(8),
    widthIn: 30,
    heightIn: 30,
    sillHeightIn: 40,
  }));

  const bathFixtures = Array.from({ length: 25 }, (_, idx) => {
    const types = ["toilet", "vanity", "shower", "tub_shower"] as const;
    return {
      id: `fix_${idx}`,
      roomId: `room_${(idx * 5 + 2) % 15}`,
      type: types[idx % types.length]!,
      position: {
        x: inchesToEighths((idx % 5) * 100 + 20),
        y: inchesToEighths(Math.floor(idx / 5) * 100 + 20),
      },
      widthIn: 24,
      depthIn: 24,
      rotationDeg: 0 as const,
    };
  });

  return {
    id: "proj_benchmark_2500sqft",
    metadata: {
      name: "2500 sq ft Benchmark Basement",
      address: "500 Benchmark Blvd, Draper, UT",
      jurisdiction: "US-UT",
      defaultCeilingHeightIn: 96,
    },
    existingConditions: {
      foundationWalls: [
        {
          id: "fw_perimeter",
          path: [
            { x: 0, y: 0 },
            { x: inchesToEighths(600), y: 0 },
            { x: inchesToEighths(600), y: inchesToEighths(600) },
            { x: 0, y: inchesToEighths(600) },
          ],
          thicknessIn: 8,
          material: "cast_concrete",
          slabToJoistHeightIn: 96,
        },
      ],
      structuralPosts: [
        {
          id: "post_1",
          position: { x: inchesToEighths(300), y: inchesToEighths(300) },
          type: "steel_telepost",
          diameterIn: 4,
        },
      ],
      structuralBeams: [
        {
          id: "beam_1",
          path: [
            { x: 0, y: inchesToEighths(300) },
            { x: inchesToEighths(600), y: inchesToEighths(300) },
          ],
          dropDepthIn: 10,
          widthIn: 8,
        },
      ],
      hvacSoffits: [],
      utilities: {
        mainElectricalPanel: {
          id: "panel_bench",
          position: { x: inchesToEighths(540), y: inchesToEighths(540) },
          widthIn: 20,
          requiredClearanceDepthIn: 36,
        },
        plumbingStubOuts: [],
      },
      windowBucks: [],
    },
    proposedLayers: {
      framedWalls,
      openings,
      rooms,
      bathFixtures,
    },
  };
}

describe("@subgrade/rule-engine performance benchmark", () => {
  it("evaluates UTAH_2021_RULES in < 200 ms on a 2,500 sq ft project (80 walls, 15 rooms, 50 openings/fixtures)", () => {
    const project = createLargeSyntheticProject();
    expect(project.proposedLayers.framedWalls).toHaveLength(80);
    expect(project.proposedLayers.rooms).toHaveLength(15);
    expect(
      project.proposedLayers.openings.length + project.proposedLayers.bathFixtures.length,
    ).toBe(50);

    const summary = evaluateRules(project, UTAH_2021_RULES);
    expect(summary.findings.length).toBeGreaterThan(0);
    expect(summary.durationMs).toBeLessThan(200);
  });
});
