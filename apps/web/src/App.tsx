import { useCallback, useMemo, useReducer, useState } from "react";
import {
  COARSE_SNAP_EIGHTHS,
  CONSTRUCTION_PHASES,
  FINE_SNAP_EIGHTHS,
  formatArchitectural,
  reconcileRooms,
  type BasementProject,
  type ConstructionPhase,
  type Point2D,
} from "@subgrade/geometry";
import { defaultRulePackRegistry, type RuleFinding } from "@subgrade/rule-engine";
import { UTAH_PRICE_BOOK, pack1DLumber, pack2DDrywallSheets } from "@subgrade/takeoff";
import {
  BasementCanvas,
  type FocusRequest,
  type ZoomCommand,
} from "./components/BasementCanvas.js";
import { CommandPalette } from "./components/CommandPalette.js";
import { HelpPopover } from "./components/HelpPopover.js";
import { NewProjectDialog } from "./components/NewProjectDialog.js";
import { ProjectMenu, triggerProjectJsonExport } from "./components/ProjectMenu.js";
import { findEntityRefById } from "./components/PropertyInspector.js";
import { Sidebar } from "./components/Sidebar.js";
import { Toolbar } from "./components/Toolbar.js";
import { LayersPopover } from "./components/canvas/LayersPopover.js";
import { SelectionContextBar } from "./components/canvas/SelectionContextBar.js";
import {
  DEFAULT_CANVAS_VISIBILITY,
  type CanvasVisibility,
} from "./components/canvas/canvasVisibility.js";
import { ResizableSidebar } from "./components/sidebar/ResizableSidebar.js";
import { useTheme } from "./design-system/useTheme.js";
import { useAutosave } from "./persistence/useAutosave.js";
import {
  BATH_FIXTURE_PRESETS,
  DEFAULT_FIXTURE_PRESET_ID,
  DEFAULT_OPENING_PRESET_ID,
  OPENING_PRESETS,
} from "./presets/cadPresets.js";
import { SAMPLE_UTAH_PROJECT } from "./sampleProject.js";
import { createInitialEditorState, editorReducer } from "./state/editorReducer.js";
import { useKeyboardShortcuts } from "./state/useKeyboardShortcuts.js";
import {
  Button,
  FloatingBar,
  IconButton,
  IconFit,
  IconMagnet,
  IconMoon,
  IconRedo,
  IconSearch,
  IconSun,
  IconUndo,
  IconZoomIn,
  IconZoomOut,
  Kbd,
  SegmentedControl,
  Select,
  ToastProvider,
  useToast,
} from "./ui/index.js";
import { getToolGuidance } from "./utils/toolGuidance.js";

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

function AppContent() {
  const { theme, toggleTheme } = useTheme();
  const { pushToast } = useToast();
  const [state, dispatch] = useReducer(editorReducer, undefined, createSeedEditorState);
  const [cursor, setCursor] = useState<Point2D>({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [cancelDraftSignal, setCancelDraftSignal] = useState(0);
  const [openingPresetId, setOpeningPresetId] = useState(DEFAULT_OPENING_PRESET_ID);
  const [fixturePresetId, setFixturePresetId] = useState(DEFAULT_FIXTURE_PRESET_ID);
  const [importError, setImportError] = useState<string | null>(null);
  const [hoveredFinding, setHoveredFinding] = useState<RuleFinding | null>(null);
  const [focusRequest, setFocusRequest] = useState<FocusRequest | null>(null);
  const [zoomCommand, setZoomCommand] = useState<ZoomCommand | null>(null);
  const [isDrafting, setIsDrafting] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false);
  const [newProjectOpen, setNewProjectOpen] = useState(false);
  const [visibility, setVisibility] = useState<CanvasVisibility>(DEFAULT_CANVAS_VISIBILITY);

  const triggerZoom = useCallback((kind: ZoomCommand["kind"]) => {
    setZoomCommand((prev) => ({ kind, nonce: (prev?.nonce ?? 0) + 1 }));
  }, []);

  const guidance = useMemo(
    () => getToolGuidance(state.activeTool, isDrafting),
    [state.activeTool, isDrafting],
  );

  // 2 px/inch at scale=1 -> 4 ft = 48 in = 96 px at 100%
  const scaleBarFeet = zoom < 0.5 ? 8 : zoom > 1.8 ? 2 : 4;
  const scaleBarWidthPx = Math.round(scaleBarFeet * 12 * 2 * zoom);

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
    onOpenCommandPalette: () => setCommandPaletteOpen((o) => !o),
    onToggleHelp: () => setHelpOpen((o) => !o),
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

  const handleFocusEntityId = useCallback((entityId: string) => {
    setFocusRequest((prev) => ({
      entityIds: [entityId],
      nonce: (prev?.nonce ?? 0) + 1,
    }));
  }, []);

  const handleFocusRoom = useCallback(
    (roomId: string) => {
      dispatch({ type: "SELECT_ENTITY", entity: { kind: "room", id: roomId } });
      handleFocusEntityId(roomId);
    },
    [handleFocusEntityId],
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

  const handleCreateTemplateProject = useCallback(
    (nextProject: BasementProject, label: string) => {
      setImportError(null);
      dispatch({ type: "LOAD_PROJECT", project: nextProject });
      triggerZoom("fit");
      pushToast({
        title: `Created ${label}`,
        description: `${nextProject.proposedLayers.rooms.length} room(s) ready to edit.`,
        tone: "pass",
      });
    },
    [pushToast, triggerZoom],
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
            onOpenTemplates={() => setNewProjectOpen(true)}
          />

          <div className="topbar-history" role="group" aria-label="History">
            <IconButton
              size="sm"
              className="topbar-icon-btn"
              disabled={state.past.length === 0}
              aria-label="Undo"
              title="Undo (Cmd/Ctrl+Z)"
              onClick={() => dispatch({ type: "UNDO" })}
            >
              <IconUndo />
            </IconButton>
            <IconButton
              size="sm"
              className="topbar-icon-btn"
              disabled={state.future.length === 0}
              aria-label="Redo"
              title="Redo (Cmd/Ctrl+Shift+Z)"
              onClick={() => dispatch({ type: "REDO" })}
            >
              <IconRedo />
            </IconButton>
          </div>

          <label className="control-group" title="Filter canvas visibility by construction phase">
            <span>Phase</span>
            <Select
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
            </Select>
          </label>

          <Button
            variant="secondary"
            size="sm"
            aria-label="Command Palette"
            title="Open Command Palette (Cmd/Ctrl+K)"
            onClick={() => setCommandPaletteOpen(true)}
          >
            <IconSearch />
            <span>Commands</span>
            <Kbd>⌘K</Kbd>
          </Button>

          <Button
            variant={helpOpen ? "primary" : "ghost"}
            size="sm"
            aria-expanded={helpOpen}
            onClick={() => setHelpOpen((o) => !o)}
          >
            ? Guide
          </Button>

          <IconButton
            size="sm"
            className="topbar-icon-btn"
            aria-label={`Switch to ${theme === "light" ? "dark" : "light"} mode`}
            title={`Switch to ${theme === "light" ? "dark" : "light"} mode`}
            onClick={toggleTheme}
          >
            {theme === "light" ? <IconMoon /> : <IconSun />}
          </IconButton>
        </div>
      </header>

      {helpOpen && <HelpPopover onClose={() => setHelpOpen(false)} />}

      {importError && (
        <div className="import-error-banner" role="alert">
          <span>{importError}</span>
          <Button variant="secondary" size="sm" onClick={() => setImportError(null)}>
            Dismiss
          </Button>
        </div>
      )}

      <main className="workspace">
        <Toolbar
          activeTool={state.activeTool}
          selectedEntity={state.selectedEntity}
          dispatch={dispatch}
        />

        <div className="canvas-stage">
          {(state.activeTool === "opening" ||
            state.activeTool === "bath_fixture" ||
            state.selectedEntity !== null) && (
            <div className="canvas-floating-top">
              {(state.activeTool === "opening" || state.activeTool === "bath_fixture") && (
                <FloatingBar>
                  {state.activeTool === "opening" ? (
                    <>
                      <span className="floating-bar-label">Opening Preset</span>
                      <Select
                        aria-label="Opening Preset"
                        value={openingPresetId}
                        onChange={(e) => setOpeningPresetId(e.target.value)}
                      >
                        {OPENING_PRESETS.map((preset) => (
                          <option key={preset.id} value={preset.id}>
                            {preset.label}
                          </option>
                        ))}
                      </Select>
                    </>
                  ) : (
                    <>
                      <span className="floating-bar-label">Fixture Preset</span>
                      <Select
                        aria-label="Fixture Preset"
                        value={fixturePresetId}
                        onChange={(e) => setFixturePresetId(e.target.value)}
                      >
                        {BATH_FIXTURE_PRESETS.map((preset) => (
                          <option key={preset.id} value={preset.id}>
                            {preset.label}
                          </option>
                        ))}
                      </Select>
                    </>
                  )}
                </FloatingBar>
              )}

              {state.selectedEntity !== null && (
                <SelectionContextBar
                  project={state.present}
                  selectedEntity={state.selectedEntity}
                  dispatch={dispatch}
                  onFocusEntity={handleFocusEntityId}
                />
              )}
            </div>
          )}

          <div className="canvas-top-right-hud">
            <LayersPopover visibility={visibility} onChange={setVisibility} />
          </div>

          <BasementCanvas
            project={state.present}
            theme={theme}
            activeTool={state.activeTool}
            selectedEntity={state.selectedEntity}
            activePhaseFilter={state.activePhaseFilter}
            snapStepEighths={state.snapStepEighths}
            anchorSnapEnabled={state.anchorSnapEnabled}
            openingPresetId={openingPresetId}
            fixturePresetId={fixturePresetId}
            visibility={visibility}
            highlightedEntityIds={highlightedEntityIds}
            findings={compliance.findings}
            hoveredFinding={hoveredFinding}
            focusRequest={focusRequest}
            zoomCommand={zoomCommand}
            cancelDraftSignal={cancelDraftSignal}
            dispatch={dispatch}
            onCursorMove={handleCursorMove}
            onZoomChange={handleZoomChange}
            onDraftingChange={setIsDrafting}
          />

          <div className="canvas-scale-bar tabular-nums" aria-hidden="true">
            <div className="scale-bar-line" style={{ width: `${scaleBarWidthPx}px` }} />
            <span>{scaleBarFeet}&apos;-0&quot;</span>
          </div>

          <div className="canvas-prompt-strip" role="status" aria-live="polite">
            <strong>{guidance.title}:</strong>
            <span>{guidance.hint}</span>
          </div>

          <div className="canvas-zoom-hud">
            <FloatingBar>
              <IconButton
                size="sm"
                aria-label="Zoom Out"
                title="Zoom Out"
                onClick={() => triggerZoom("out")}
              >
                <IconZoomOut />
              </IconButton>
              <Button
                variant="ghost"
                size="sm"
                className="zoom-reset-btn tabular-nums"
                title="Reset Zoom to 100%"
                onClick={() => triggerZoom("reset")}
              >
                {Math.round(zoom * 100)}%
              </Button>
              <IconButton
                size="sm"
                aria-label="Zoom In"
                title="Zoom In"
                onClick={() => triggerZoom("in")}
              >
                <IconZoomIn />
              </IconButton>
              <IconButton
                size="sm"
                aria-label="Fit Plan to Screen"
                title="Fit Plan to Screen"
                onClick={() => triggerZoom("fit")}
              >
                <IconFit />
              </IconButton>
            </FloatingBar>
          </div>
        </div>

        <ResizableSidebar>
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
        </ResizableSidebar>
      </main>

      <footer className="statusbar">
        <div className="statusbar-left">
          <SegmentedControl
            ariaLabel="Grid Snap"
            value={state.snapStepEighths === FINE_SNAP_EIGHTHS ? "fine" : "coarse"}
            onChange={(val) =>
              dispatch({
                type: "SET_SNAP_STEP",
                snapStepEighths: val === "fine" ? FINE_SNAP_EIGHTHS : COARSE_SNAP_EIGHTHS,
              })
            }
            options={[
              { value: "coarse", label: 'Snap 1"' },
              { value: "fine", label: 'Snap 1/4"' },
            ]}
          />

          <IconButton
            size="sm"
            active={state.anchorSnapEnabled}
            aria-label="Toggle Anchor Snapping"
            title="Toggle Endpoint / Midpoint / Face Snapping"
            onClick={() => dispatch({ type: "TOGGLE_ANCHOR_SNAP" })}
          >
            <IconMagnet />
          </IconButton>
          <span className="statusbar-hint">
            {state.anchorSnapEnabled ? "Anchors On" : "Anchors Off"}
          </span>
        </div>

        <div className="readout">
          <span>
            X: {formatArchitectural(cursor.x)} · Y: {formatArchitectural(cursor.y)}
          </span>
          <span>{Math.round(zoom * 100)}%</span>
        </div>
      </footer>

      <CommandPalette
        open={commandPaletteOpen}
        onClose={() => setCommandPaletteOpen(false)}
        project={state.present}
        findings={compliance.findings}
        snapStepEighths={state.snapStepEighths}
        anchorSnapEnabled={state.anchorSnapEnabled}
        theme={theme}
        dispatch={dispatch}
        onSelectFinding={handleSelectFinding}
        onFocusRoom={handleFocusRoom}
        onToggleTheme={toggleTheme}
        onOpenNewProject={() => setNewProjectOpen(true)}
        onExportJson={() => {
          const filename = triggerProjectJsonExport(state.present);
          pushToast({ title: "Exported Project", description: filename, tone: "pass" });
        }}
        onTriggerFit={() => triggerZoom("fit")}
      />

      <NewProjectDialog
        open={newProjectOpen}
        onClose={() => setNewProjectOpen(false)}
        onCreateProject={handleCreateTemplateProject}
      />
    </div>
  );
}

export function App() {
  return (
    <ToastProvider>
      <AppContent />
    </ToastProvider>
  );
}
