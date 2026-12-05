import { useEffect, useState, type ReactNode } from "react";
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
  Kbd,
  ListRowButton,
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
  description: string;
  icon: ReactNode;
}

const PRIMARY_TOOLS: readonly ToolButtonDef[] = [
  {
    id: "select",
    label: "Select",
    shortcut: "V",
    description: "Select, move, or resize elements",
    icon: <IconSelect />,
  },
  {
    id: "framed_wall",
    label: "Framed Wall",
    shortcut: "W",
    description: "Draw proposed interior 2x4 / 2x6 walls",
    icon: <IconWall />,
  },
  {
    id: "foundation",
    label: "Foundation",
    shortcut: "F",
    description: "Trace existing concrete perimeter",
    icon: <IconFoundation />,
  },
  {
    id: "opening",
    label: "Door / Window",
    shortcut: "D",
    description: "Place interior doors or egress windows",
    icon: <IconOpening />,
  },
  {
    id: "bath_fixture",
    label: "Bath Fixture",
    shortcut: "B",
    description: "Place toilet, vanity, shower, or tub",
    icon: <IconBathFixture />,
  },
  {
    id: "measure",
    label: "Measure",
    shortcut: "M",
    description: "Measure exact distance in ft-in",
    icon: <IconMeasure />,
  },
  {
    id: "pan",
    label: "Pan",
    shortcut: "H",
    description: "Drag to pan (or use 2-finger scroll)",
    icon: <IconPan />,
  },
];

const EXISTING_CONDITION_TOOLS: readonly ToolButtonDef[] = [
  {
    id: "post",
    label: "Post",
    description: "Mark existing structural column/post",
    icon: <IconPost />,
  },
  {
    id: "beam",
    label: "Beam",
    description: "Mark existing overhead flush/drop beam",
    icon: <IconBeam />,
  },
  {
    id: "soffit",
    label: "HVAC Soffit",
    description: "Mark low-clearance ductwork soffit",
    icon: <IconSoffit />,
  },
  {
    id: "electrical_panel",
    label: "Elec Panel",
    description: "Mark main breaker panel (NEC clearance)",
    icon: <IconElectricalPanel />,
  },
  {
    id: "plumbing_stub",
    label: "Plumbing Stub",
    description: "Mark rough-in drain or supply stub",
    icon: <IconPlumbingStub />,
  },
  {
    id: "window_buck",
    label: "Window Buck",
    description: "Mark existing foundation window opening",
    icon: <IconWindowBuck />,
  },
];

export function Toolbar({ activeTool, selectedEntity, dispatch }: ToolbarProps) {
  const [collapsed, setCollapsed] = useState(() =>
    typeof window !== "undefined" ? window.innerWidth <= 1180 : false,
  );
  const [userPinned, setUserPinned] = useState(false);

  useEffect(() => {
    if (userPinned) return;
    const onResize = () => setCollapsed(window.innerWidth <= 1180);
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [userPinned]);

  const renderToolButton = (tool: ToolButtonDef) => {
    const isActive = activeTool === tool.id;
    const tooltip = tool.shortcut
      ? `${tool.label} (${tool.shortcut}) — ${tool.description}`
      : `${tool.label} — ${tool.description}`;
    return (
      <ListRowButton
        key={tool.id}
        active={isActive}
        className="palette-tool-btn"
        aria-pressed={isActive}
        aria-label={tool.shortcut ? `${tool.label} (${tool.shortcut})` : tool.label}
        title={tooltip}
        data-tool={tool.id}
        onClick={() => dispatch({ type: "SET_TOOL", tool: tool.id })}
      >
        <span className="palette-tool-icon">{tool.icon}</span>
        {!collapsed && (
          <>
            <span className="palette-tool-label">{tool.label}</span>
            {tool.shortcut && <Kbd>{tool.shortcut}</Kbd>}
          </>
        )}
      </ListRowButton>
    );
  };

  return (
    <aside
      className={`cad-toolbar ${collapsed ? "is-collapsed" : "is-expanded"}`}
      role="toolbar"
      aria-label="CAD Drafting Tools"
    >
      <div className="palette-header">
        {!collapsed && <span className="palette-title">Tools</span>}
        <IconButton
          size="sm"
          className="palette-collapse-btn"
          aria-label={collapsed ? "Expand tool labels" : "Collapse tool labels"}
          title={collapsed ? "Expand tool labels" : "Collapse to icon rail"}
          onClick={() => {
            setUserPinned(true);
            setCollapsed((c) => !c);
          }}
        >
          {collapsed ? "»" : "«"}
        </IconButton>
      </div>

      <div className="tool-rail-group" aria-label="Draw Proposed">
        <span className="tool-rail-heading">{collapsed ? "Draw" : "Draw Proposed"}</span>
        {PRIMARY_TOOLS.map(renderToolButton)}
      </div>

      <Divider />

      <div className="tool-rail-group" aria-label="Existing Site">
        <span className="tool-rail-heading">{collapsed ? "Site" : "Existing Site"}</span>
        {EXISTING_CONDITION_TOOLS.map(renderToolButton)}
      </div>

      <div className="tool-rail-footer">
        <Divider />
        <ListRowButton
          className="palette-tool-btn tool-btn-danger"
          disabled={!selectedEntity}
          aria-label="Delete Selected (Delete)"
          title="Delete Selected (Delete / Backspace)"
          onClick={() => dispatch({ type: "DELETE_ENTITY" })}
        >
          <span className="palette-tool-icon">
            <IconTrash />
          </span>
          {!collapsed && (
            <>
              <span className="palette-tool-label">Delete</span>
              <Kbd>Del</Kbd>
            </>
          )}
        </ListRowButton>
      </div>
    </aside>
  );
}
