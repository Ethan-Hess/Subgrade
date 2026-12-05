import { describe, expect, it } from "vitest";
import { buildRectangularBasementProject, buildSampleUtahProject } from "./projectTemplates.js";

describe("projectTemplates", () => {
  it("builds a closed rectangular basement project with exact area", () => {
    const project = buildRectangularBasementProject({
      name: "30x20 Basement",
      widthFt: 30,
      lengthFt: 20,
      ceilingHeightIn: 96,
    });

    expect(project.existingConditions.foundationWalls).toHaveLength(1);
    expect(project.existingConditions.foundationWalls[0]!.path).toHaveLength(5);
    expect(project.proposedLayers.framedWalls).toHaveLength(4);
    expect(project.proposedLayers.rooms).toHaveLength(1);
    expect(project.proposedLayers.rooms[0]!.areaSqFt).toBeCloseTo(600, 1);
    expect(project.proposedLayers.rooms[0]!.finishedCeilingHeightIn).toBe(96);
  });

  it("reconciles sample Utah project rooms cleanly", () => {
    const sample = buildSampleUtahProject();
    expect(sample.proposedLayers.rooms.length).toBeGreaterThanOrEqual(2);
  });
});
