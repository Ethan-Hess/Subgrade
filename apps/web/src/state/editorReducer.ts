import {
  COARSE_SNAP_EIGHTHS,
  reconcileOpeningsAfterWallSplit,
  reconcileRooms,
  splitWallsAtIntersections,
  type BasementProject,
  type BathFixture,
  type ConstructionPhase,
  type EighthInches,
  type ElectricalPanel,
  type FoundationWall,
  type FramedWall,
  type HvacSoffit,
  type PlumbingStubOut,
  type Point2D,
  type ProjectMetadata,
  type Room,
  type StructuralBeam,
  type StructuralPost,
  type WallOpening,
  type WindowBuck,
} from "@subgrade/geometry";

export const MAX_HISTORY_STEPS = 100;

export type CadTool =
  | "select"
  | "foundation"
  | "framed_wall"
  | "opening"
  | "bath_fixture"
  | "post"
  | "beam"
  | "soffit"
  | "electrical_panel"
  | "plumbing_stub"
  | "window_buck"
  | "measure"
  | "pan";

export type SelectedEntityKind =
  | "framed_wall"
  | "foundation_wall"
  | "room"
  | "opening"
  | "bath_fixture"
  | "post"
  | "beam"
  | "soffit"
  | "electrical_panel"
  | "plumbing_stub"
  | "window_buck";

export type SelectedEntityRef = {
  kind: SelectedEntityKind;
  id: string;
} | null;

export interface EditorState {
  past: BasementProject[];
  present: BasementProject;
  future: BasementProject[];
  activeTool: CadTool;
  selectedEntity: SelectedEntityRef;
  activePhaseFilter: ConstructionPhase | "All";
  snapStepEighths: EighthInches;
  anchorSnapEnabled: boolean;
}

export type ExistingEntityPatch =
  | { kind: "post"; id: string; patch: Partial<Omit<StructuralPost, "id">> }
  | { kind: "beam"; id: string; patch: Partial<Omit<StructuralBeam, "id">> }
  | { kind: "soffit"; id: string; patch: Partial<Omit<HvacSoffit, "id">> }
  | { kind: "electrical_panel"; id: string; patch: Partial<Omit<ElectricalPanel, "id">> }
  | { kind: "plumbing_stub"; id: string; patch: Partial<Omit<PlumbingStubOut, "id">> }
  | { kind: "window_buck"; id: string; patch: Partial<Omit<WindowBuck, "id">> };

export type EditorAction =
  | { type: "ADD_FRAMED_WALL"; wall: FramedWall }
  | { type: "UPDATE_FRAMED_WALL"; id: string; patch: Partial<Omit<FramedWall, "id">> }
  | {
      type: "MOVE_FRAMED_WALL_ENDPOINT";
      id: string;
      endpoint: "start" | "end";
      point: Point2D;
    }
  | { type: "DELETE_ENTITY"; target?: SelectedEntityRef }
  | { type: "ADD_FOUNDATION_WALL"; wall: FoundationWall }
  | {
      type: "UPDATE_FOUNDATION_WALL";
      id: string;
      patch: Partial<Omit<FoundationWall, "id">>;
    }
  | { type: "ADD_OPENING"; opening: WallOpening }
  | { type: "UPDATE_OPENING"; id: string; patch: Partial<Omit<WallOpening, "id">> }
  | { type: "ADD_BATH_FIXTURE"; fixture: BathFixture }
  | {
      type: "UPDATE_BATH_FIXTURE";
      id: string;
      patch: Partial<Omit<BathFixture, "id">>;
    }
  | { type: "ROTATE_SELECTED"; deltaDeg?: 90 | 180 | 270 }
  | { type: "ADD_POST"; post: StructuralPost }
  | { type: "ADD_BEAM"; beam: StructuralBeam }
  | { type: "ADD_SOFFIT"; soffit: HvacSoffit }
  | { type: "SET_ELECTRICAL_PANEL"; panel: ElectricalPanel | undefined }
  | { type: "ADD_PLUMBING_STUB"; stub: PlumbingStubOut }
  | { type: "ADD_WINDOW_BUCK"; windowBuck: WindowBuck }
  | ({ type: "UPDATE_EXISTING_ENTITY" } & ExistingEntityPatch)
  | { type: "UPDATE_ROOM"; id: string; patch: Partial<Omit<Room, "id">> }
  | { type: "UPDATE_METADATA"; patch: Partial<ProjectMetadata> }
  | { type: "LOAD_PROJECT"; project: BasementProject }
  | { type: "UNDO" }
  | { type: "REDO" }
  | { type: "SET_TOOL"; tool: CadTool }
  | { type: "SELECT_ENTITY"; entity: SelectedEntityRef }
  | { type: "SET_SNAP_STEP"; snapStepEighths: EighthInches }
  | { type: "TOGGLE_ANCHOR_SNAP"; enabled?: boolean }
  | { type: "SET_PHASE_FILTER"; phase: ConstructionPhase | "All" };

export function createInitialEditorState(
  initialProject: BasementProject,
  overrides: Partial<
    Pick<
      EditorState,
      "activeTool" | "activePhaseFilter" | "snapStepEighths" | "anchorSnapEnabled"
    >
  > = {},
): EditorState {
  return {
    past: [],
    present: initialProject,
    future: [],
    activeTool: overrides.activeTool ?? "select",
    selectedEntity: null,
    activePhaseFilter: overrides.activePhaseFilter ?? "All",
    snapStepEighths: overrides.snapStepEighths ?? COARSE_SNAP_EIGHTHS,
    anchorSnapEnabled: overrides.anchorSnapEnabled ?? true,
  };
}

function entityExists(project: BasementProject, ref: SelectedEntityRef): boolean {
  if (!ref) {
    return false;
  }

  switch (ref.kind) {
    case "framed_wall":
      return project.proposedLayers.framedWalls.some((w) => w.id === ref.id);
    case "foundation_wall":
      return project.existingConditions.foundationWalls.some((w) => w.id === ref.id);
    case "room":
      return project.proposedLayers.rooms.some((r) => r.id === ref.id);
    case "opening":
      return project.proposedLayers.openings.some((o) => o.id === ref.id);
    case "bath_fixture":
      return project.proposedLayers.bathFixtures.some((f) => f.id === ref.id);
    case "post":
      return project.existingConditions.structuralPosts.some((p) => p.id === ref.id);
    case "beam":
      return project.existingConditions.structuralBeams.some((b) => b.id === ref.id);
    case "soffit":
      return project.existingConditions.hvacSoffits.some((s) => s.id === ref.id);
    case "electrical_panel":
      return project.existingConditions.utilities.mainElectricalPanel?.id === ref.id;
    case "plumbing_stub":
      return project.existingConditions.utilities.plumbingStubOuts.some(
        (p) => p.id === ref.id,
      );
    case "window_buck":
      return project.existingConditions.windowBucks.some((wb) => wb.id === ref.id);
  }
}

function sanitizeSelection(
  project: BasementProject,
  selected: SelectedEntityRef,
): SelectedEntityRef {
  return entityExists(project, selected) ? selected : null;
}

function commitMutation(
  state: EditorState,
  nextPresent: BasementProject,
  nextSelection: SelectedEntityRef = state.selectedEntity,
): EditorState {
  const combinedPast = [...state.past, state.present];
  const past =
    combinedPast.length > MAX_HISTORY_STEPS
      ? combinedPast.slice(combinedPast.length - MAX_HISTORY_STEPS)
      : combinedPast;

  return {
    ...state,
    past,
    present: nextPresent,
    future: [],
    selectedEntity: sanitizeSelection(nextPresent, nextSelection),
  };
}

function withReconciledRooms(project: BasementProject): BasementProject {
  const rooms = reconcileRooms(project);
  return {
    ...project,
    proposedLayers: {
      ...project.proposedLayers,
      rooms,
    },
  };
}

function updateItemById<T extends { id: string }>(
  items: readonly T[],
  id: string,
  patch: Partial<Omit<T, "id">>,
): { items: T[]; updated: boolean } {
  let updated = false;
  const next = items.map((item) => {
    if (item.id !== id) {
      return item;
    }
    updated = true;
    return { ...item, ...patch };
  });
  return { items: next, updated };
}

function rotateDoorOrientation(opening: WallOpening): WallOpening {
  if (opening.kind !== "interior_door") {
    return opening;
  }

  const hinge = opening.hingeSide ?? "left";
  const swing = opening.swingDirection ?? "inward";

  const cycle: Array<{ hingeSide: "left" | "right"; swingDirection: "inward" | "outward" }> = [
    { hingeSide: "left", swingDirection: "inward" },
    { hingeSide: "right", swingDirection: "inward" },
    { hingeSide: "right", swingDirection: "outward" },
    { hingeSide: "left", swingDirection: "outward" },
  ];

  const idx = cycle.findIndex(
    (entry) => entry.hingeSide === hinge && entry.swingDirection === swing,
  );
  const next = cycle[(idx + 1) % cycle.length]!;
  return {
    ...opening,
    hingeSide: next.hingeSide,
    swingDirection: next.swingDirection,
  };
}

function deleteEntityFromProject(
  project: BasementProject,
  target: NonNullable<SelectedEntityRef>,
): BasementProject | null {
  switch (target.kind) {
    case "framed_wall": {
      const nextWalls = project.proposedLayers.framedWalls.filter(
        (w) => w.id !== target.id,
      );
      if (nextWalls.length === project.proposedLayers.framedWalls.length) {
        return null;
      }
      const nextOpenings = project.proposedLayers.openings.filter(
        (o) => o.wallId !== target.id,
      );
      return withReconciledRooms({
        ...project,
        proposedLayers: {
          ...project.proposedLayers,
          framedWalls: nextWalls,
          openings: nextOpenings,
        },
      });
    }
    case "foundation_wall": {
      const nextWalls = project.existingConditions.foundationWalls.filter(
        (w) => w.id !== target.id,
      );
      if (nextWalls.length === project.existingConditions.foundationWalls.length) {
        return null;
      }
      const nextBucks = project.existingConditions.windowBucks.filter(
        (wb) => wb.wallId !== target.id,
      );
      return withReconciledRooms({
        ...project,
        existingConditions: {
          ...project.existingConditions,
          foundationWalls: nextWalls,
          windowBucks: nextBucks,
        },
      });
    }
    case "room": {
      const nextRooms = project.proposedLayers.rooms.filter((r) => r.id !== target.id);
      if (nextRooms.length === project.proposedLayers.rooms.length) {
        return null;
      }
      return {
        ...project,
        proposedLayers: {
          ...project.proposedLayers,
          rooms: nextRooms,
        },
      };
    }
    case "opening": {
      const nextOpenings = project.proposedLayers.openings.filter(
        (o) => o.id !== target.id,
      );
      if (nextOpenings.length === project.proposedLayers.openings.length) {
        return null;
      }
      return {
        ...project,
        proposedLayers: {
          ...project.proposedLayers,
          openings: nextOpenings,
        },
      };
    }
    case "bath_fixture": {
      const nextFixtures = project.proposedLayers.bathFixtures.filter(
        (f) => f.id !== target.id,
      );
      if (nextFixtures.length === project.proposedLayers.bathFixtures.length) {
        return null;
      }
      return {
        ...project,
        proposedLayers: {
          ...project.proposedLayers,
          bathFixtures: nextFixtures,
        },
      };
    }
    case "post": {
      const nextPosts = project.existingConditions.structuralPosts.filter(
        (p) => p.id !== target.id,
      );
      if (nextPosts.length === project.existingConditions.structuralPosts.length) {
        return null;
      }
      return {
        ...project,
        existingConditions: {
          ...project.existingConditions,
          structuralPosts: nextPosts,
        },
      };
    }
    case "beam": {
      const nextBeams = project.existingConditions.structuralBeams.filter(
        (b) => b.id !== target.id,
      );
      if (nextBeams.length === project.existingConditions.structuralBeams.length) {
        return null;
      }
      return {
        ...project,
        existingConditions: {
          ...project.existingConditions,
          structuralBeams: nextBeams,
        },
      };
    }
    case "soffit": {
      const nextSoffits = project.existingConditions.hvacSoffits.filter(
        (s) => s.id !== target.id,
      );
      if (nextSoffits.length === project.existingConditions.hvacSoffits.length) {
        return null;
      }
      return {
        ...project,
        existingConditions: {
          ...project.existingConditions,
          hvacSoffits: nextSoffits,
        },
      };
    }
    case "electrical_panel": {
      if (project.existingConditions.utilities.mainElectricalPanel?.id !== target.id) {
        return null;
      }
      return {
        ...project,
        existingConditions: {
          ...project.existingConditions,
          utilities: {
            ...project.existingConditions.utilities,
            mainElectricalPanel: undefined,
          },
        },
      };
    }
    case "plumbing_stub": {
      const nextStubs = project.existingConditions.utilities.plumbingStubOuts.filter(
        (p) => p.id !== target.id,
      );
      if (
        nextStubs.length ===
        project.existingConditions.utilities.plumbingStubOuts.length
      ) {
        return null;
      }
      return {
        ...project,
        existingConditions: {
          ...project.existingConditions,
          utilities: {
            ...project.existingConditions.utilities,
            plumbingStubOuts: nextStubs,
          },
        },
      };
    }
    case "window_buck": {
      const nextBucks = project.existingConditions.windowBucks.filter(
        (wb) => wb.id !== target.id,
      );
      if (nextBucks.length === project.existingConditions.windowBucks.length) {
        return null;
      }
      return {
        ...project,
        existingConditions: {
          ...project.existingConditions,
          windowBucks: nextBucks,
        },
      };
    }
  }
}

export function editorReducer(state: EditorState, action: EditorAction): EditorState {
  switch (action.type) {
    case "SET_TOOL":
      return state.activeTool === action.tool
        ? state
        : { ...state, activeTool: action.tool };

    case "SELECT_ENTITY":
      return { ...state, selectedEntity: action.entity };

    case "SET_SNAP_STEP":
      return state.snapStepEighths === action.snapStepEighths
        ? state
        : { ...state, snapStepEighths: action.snapStepEighths };

    case "TOGGLE_ANCHOR_SNAP":
      return {
        ...state,
        anchorSnapEnabled:
          action.enabled !== undefined ? action.enabled : !state.anchorSnapEnabled,
      };

    case "SET_PHASE_FILTER":
      return state.activePhaseFilter === action.phase
        ? state
        : { ...state, activePhaseFilter: action.phase };

    case "UNDO": {
      if (state.past.length === 0) {
        return state;
      }
      const previous = state.past[state.past.length - 1]!;
      return {
        ...state,
        past: state.past.slice(0, -1),
        present: previous,
        future: [state.present, ...state.future],
        selectedEntity: sanitizeSelection(previous, state.selectedEntity),
      };
    }

    case "REDO": {
      if (state.future.length === 0) {
        return state;
      }
      const next = state.future[0]!;
      const combinedPast = [...state.past, state.present];
      const past =
        combinedPast.length > MAX_HISTORY_STEPS
          ? combinedPast.slice(combinedPast.length - MAX_HISTORY_STEPS)
          : combinedPast;

      return {
        ...state,
        past,
        present: next,
        future: state.future.slice(1),
        selectedEntity: sanitizeSelection(next, state.selectedEntity),
      };
    }

    case "LOAD_PROJECT":
      return {
        ...state,
        past: [],
        present: action.project,
        future: [],
        selectedEntity: null,
      };

    case "ADD_FRAMED_WALL": {
      if (
        action.wall.startPoint.x === action.wall.endPoint.x &&
        action.wall.startPoint.y === action.wall.endPoint.y
      ) {
        return state;
      }
      const prevWalls = state.present.proposedLayers.framedWalls;
      const nextWalls = splitWallsAtIntersections(prevWalls, action.wall);
      const nextOpenings = reconcileOpeningsAfterWallSplit(
        state.present.proposedLayers.openings,
        prevWalls,
        nextWalls,
      );
      const nextProject = withReconciledRooms({
        ...state.present,
        proposedLayers: {
          ...state.present.proposedLayers,
          framedWalls: nextWalls,
          openings: nextOpenings,
        },
      });
      return commitMutation(state, nextProject);
    }

    case "UPDATE_FRAMED_WALL": {
      const { items, updated } = updateItemById(
        state.present.proposedLayers.framedWalls,
        action.id,
        action.patch,
      );
      if (!updated) {
        return state;
      }
      const geometryChanged =
        action.patch.startPoint !== undefined ||
        action.patch.endPoint !== undefined ||
        action.patch.isFurringWall !== undefined;
      const updatedProject: BasementProject = {
        ...state.present,
        proposedLayers: {
          ...state.present.proposedLayers,
          framedWalls: items,
        },
      };
      return commitMutation(
        state,
        geometryChanged ? withReconciledRooms(updatedProject) : updatedProject,
      );
    }

    case "MOVE_FRAMED_WALL_ENDPOINT": {
      const targetWall = state.present.proposedLayers.framedWalls.find(
        (w) => w.id === action.id,
      );
      if (!targetWall) {
        return state;
      }

      const movedWall: FramedWall =
        action.endpoint === "start"
          ? { ...targetWall, startPoint: { ...action.point } }
          : { ...targetWall, endPoint: { ...action.point } };

      if (
        movedWall.startPoint.x === movedWall.endPoint.x &&
        movedWall.startPoint.y === movedWall.endPoint.y
      ) {
        return state;
      }

      const otherWalls = state.present.proposedLayers.framedWalls.filter(
        (w) => w.id !== action.id,
      );
      const nextWalls = splitWallsAtIntersections(otherWalls, movedWall);
      const nextOpenings = reconcileOpeningsAfterWallSplit(
        state.present.proposedLayers.openings,
        state.present.proposedLayers.framedWalls,
        nextWalls,
      );
      const nextProject = withReconciledRooms({
        ...state.present,
        proposedLayers: {
          ...state.present.proposedLayers,
          framedWalls: nextWalls,
          openings: nextOpenings,
        },
      });
      return commitMutation(state, nextProject);
    }

    case "DELETE_ENTITY": {
      const target = action.target ?? state.selectedEntity;
      if (!target) {
        return state;
      }
      const nextProject = deleteEntityFromProject(state.present, target);
      if (!nextProject) {
        return state;
      }
      const nextSelection =
        state.selectedEntity &&
        state.selectedEntity.kind === target.kind &&
        state.selectedEntity.id === target.id
          ? null
          : state.selectedEntity;
      return commitMutation(state, nextProject, nextSelection);
    }

    case "ADD_FOUNDATION_WALL": {
      const nextProject = withReconciledRooms({
        ...state.present,
        existingConditions: {
          ...state.present.existingConditions,
          foundationWalls: [
            ...state.present.existingConditions.foundationWalls,
            action.wall,
          ],
        },
      });
      return commitMutation(state, nextProject);
    }

    case "UPDATE_FOUNDATION_WALL": {
      const { items, updated } = updateItemById(
        state.present.existingConditions.foundationWalls,
        action.id,
        action.patch,
      );
      if (!updated) {
        return state;
      }
      const geometryChanged =
        action.patch.path !== undefined || action.patch.thicknessIn !== undefined;
      const updatedProject: BasementProject = {
        ...state.present,
        existingConditions: {
          ...state.present.existingConditions,
          foundationWalls: items,
        },
      };
      return commitMutation(
        state,
        geometryChanged ? withReconciledRooms(updatedProject) : updatedProject,
      );
    }

    case "ADD_OPENING":
      return commitMutation(state, {
        ...state.present,
        proposedLayers: {
          ...state.present.proposedLayers,
          openings: [...state.present.proposedLayers.openings, action.opening],
        },
      });

    case "UPDATE_OPENING": {
      const { items, updated } = updateItemById(
        state.present.proposedLayers.openings,
        action.id,
        action.patch,
      );
      if (!updated) {
        return state;
      }
      return commitMutation(state, {
        ...state.present,
        proposedLayers: {
          ...state.present.proposedLayers,
          openings: items,
        },
      });
    }

    case "ADD_BATH_FIXTURE":
      return commitMutation(state, {
        ...state.present,
        proposedLayers: {
          ...state.present.proposedLayers,
          bathFixtures: [...state.present.proposedLayers.bathFixtures, action.fixture],
        },
      });

    case "UPDATE_BATH_FIXTURE": {
      const { items, updated } = updateItemById(
        state.present.proposedLayers.bathFixtures,
        action.id,
        action.patch,
      );
      if (!updated) {
        return state;
      }
      return commitMutation(state, {
        ...state.present,
        proposedLayers: {
          ...state.present.proposedLayers,
          bathFixtures: items,
        },
      });
    }

    case "ROTATE_SELECTED": {
      if (!state.selectedEntity) {
        return state;
      }
      const delta = action.deltaDeg ?? 90;

      if (state.selectedEntity.kind === "bath_fixture") {
        const targetId = state.selectedEntity.id;
        let changed = false;
        const nextFixtures = state.present.proposedLayers.bathFixtures.map((fixture) => {
          if (fixture.id !== targetId) {
            return fixture;
          }
          changed = true;
          const nextDeg = ((fixture.rotationDeg + delta) % 360) as 0 | 90 | 180 | 270;
          return { ...fixture, rotationDeg: nextDeg };
        });
        if (!changed) {
          return state;
        }
        return commitMutation(state, {
          ...state.present,
          proposedLayers: {
            ...state.present.proposedLayers,
            bathFixtures: nextFixtures,
          },
        });
      }

      if (state.selectedEntity.kind === "opening") {
        const targetId = state.selectedEntity.id;
        let changed = false;
        const nextOpenings = state.present.proposedLayers.openings.map((opening) => {
          if (opening.id !== targetId) {
            return opening;
          }
          const rotated = rotateDoorOrientation(opening);
          if (rotated !== opening) {
            changed = true;
          }
          return rotated;
        });
        if (!changed) {
          return state;
        }
        return commitMutation(state, {
          ...state.present,
          proposedLayers: {
            ...state.present.proposedLayers,
            openings: nextOpenings,
          },
        });
      }

      return state;
    }

    case "ADD_POST":
      return commitMutation(state, {
        ...state.present,
        existingConditions: {
          ...state.present.existingConditions,
          structuralPosts: [
            ...state.present.existingConditions.structuralPosts,
            action.post,
          ],
        },
      });

    case "ADD_BEAM":
      return commitMutation(state, {
        ...state.present,
        existingConditions: {
          ...state.present.existingConditions,
          structuralBeams: [
            ...state.present.existingConditions.structuralBeams,
            action.beam,
          ],
        },
      });

    case "ADD_SOFFIT":
      return commitMutation(state, {
        ...state.present,
        existingConditions: {
          ...state.present.existingConditions,
          hvacSoffits: [...state.present.existingConditions.hvacSoffits, action.soffit],
        },
      });

    case "SET_ELECTRICAL_PANEL":
      return commitMutation(state, {
        ...state.present,
        existingConditions: {
          ...state.present.existingConditions,
          utilities: {
            ...state.present.existingConditions.utilities,
            mainElectricalPanel: action.panel,
          },
        },
      });

    case "ADD_PLUMBING_STUB":
      return commitMutation(state, {
        ...state.present,
        existingConditions: {
          ...state.present.existingConditions,
          utilities: {
            ...state.present.existingConditions.utilities,
            plumbingStubOuts: [
              ...state.present.existingConditions.utilities.plumbingStubOuts,
              action.stub,
            ],
          },
        },
      });

    case "ADD_WINDOW_BUCK":
      return commitMutation(state, {
        ...state.present,
        existingConditions: {
          ...state.present.existingConditions,
          windowBucks: [
            ...state.present.existingConditions.windowBucks,
            action.windowBuck,
          ],
        },
      });

    case "UPDATE_EXISTING_ENTITY": {
      switch (action.kind) {
        case "post": {
          const { items, updated } = updateItemById(
            state.present.existingConditions.structuralPosts,
            action.id,
            action.patch,
          );
          if (!updated) return state;
          return commitMutation(state, {
            ...state.present,
            existingConditions: {
              ...state.present.existingConditions,
              structuralPosts: items,
            },
          });
        }
        case "beam": {
          const { items, updated } = updateItemById(
            state.present.existingConditions.structuralBeams,
            action.id,
            action.patch,
          );
          if (!updated) return state;
          return commitMutation(state, {
            ...state.present,
            existingConditions: {
              ...state.present.existingConditions,
              structuralBeams: items,
            },
          });
        }
        case "soffit": {
          const { items, updated } = updateItemById(
            state.present.existingConditions.hvacSoffits,
            action.id,
            action.patch,
          );
          if (!updated) return state;
          return commitMutation(state, {
            ...state.present,
            existingConditions: {
              ...state.present.existingConditions,
              hvacSoffits: items,
            },
          });
        }
        case "electrical_panel": {
          const current = state.present.existingConditions.utilities.mainElectricalPanel;
          if (!current || current.id !== action.id) return state;
          return commitMutation(state, {
            ...state.present,
            existingConditions: {
              ...state.present.existingConditions,
              utilities: {
                ...state.present.existingConditions.utilities,
                mainElectricalPanel: { ...current, ...action.patch },
              },
            },
          });
        }
        case "plumbing_stub": {
          const { items, updated } = updateItemById(
            state.present.existingConditions.utilities.plumbingStubOuts,
            action.id,
            action.patch,
          );
          if (!updated) return state;
          return commitMutation(state, {
            ...state.present,
            existingConditions: {
              ...state.present.existingConditions,
              utilities: {
                ...state.present.existingConditions.utilities,
                plumbingStubOuts: items,
              },
            },
          });
        }
        case "window_buck": {
          const { items, updated } = updateItemById(
            state.present.existingConditions.windowBucks,
            action.id,
            action.patch,
          );
          if (!updated) return state;
          return commitMutation(state, {
            ...state.present,
            existingConditions: {
              ...state.present.existingConditions,
              windowBucks: items,
            },
          });
        }
      }
      return state;
    }

    case "UPDATE_ROOM": {
      const { items, updated } = updateItemById(
        state.present.proposedLayers.rooms,
        action.id,
        action.patch,
      );
      if (!updated) {
        return state;
      }
      return commitMutation(state, {
        ...state.present,
        proposedLayers: {
          ...state.present.proposedLayers,
          rooms: items,
        },
      });
    }

    case "UPDATE_METADATA":
      return commitMutation(state, {
        ...state.present,
        metadata: {
          ...state.present.metadata,
          ...action.patch,
        },
      });
  }
}
