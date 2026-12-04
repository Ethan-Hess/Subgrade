import { useCallback, useMemo, useReducer, useState } from "react";
import {
  COARSE_SNAP_EIGHTHS,
  CONSTRUCTION_PHASES,
  FINE_SNAP_EIGHTHS,
  formatArchitectural,
  reconcileRooms,
  type ConstructionPhase,
  type Point2D,
} from "@subgrade/geometry";
import { defaultRulePackRegistry, type RuleFinding } from "@subgrade/rule-engine";
import { UTAH_PRICE_BOOK, pack1DLumber, pack2DDrywallSheets } from "@subgrade/takeoff";
import { BasementCanvas, type FocusRequest } from "./components/BasementCanvas.js";
import { ProjectMenu } from "./components/ProjectMenu.js";
import { findEntityRefById } from "./components/PropertyInspector.js";
import { Sidebar } from "./components/Sidebar.js";
import { Toolbar } from "./components/Toolbar.js";
import { useAutosave } from "./persistence/useAutosave.js";
import {
  DEFAULT_FIXTURE_PRESET_ID,
  DEFAULT_OPENING_PRESET_ID,
} from "./presets/cadPresets.js";
import { SAMPLE_UTAH_PROJECT } from "./sampleProject.js";
import {
  createInitialEditorState,
  editorReducer,
} from "./state/editorReducer.js";
import { useKeyboardShortcuts } from "./state/useKeyboardShortcuts.js";

function createSeedEditorState() {
  const reconciledRooms = reconcileRooms(SAMPLE_UTAH_PROJECT);
  return createInitialEditorState({
    ...SAMPLE_UTAH_PROJECT,
    proposedLayers: {
      ...SAMPLE_UTAH_PROJECT.proposedLayers,
      rooms: reconciledRooms,
    },
  });
}

export function App() {
  const [state, dispatch] = useReducer(editorReducer, undefined, createSeedEditorState);
  const [cursor, setCursor] = useState<Point2D>({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [cancelDraftSignal, setCancelDraftSignal] = useState(0);
  const [openingPresetId, setOpeningPresetId] = useState(DEFAULT_OPENING_PRESET_ID);
  const [fixturePresetId, setFixturePresetId] = useState(DEFAULT_FIXTURE_PRESET_ID);
  const [importError, setImportError] = useState<string | null>(null);
  const [hoveredFinding, setHoveredFinding] = useState<RuleFinding | null>(null);
  const [focusRequest, setFocusRequest] = useState<FocusRequest | null>(null);

  const { status: autosaveStatus } = useAutosave({
    present: state.present,
    dispatch,
  });

  const handleCancelDraft = useCallback(() => {
    setCancelDraftSignal((n) => n + 1);
  }, []);

  const handleCursorMove = useCallback((point: Point2D) => {
    const qx = Math.round(point.x);
    const qy = Math.round(point.y);
    setCursor((prev) => (prev.x === qx && prev.y === qy ? prev : { x: qx, y: qy }));
  }, []);

  const handleZoomChange = useCallback((nextZoom: number) => {
    setZoom((prev) => (Math.abs(prev - nextZoom) < 0.0001 ? prev : nextZoom));
  }, []);

  useKeyboardShortcuts({
    dispatch,
    selectedEntity: state.selectedEntity,
    activeTool: state.activeTool,
    onCancelDraft: handleCancelDraft,
  });

  const compliance = useMemo(
    () => defaultRulePackRegistry.evaluate(state.present),
    [state.present],
  );

  const highlightedEntityIds = useMemo(
    () =>
      hoveredFinding
        ? hoveredFinding.entityIds
        : compliance.findings.flatMap((finding) => finding.entityIds),
    [compliance.findings, hoveredFinding],
  );

  const lumberPack = useMemo(
    () =>
      pack1DLumber(
        [
          { id: "s1", label: "Stud 1", lengthIn: 92.625 },
          { id: "s2", label: "Stud 2", lengthIn: 92.625 },
          { id: "s3", label: "Fireblock", lengthIn: 14.5 },
          { id: "s4", label: "Header", lengthIn: 38.5 },
        ],
        120,
      ),
    [],
  );

  const drywallPack = useMemo(
    () =>
      pack2DDrywallSheets([
        { id: "d1", label: "Living North Upper", widthIn: 96, heightIn: 48, moistureResistant: false },
        { id: "d2", label: "Living North Lower", widthIn: 72, heightIn: 48, moistureResistant: false },
        { id: "d3", label: "Bath Wet Wall", widthIn: 60, heightIn: 48, moistureResistant: true },
      ]),
    [],
  );

  const handleSelectFinding = useCallback(
    (finding: RuleFinding) => {
      const firstId = finding.entityIds[0];
      if (firstId) {
        const ref = findEntityRefById(state.present, firstId);
        if (ref) {
          dispatch({ type: "SELECT_ENTITY", entity: ref });
        }
      }
      if (finding.entityIds.length > 0 || finding.clearanceZone) {
        setFocusRequest((prev) => ({
          entityIds: finding.entityIds,
          clearanceZone: finding.clearanceZone,
          nonce: (prev?.nonce ?? 0) + 1,
        }));
      }
    },
    [state.present],
  );

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="brand">
          <strong>Subgrade</strong>
          <span className="muted">{state.present.metadata.address}</span>
        </div>

        <div className="controls">
          <ProjectMenu
            project={state.present}
            autosaveStatus={autosaveStatus}
            dispatch={dispatch}
            onImportError={setImportError}
          />

          <label className="control-group">
            <span>Phase</span>
            <select
              value={state.activePhaseFilter}
              onChange={(e) =>
                dispatch({
                  type: "SET_PHASE_FILTER",
                  phase: e.target.value as ConstructionPhase | "All",
                })
              }
            >
              <option value="All">All</option>
              {CONSTRUCTION_PHASES.map((phase) => (
                <option key={phase} value={phase}>
                  {phase}
                </option>
              ))}
            </select>
          </label>

          <div className="snap-toggle" role="group" aria-label="Grid Snap">
            <button
              type="button"
              className={state.snapStepEighths === COARSE_SNAP_EIGHTHS ? "active" : ""}
              onClick={() =>
                dispatch({ type: "SET_SNAP_STEP", snapStepEighths: COARSE_SNAP_EIGHTHS })
              }
            >
              Snap 1&quot;
            </button>
            <button
              type="button"
              className={state.snapStepEighths === FINE_SNAP_EIGHTHS ? "active" : ""}
              onClick={() =>
                dispatch({ type: "SET_SNAP_STEP", snapStepEighths: FINE_SNAP_EIGHTHS })
              }
            >
              Snap 1/4&quot;
            </button>
          </div>

          <div className="readout">
            <span>
              X: {formatArchitectural(cursor.x)} · Y: {formatArchitectural(cursor.y)}
            </span>
            <span>{Math.round(zoom * 100)}%</span>
          </div>
        </div>
      </header>

      {importError && (
        <div className="import-error-banner" role="alert">
          <span>{importError}</span>
          <button
            type="button"
            className="btn-secondary-sm"
            onClick={() => setImportError(null)}
          >
            Dismiss
          </button>
        </div>
      )}

      <main className="workspace">
        <Toolbar
          activeTool={state.activeTool}
          canUndo={state.past.length > 0}
          canRedo={state.future.length > 0}
          anchorSnapEnabled={state.anchorSnapEnabled}
          selectedEntity={state.selectedEntity}
          openingPresetId={openingPresetId}
          fixturePresetId={fixturePresetId}
          onSelectOpeningPreset={setOpeningPresetId}
          onSelectFixturePreset={setFixturePresetId}
          dispatch={dispatch}
        />
        <BasementCanvas
          project={state.present}
          activeTool={state.activeTool}
          selectedEntity={state.selectedEntity}
          activePhaseFilter={state.activePhaseFilter}
          snapStepEighths={state.snapStepEighths}
          anchorSnapEnabled={state.anchorSnapEnabled}
          openingPresetId={openingPresetId}
          fixturePresetId={fixturePresetId}
          highlightedEntityIds={highlightedEntityIds}
          findings={compliance.findings}
          hoveredFinding={hoveredFinding}
          focusRequest={focusRequest}
          cancelDraftSignal={cancelDraftSignal}
          dispatch={dispatch}
          onCursorMove={handleCursorMove}
          onZoomChange={handleZoomChange}
        />
        <Sidebar
          project={state.present}
          selectedEntity={state.selectedEntity}
          dispatch={dispatch}
          compliance={compliance}
          lumberPack={lumberPack}
          drywallPack={drywallPack}
          priceBook={UTAH_PRICE_BOOK}
          onSelectFinding={handleSelectFinding}
          onHoverFinding={setHoveredFinding}
        />
      </main>
    </div>
  );
}
