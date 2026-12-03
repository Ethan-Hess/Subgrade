import {
  BATH_FIXTURE_PRESETS,
  OPENING_PRESETS,
} from "../presets/cadPresets.js";
import type { CadTool, EditorAction, SelectedEntityRef } from "../state/editorReducer.js";

interface ToolbarProps {
  activeTool: CadTool;
  canUndo: boolean;
  canRedo: boolean;
  anchorSnapEnabled: boolean;
  selectedEntity: SelectedEntityRef;
  openingPresetId: string;
  fixturePresetId: string;
  onSelectOpeningPreset: (presetId: string) => void;
  onSelectFixturePreset: (presetId: string) => void;
  dispatch: (action: EditorAction) => void;
}

interface ToolButtonDef {
  id: CadTool;
  label: string;
  shortcut?: string;
  shortTag: string;
}

const PRIMARY_TOOLS: readonly ToolButtonDef[] = [
  { id: "select", label: "Select", shortcut: "V", shortTag: "Sel" },
  { id: "framed_wall", label: "Framed Wall", shortcut: "W", shortTag: "Wall" },
  { id: "foundation", label: "Foundation", shortcut: "F", shortTag: "Fnd" },
  { id: "opening", label: "Opening", shortcut: "D", shortTag: "Door" },
  { id: "bath_fixture", label: "Bath Fixture", shortcut: "B", shortTag: "Bath" },
  { id: "measure", label: "Measure", shortcut: "M", shortTag: "Meas" },
  { id: "pan", label: "Pan", shortcut: "H", shortTag: "Pan" },
];

const EXISTING_CONDITION_TOOLS: readonly ToolButtonDef[] = [
  { id: "post", label: "Structural Post", shortTag: "Post" },
  { id: "beam", label: "Structural Beam", shortTag: "Beam" },
  { id: "soffit", label: "HVAC Soffit", shortTag: "Soffit" },
  { id: "electrical_panel", label: "Electrical Panel", shortTag: "Panel" },
  { id: "plumbing_stub", label: "Plumbing Stub-Out", shortTag: "Stub" },
  { id: "window_buck", label: "Window Buck", shortTag: "Buck" },
];

export function Toolbar({
  activeTool,
  canUndo,
  canRedo,
  anchorSnapEnabled,
  selectedEntity,
  openingPresetId,
  fixturePresetId,
  onSelectOpeningPreset,
  onSelectFixturePreset,
  dispatch,
}: ToolbarProps) {
  const renderToolButton = (tool: ToolButtonDef) => {
    const isActive = activeTool === tool.id;
    const tooltip = tool.shortcut ? `${tool.label} (${tool.shortcut})` : tool.label;
    return (
      <button
        key={tool.id}
        type="button"
        className={`tool-btn ${isActive ? "active" : ""}`}
        aria-pressed={isActive}
        aria-label={tooltip}
        title={tooltip}
        data-tool={tool.id}
        onClick={() => dispatch({ type: "SET_TOOL", tool: tool.id })}
      >
        <span className="tool-tag">{tool.shortTag}</span>
        <span className="tool-label">{tool.label}</span>
        {tool.shortcut && <kbd className="tool-kbd">{tool.shortcut}</kbd>}
      </button>
    );
  };

  return (
    <aside className="cad-toolbar" role="toolbar" aria-label="CAD Drafting Tools">
      <div className="tool-section">
        <span className="tool-section-title">Draft</span>
        <div className="tool-list">{PRIMARY_TOOLS.map(renderToolButton)}</div>
      </div>

      <div className="tool-section">
        <span className="tool-section-title">Existing</span>
        <div className="tool-list">{EXISTING_CONDITION_TOOLS.map(renderToolButton)}</div>
      </div>

      {activeTool === "opening" && (
        <div className="tool-section">
          <span className="tool-section-title">Opening Preset</span>
          <select
            className="tool-select-input"
            aria-label="Opening Preset"
            value={openingPresetId}
            onChange={(e) => onSelectOpeningPreset(e.target.value)}
          >
            {OPENING_PRESETS.map((preset) => (
              <option key={preset.id} value={preset.id}>
                {preset.label}
              </option>
            ))}
          </select>
        </div>
      )}

      {activeTool === "bath_fixture" && (
        <div className="tool-section">
          <span className="tool-section-title">Fixture Preset</span>
          <select
            className="tool-select-input"
            aria-label="Fixture Preset"
            value={fixturePresetId}
            onChange={(e) => onSelectFixturePreset(e.target.value)}
          >
            {BATH_FIXTURE_PRESETS.map((preset) => (
              <option key={preset.id} value={preset.id}>
                {preset.label}
              </option>
            ))}
          </select>
        </div>
      )}

      <div className="tool-section">
        <span className="tool-section-title">Actions</span>
        <div className="tool-list">
          <button
            type="button"
            className="tool-btn"
            disabled={!canUndo}
            title="Undo (Cmd/Ctrl+Z)"
            onClick={() => dispatch({ type: "UNDO" })}
          >
            <span className="tool-tag">Undo</span>
            <span className="tool-label">Undo</span>
          </button>
          <button
            type="button"
            className="tool-btn"
            disabled={!canRedo}
            title="Redo (Cmd/Ctrl+Shift+Z)"
            onClick={() => dispatch({ type: "REDO" })}
          >
            <span className="tool-tag">Redo</span>
            <span className="tool-label">Redo</span>
          </button>
          <button
            type="button"
            className={`tool-btn ${anchorSnapEnabled ? "active" : ""}`}
            aria-pressed={anchorSnapEnabled}
            title="Toggle Endpoint / Midpoint / Face Snapping"
            onClick={() => dispatch({ type: "TOGGLE_ANCHOR_SNAP" })}
          >
            <span className="tool-tag">Snap</span>
            <span className="tool-label">Anchors</span>
          </button>
          <button
            type="button"
            className="tool-btn tool-btn-danger"
            disabled={!selectedEntity}
            title="Delete Selected (Delete / Backspace)"
            onClick={() => dispatch({ type: "DELETE_ENTITY" })}
          >
            <span className="tool-tag">Del</span>
            <span className="tool-label">Delete</span>
          </button>
        </div>
      </div>
    </aside>
  );
}
