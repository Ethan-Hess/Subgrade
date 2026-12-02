import { describe, expect, it } from "vitest";
import { inchesToEighths, type BasementProject } from "@subgrade/geometry";
import { UTAH_2021_RULES, evaluateRules } from "./index.js";

function createSampleProject(): BasementProject {
  return {
    id: "proj_utah_test",
    metadata: {
      name: "Test Basement",
      address: "123 Alpine Way, South Jordan, UT",
      jurisdiction: "US-UT-SouthJordan",
      defaultCeilingHeightIn: 96,
    },
    existingConditions: {
      foundationWalls: [
        {
          id: "fw1",
          path: [
            { x: 0, y: 0 },
            { x: inchesToEighths(480), y: 0 },
            { x: inchesToEighths(480), y: inchesToEighths(360) },
            { x: 0, y: inchesToEighths(360) },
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
            { x: 0, y: inchesToEighths(180) },
            { x: inchesToEighths(480), y: inchesToEighths(180) },
          ],
          dropDepthIn: 10,
          widthIn: 7.5,
        },
      ],
      hvacSoffits: [],
      utilities: { plumbingStubOuts: [] },
      windowBucks: [],
    },
    proposedLayers: {
      framedWalls: [
        {
          id: "pw1",
          startPoint: { x: 0, y: inchesToEighths(4) },
          endPoint: { x: inchesToEighths(180), y: inchesToEighths(4) },
          studSize: "2x4",
          studSpacingIn: 16,
          isFurringWall: true,
          gapToFoundationIn: 0.5,
          phase: "Framed",
        },
      ],
      openings: [],
      rooms: [
        {
          id: "room_bed",
          name: "Bedroom 1",
          boundaryWallIds: ["pw1"],
          targetUse: "bedroom",
          finishedCeilingHeightIn: 82, // Non-compliant (< 84")
          moistureProtectionRequired: false,
          phase: "Framed",
        },
        {
          id: "room_bath",
          name: "Basement Bathroom",
          boundaryWallIds: ["pw1"],
          targetUse: "bathroom",
          finishedCeilingHeightIn: 84,
          moistureProtectionRequired: true,
          phase: "Framed",
          hasExhaustFanCfm: 80,
        },
      ],
      bathFixtures: [],
    },
  };
}

describe("@subgrade/rule-engine Utah 2021 IRC", () => {
  it("flags low habitable ceiling height and long continuous wall fireblocking", () => {
    const summary = evaluateRules(createSampleProject(), UTAH_2021_RULES);
    expect(summary.passed).toBe(false);
    expect(summary.errorCount).toBe(1);
    expect(summary.warningCount).toBe(1);
    expect(summary.findings.some((f) => f.ruleId === "utah-irc-r305-1-ceiling-height")).toBe(true);
    expect(summary.findings.some((f) => f.ruleId === "utah-irc-r302-11-fireblocking")).toBe(true);
  });
});
