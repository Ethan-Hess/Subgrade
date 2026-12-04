import type { ReactNode } from "react";
import type { CadTool, EditorAction, SelectedEntityRef } from "../state/editorReducer.js";
import {
  Divider,
  IconBathFixture,
  IconBeam,
  IconButton,
  IconElectricalPanel,
  IconFoundation,
  IconMeasure,
  IconOpening,
  IconPan,
  IconPlumbingStub,
  IconPost,
  IconSelect,
  IconSoffit,
  IconTrash,
  IconWall,
  IconWindowBuck,
} from "../ui/index.js";

interface ToolbarProps {
  activeTool: CadTool;
  selectedEntity: SelectedEntityRef;
  dispatch: (action: EditorAction) => void;
}

interface ToolButtonDef {
  id: CadTool;
  label: string;
  shortcut?: string;
  icon: ReactNode;
}

const PRIMARY_TOOLS: readonly ToolButtonDef[] = [
  { id: "select", label: "Select", shortcut: "V", icon: <IconSelect /> },
  { id: "framed_wall", label: "Framed Wall", shortcut: "W", icon: <IconWall /> },
  { id: "foundation", label: "Foundation", shortcut: "F", icon: <IconFoundation /> },
  { id: "opening", label: "Opening", shortcut: "D", icon: <IconOpening /> },
  { id: "bath_fixture", label: "Bath Fixture", shortcut: "B", icon: <IconBathFixture /> },
  { id: "measure", label: "Measure", shortcut: "M", icon: <IconMeasure /> },
  { id: "pan", label: "Pan", shortcut: "H", icon: <IconPan /> },
];

const EXISTING_CONDITION_TOOLS: readonly ToolButtonDef[] = [
  { id: "post", label: "Structural Post", icon: <IconPost /> },
  { id: "beam", label: "Structural Beam", icon: <IconBeam /> },
  { id: "soffit", label: "HVAC Soffit", icon: <IconSoffit /> },
  { id: "electrical_panel", label: "Electrical Panel", icon: <IconElectricalPanel /> },
  { id: "plumbing_stub", label: "Plumbing Stub-Out", icon: <IconPlumbingStub /> },
  { id: "window_buck", label: "Window Buck", icon: <IconWindowBuck /> },
];

export function Toolbar({ activeTool, selectedEntity, dispatch }: ToolbarProps) {
  const renderToolButton = (tool: ToolButtonDef) => {
    const isActive = activeTool === tool.id;
    const tooltip = tool.shortcut ? `${tool.label} (${tool.shortcut})` : tool.label;
    return (
      <IconButton
        key={tool.id}
        active={isActive}
        aria-label={tooltip}
        title={tooltip}
        data-tool={tool.id}
        onClick={() => dispatch({ type: "SET_TOOL", tool: tool.id })}
      >
        {tool.icon}
      </IconButton>
    );
  };

  return (
    <aside className="cad-toolbar" role="toolbar" aria-label="CAD Drafting Tools">
      <div className="tool-rail-group" aria-label="Drafting Tools">
        <span className="tool-rail-heading">Draft</span>
        {PRIMARY_TOOLS.map(renderToolButton)}
      </div>

      <Divider />

      <div className="tool-rail-group" aria-label="Existing Condition Tools">
        <span className="tool-rail-heading">Exist</span>
        {EXISTING_CONDITION_TOOLS.map(renderToolButton)}
      </div>

      <div className="tool-rail-footer">
        <Divider />
        <IconButton
          className="tool-btn-danger"
          disabled={!selectedEntity}
          aria-label="Delete Selected (Delete)"
          title="Delete Selected (Delete / Backspace)"
          onClick={() => dispatch({ type: "DELETE_ENTITY" })}
        >
          <IconTrash />
        </IconButton>
      </div>
    </aside>
  );
}
