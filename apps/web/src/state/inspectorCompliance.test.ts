import { describe, expect, it } from "vitest";
import {
  inchesToEighths,
  reconcileRooms,
  type BasementProject,
} from "@subgrade/geometry";
import { UTAH_2021_RULES, evaluateRules } from "@subgrade/rule-engine";
import {
  computeResizedWallEndPoint,
  findEntityRefById,
} from "../components/PropertyInspector.js";
import { SAMPLE_UTAH_PROJECT } from "../sampleProject.js";
import { createInitialEditorState, editorReducer } from "./editorReducer.js";

function createReconciledSampleProject(): BasementProject {
  return {
    ...SAMPLE_UTAH_PROJECT,
    proposedLayers: {
      ...SAMPLE_UTAH_PROJECT.proposedLayers,
      rooms: reconcileRooms(SAMPLE_UTAH_PROJECT),
    },
  };
}

describe("@subgrade/web inspector & live compliance wiring", () => {
  it("resizes FramedWall endPoint along wall direction and resolves entities by ID", () => {
    const project = createReconciledSampleProject();
    const resized = computeResizedWallEndPoint(
      {
        startPoint: { x: inchesToEighths(10), y: inchesToEighths(20) },
        endPoint: { x: inchesToEighths(110), y: inchesToEighths(20) },
      },
      inchesToEighths(144),
    );
    expect(resized).toEqual({
      x: inchesToEighths(154),
      y: inchesToEighths(20),
    });

    expect(findEntityRefById(project, "room_living")).toEqual({
      kind: "room",
      id: "room_living",
    });
    expect(findEntityRefById(project, "pw1")).toEqual({
      kind: "framed_wall",
      id: "pw1",
    });
    expect(findEntityRefById(project, "b1")).toEqual({
      kind: "beam",
      id: "b1",
    });
    expect(findEntityRefById(project, "ep1")).toEqual({
      kind: "electrical_panel",
      id: "ep1",
    });
    expect(findEntityRefById(project, "missing_id")).toBeNull();
  });

  it("recalculates Utah IRC compliance immediately when inspector edits Room or FramedWall", () => {
    let state = createInitialEditorState(createReconciledSampleProject());

    const initialCompliance = evaluateRules(state.present, UTAH_2021_RULES);
    expect(
      initialCompliance.findings.some(
        (f) => f.ruleId === "utah-irc-r305-1-ceiling-height" && f.entityIds.includes("room_living"),
      ),
    ).toBe(false);

    // Lower habitable ceiling height below 84" -> triggers R305.1 error immediately
    state = editorReducer(state, {
      type: "UPDATE_ROOM",
      id: "room_living",
      patch: { finishedCeilingHeightIn: 82 },
    });

    const afterLower = evaluateRules(state.present, UTAH_2021_RULES);
    expect(
      afterLower.findings.some(
        (f) =>
          f.ruleId === "utah-irc-r305-1-ceiling-height" &&
          f.severity === "error" &&
          f.entityIds.includes("room_living"),
      ),
    ).toBe(true);

    // Undo restores compliant 94" ceiling height
    state = editorReducer(state, { type: "UNDO" });
    const afterUndo = evaluateRules(state.present, UTAH_2021_RULES);
    expect(
      afterUndo.findings.some(
        (f) => f.ruleId === "utah-irc-r305-1-ceiling-height" && f.entityIds.includes("room_living"),
      ),
    ).toBe(false);

    // Editing FramedWall studSize, studSpacingIn, and phase is undoable
    state = editorReducer(state, {
      type: "UPDATE_FRAMED_WALL",
      id: "pw1",
      patch: { studSize: "2x6", studSpacingIn: 24, phase: "Drywall & Insulation" },
    });
    expect(state.present.proposedLayers.framedWalls[0]).toMatchObject({
      studSize: "2x6",
      studSpacingIn: 24,
      phase: "Drywall & Insulation",
    });
  });
});
