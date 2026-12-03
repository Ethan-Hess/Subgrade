import { describe, expect, it } from "vitest";
import {
  COARSE_SNAP_EIGHTHS,
  FINE_SNAP_EIGHTHS,
  inchesToEighths,
  type BasementProject,
  type BathFixture,
  type FramedWall,
  type WallOpening,
} from "@subgrade/geometry";
import {
  MAX_HISTORY_STEPS,
  createInitialEditorState,
  editorReducer,
  type EditorAction,
  type EditorState,
} from "./editorReducer.js";
import { resolveKeyboardShortcut } from "./useKeyboardShortcuts.js";

function createEmptyProject(): BasementProject {
  return {
    id: "proj_editor_test",
    metadata: {
      name: "Editor Test",
      address: "123 Alpine Way, South Jordan, UT",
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
      framedWalls: [],
      openings: [],
      rooms: [],
      bathFixtures: [],
    },
  };
}

function makeWall(
  id: string,
  x1In: number,
  y1In: number,
  x2In: number,
  y2In: number,
): FramedWall {
  return {
    id,
    startPoint: { x: inchesToEighths(x1In), y: inchesToEighths(y1In) },
    endPoint: { x: inchesToEighths(x2In), y: inchesToEighths(y2In) },
    studSize: "2x4",
    studSpacingIn: 16,
    isFurringWall: false,
    gapToFoundationIn: 0,
    phase: "Framed",
  };
}

function dispatchAll(state: EditorState, actions: readonly EditorAction[]): EditorState {
  return actions.reduce(editorReducer, state);
}

describe("@subgrade/web editorReducer & command stack", () => {
  it("enforces 100-step undo history limit and clears future on new edit after undo", () => {
    let state = createInitialEditorState(createEmptyProject());

    for (let i = 1; i <= 110; i += 1) {
      state = editorReducer(state, {
        type: "UPDATE_METADATA",
        patch: { name: `Step ${i}` },
      });
    }

    expect(state.present.metadata.name).toBe("Step 110");
    expect(state.past).toHaveLength(MAX_HISTORY_STEPS);
    expect(state.past[0]?.metadata.name).toBe("Step 10");

    // Undo twice
    state = dispatchAll(state, [{ type: "UNDO" }, { type: "UNDO" }]);
    expect(state.present.metadata.name).toBe("Step 108");
    expect(state.future).toHaveLength(2);

    // New mutation clears future
    state = editorReducer(state, {
      type: "UPDATE_METADATA",
      patch: { name: "Branched Edit" },
    });
    expect(state.present.metadata.name).toBe("Branched Edit");
    expect(state.future).toHaveLength(0);

    // Redo is a no-op when future is empty
    const afterNoopRedo = editorReducer(state, { type: "REDO" });
    expect(afterNoopRedo).toBe(state);
  });

  it("atomically splits intersecting walls and reconciles rooms on add, delete, and undo", () => {
    let state = createInitialEditorState(createEmptyProject());

    // Draw a 10' x 12' enclosed 4-wall room
    state = dispatchAll(state, [
      { type: "ADD_FRAMED_WALL", wall: makeWall("w1", 0, 0, 120, 0) },
      { type: "ADD_FRAMED_WALL", wall: makeWall("w2", 120, 0, 120, 144) },
      { type: "ADD_FRAMED_WALL", wall: makeWall("w3", 120, 144, 0, 144) },
      { type: "ADD_FRAMED_WALL", wall: makeWall("w4", 0, 144, 0, 0) },
    ]);

    expect(state.present.proposedLayers.rooms).toHaveLength(1);
    expect(state.present.proposedLayers.rooms[0]?.areaSqFt).toBe(120);

    // Split room down the middle with an intersecting wall (x = 60")
    state = editorReducer(state, {
      type: "ADD_FRAMED_WALL",
      wall: makeWall("w_mid", 60, 0, 60, 144),
    });

    expect(state.present.proposedLayers.framedWalls).toHaveLength(7);
    expect(state.present.proposedLayers.rooms).toHaveLength(2);

    // Single UNDO reverts both the split wall segments AND the 2-room split atomically
    state = editorReducer(state, { type: "UNDO" });
    expect(state.present.proposedLayers.framedWalls).toHaveLength(4);
    expect(state.present.proposedLayers.rooms).toHaveLength(1);

    // Deleting a perimeter wall removes the closed room in the same undo step
    state = editorReducer(state, {
      type: "DELETE_ENTITY",
      target: { kind: "framed_wall", id: "w4" },
    });
    expect(state.present.proposedLayers.framedWalls).toHaveLength(3);
    expect(state.present.proposedLayers.rooms).toHaveLength(0);

    // UNDO restores w4 and the resolved room
    state = editorReducer(state, { type: "UNDO" });
    expect(state.present.proposedLayers.framedWalls).toHaveLength(4);
    expect(state.present.proposedLayers.rooms).toHaveLength(1);
  });

  it("never records tool switching, selection, snap, or phase filter changes in undo history", () => {
    let state = createInitialEditorState(createEmptyProject());
    state = editorReducer(state, {
      type: "ADD_FRAMED_WALL",
      wall: makeWall("w1", 0, 0, 120, 0),
    });
    state = editorReducer(state, { type: "UNDO" });
    expect(state.past).toHaveLength(0);
    expect(state.future).toHaveLength(1);

    state = dispatchAll(state, [
      { type: "SET_TOOL", tool: "framed_wall" },
      { type: "SELECT_ENTITY", entity: { kind: "framed_wall", id: "w1" } },
      { type: "SET_SNAP_STEP", snapStepEighths: FINE_SNAP_EIGHTHS },
      { type: "TOGGLE_ANCHOR_SNAP" },
      { type: "SET_PHASE_FILTER", phase: "Rough-In" },
    ]);

    expect(state.activeTool).toBe("framed_wall");
    expect(state.snapStepEighths).toBe(FINE_SNAP_EIGHTHS);
    expect(state.anchorSnapEnabled).toBe(false);
    expect(state.activePhaseFilter).toBe("Rough-In");
    expect(state.past).toHaveLength(0);
    expect(state.future).toHaveLength(1);

    // Redo restores w1 cleanly
    state = editorReducer(state, { type: "REDO" });
    expect(state.present.proposedLayers.framedWalls).toHaveLength(1);
    expect(state.snapStepEighths).toBe(FINE_SNAP_EIGHTHS);
  });

  it("handles entity mutations, rotation, selection sanitization on undo, and LOAD_PROJECT reset", () => {
    const fixture: BathFixture = {
      id: "bf1",
      roomId: "r1",
      type: "toilet",
      position: { x: inchesToEighths(40), y: inchesToEighths(40) },
      widthIn: 20,
      depthIn: 28,
      rotationDeg: 0,
    };
    const door: WallOpening = {
      id: "op1",
      wallId: "w1",
      kind: "interior_door",
      offsetAlongWallEighths: inchesToEighths(24),
      widthIn: 32,
      heightIn: 80,
      hingeSide: "left",
      swingDirection: "inward",
    };

    let state = createInitialEditorState(createEmptyProject());
    state = dispatchAll(state, [
      { type: "ADD_FRAMED_WALL", wall: makeWall("w1", 0, 0, 120, 0) },
      { type: "ADD_OPENING", opening: door },
      { type: "ADD_BATH_FIXTURE", fixture },
      { type: "SELECT_ENTITY", entity: { kind: "bath_fixture", id: "bf1" } },
      { type: "ROTATE_SELECTED" },
      { type: "ROTATE_SELECTED" },
    ]);

    expect(state.present.proposedLayers.bathFixtures[0]?.rotationDeg).toBe(180);

    // Rotate selected door opening
    state = dispatchAll(state, [
      { type: "SELECT_ENTITY", entity: { kind: "opening", id: "op1" } },
      { type: "ROTATE_SELECTED" },
    ]);
    expect(state.present.proposedLayers.openings[0]).toMatchObject({
      hingeSide: "right",
      swingDirection: "inward",
    });

    // Undo back before ADD_BATH_FIXTURE clears dangling bath_fixture selection
    state = dispatchAll(state, [
      { type: "SELECT_ENTITY", entity: { kind: "bath_fixture", id: "bf1" } },
      { type: "UNDO" }, // undo door rotate
      { type: "UNDO" }, // undo fixture rotate 2
      { type: "UNDO" }, // undo fixture rotate 1
      { type: "UNDO" }, // undo ADD_BATH_FIXTURE
    ]);
    expect(state.present.proposedLayers.bathFixtures).toHaveLength(0);
    expect(state.selectedEntity).toBeNull();

    // Existing conditions & LOAD_PROJECT reset
    state = dispatchAll(state, [
      {
        type: "ADD_POST",
        post: {
          id: "p1",
          position: { x: inchesToEighths(60), y: inchesToEighths(60) },
          type: "steel_telepost",
          diameterIn: 4,
        },
      },
      {
        type: "UPDATE_EXISTING_ENTITY",
        kind: "post",
        id: "p1",
        patch: { diameterIn: 6 },
      },
    ]);
    expect(state.present.existingConditions.structuralPosts[0]?.diameterIn).toBe(6);

    const freshProject = createEmptyProject();
    freshProject.id = "proj_fresh";
    state = editorReducer(state, { type: "LOAD_PROJECT", project: freshProject });
    expect(state.present.id).toBe("proj_fresh");
    expect(state.past).toHaveLength(0);
    expect(state.future).toHaveLength(0);
    expect(state.selectedEntity).toBeNull();
    expect(state.snapStepEighths).toBe(COARSE_SNAP_EIGHTHS);
  });

  it("resolves keyboard shortcuts and respects form input focus except Escape", () => {
    const baseEvent = {
      ctrlKey: false,
      metaKey: false,
      shiftKey: false,
      altKey: false,
      target: { tagName: "DIV" },
    };

    expect(
      resolveKeyboardShortcut(
        { ...baseEvent, key: "z", metaKey: true },
        { selectedEntity: null, activeTool: "select" },
      ).actions,
    ).toEqual([{ type: "UNDO" }]);

    expect(
      resolveKeyboardShortcut(
        { ...baseEvent, key: "z", metaKey: true, shiftKey: true },
        { selectedEntity: null, activeTool: "select" },
      ).actions,
    ).toEqual([{ type: "REDO" }]);

    expect(
      resolveKeyboardShortcut(
        { ...baseEvent, key: "y", ctrlKey: true },
        { selectedEntity: null, activeTool: "select" },
      ).actions,
    ).toEqual([{ type: "REDO" }]);

    expect(
      resolveKeyboardShortcut(
        { ...baseEvent, key: "Delete" },
        { selectedEntity: { kind: "framed_wall", id: "w1" }, activeTool: "select" },
      ).actions,
    ).toEqual([{ type: "DELETE_ENTITY", target: { kind: "framed_wall", id: "w1" } }]);

    expect(
      resolveKeyboardShortcut(
        { ...baseEvent, key: "r" },
        { selectedEntity: { kind: "bath_fixture", id: "bf1" }, activeTool: "select" },
      ).actions,
    ).toEqual([{ type: "ROTATE_SELECTED" }]);

    expect(
      resolveKeyboardShortcut(
        { ...baseEvent, key: "w" },
        { selectedEntity: null, activeTool: "select" },
      ).actions,
    ).toEqual([{ type: "SET_TOOL", tool: "framed_wall" }]);

    // Ignore tool & undo shortcuts when focused inside form inputs
    for (const tagName of ["INPUT", "TEXTAREA", "SELECT"]) {
      expect(
        resolveKeyboardShortcut(
          { ...baseEvent, key: "w", target: { tagName } },
          { selectedEntity: { kind: "framed_wall", id: "w1" }, activeTool: "select" },
        ),
      ).toEqual({ actions: [], preventDefault: false });
    }

    // Escape still works inside form inputs and cancels draft / resets tool & selection
    expect(
      resolveKeyboardShortcut(
        { ...baseEvent, key: "Escape", target: { tagName: "INPUT" } },
        { selectedEntity: { kind: "framed_wall", id: "w1" }, activeTool: "framed_wall" },
      ),
    ).toEqual({
      actions: [
        { type: "SET_TOOL", tool: "select" },
        { type: "SELECT_ENTITY", entity: null },
      ],
      cancelDraft: true,
      preventDefault: true,
    });
  });
});
