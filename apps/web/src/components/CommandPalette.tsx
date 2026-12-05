import { useEffect, useMemo, useState } from "react";
import {
  COARSE_SNAP_EIGHTHS,
  FINE_SNAP_EIGHTHS,
  type BasementProject,
  type EighthInches,
} from "@subgrade/geometry";
import type { RuleFinding } from "@subgrade/rule-engine";
import type { ThemeMode } from "../design-system/tokens.js";
import type { CadTool, EditorAction } from "../state/editorReducer.js";
import { Badge, Dialog, EmptyState, Kbd, ListRowButton, TextField } from "../ui/index.js";

export interface CommandPaletteItem {
  id: string;
  category: "Tool" | "Room" | "Compliance" | "View" | "Project";
  label: string;
  shortcut?: string;
  badge?: string;
  run: () => void;
}

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  project: BasementProject;
  findings: readonly RuleFinding[];
  snapStepEighths: EighthInches;
  anchorSnapEnabled: boolean;
  theme: ThemeMode;
  dispatch: (action: EditorAction) => void;
  onSelectFinding: (finding: RuleFinding) => void;
  onFocusRoom: (roomId: string) => void;
  onToggleTheme: () => void;
  onOpenNewProject: () => void;
  onExportJson: () => void;
  onTriggerFit: () => void;
}

const TOOL_COMMANDS: Array<{ id: CadTool; label: string; shortcut?: string }> = [
  { id: "select", label: "Select & Move Tool", shortcut: "V" },
  { id: "framed_wall", label: "Draw Framed Wall", shortcut: "W" },
  { id: "foundation", label: "Trace Foundation Wall", shortcut: "F" },
  { id: "opening", label: "Place Door / Egress Window", shortcut: "D" },
  { id: "bath_fixture", label: "Place Bath Fixture", shortcut: "B" },
  { id: "measure", label: "Measure Distance", shortcut: "M" },
  { id: "pan", label: "Pan Canvas", shortcut: "H" },
  { id: "post", label: "Place Structural Post" },
  { id: "beam", label: "Place Structural Beam" },
  { id: "soffit", label: "Place HVAC Soffit" },
  { id: "electrical_panel", label: "Place Electrical Panel" },
  { id: "plumbing_stub", label: "Place Plumbing Stub-Out" },
  { id: "window_buck", label: "Place Existing Window Buck" },
];

export function CommandPalette({
  open,
  onClose,
  project,
  findings,
  snapStepEighths,
  anchorSnapEnabled,
  theme,
  dispatch,
  onSelectFinding,
  onFocusRoom,
  onToggleTheme,
  onOpenNewProject,
  onExportJson,
  onTriggerFit,
}: CommandPaletteProps) {
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    if (open) {
      setQuery("");
      setActiveIndex(0);
    }
  }, [open]);

  const allItems = useMemo<CommandPaletteItem[]>(() => {
    const items: CommandPaletteItem[] = [];

    for (const tool of TOOL_COMMANDS) {
      items.push({
        id: `tool-${tool.id}`,
        category: "Tool",
        label: tool.label,
        shortcut: tool.shortcut,
        run: () => dispatch({ type: "SET_TOOL", tool: tool.id }),
      });
    }

    for (const room of project.proposedLayers.rooms) {
      items.push({
        id: `room-${room.id}`,
        category: "Room",
        label: `Focus ${room.name} (${room.targetUse})`,
        badge: room.areaSqFt ? `${Math.round(room.areaSqFt)} sq ft` : undefined,
        run: () => onFocusRoom(room.id),
      });
    }

    findings.forEach((finding, idx) => {
      items.push({
        id: `finding-${finding.ruleId}-${idx}`,
        category: "Compliance",
        label: `${finding.codeReference}: ${finding.message}`,
        badge: finding.severity.toUpperCase(),
        run: () => onSelectFinding(finding),
      });
    });

    items.push(
      {
        id: "view-fit",
        category: "View",
        label: "Fit Plan to Screen",
        run: onTriggerFit,
      },
      {
        id: "view-snap-step",
        category: "View",
        label:
          snapStepEighths === COARSE_SNAP_EIGHTHS
            ? 'Switch Grid Snap to 1/4"'
            : 'Switch Grid Snap to 1"',
        run: () =>
          dispatch({
            type: "SET_SNAP_STEP",
            snapStepEighths:
              snapStepEighths === COARSE_SNAP_EIGHTHS
                ? FINE_SNAP_EIGHTHS
                : COARSE_SNAP_EIGHTHS,
          }),
      },
      {
        id: "view-anchor-snap",
        category: "View",
        label: anchorSnapEnabled ? "Disable Anchor Snapping" : "Enable Anchor Snapping",
        run: () => dispatch({ type: "TOGGLE_ANCHOR_SNAP" }),
      },
      {
        id: "view-theme",
        category: "View",
        label: `Switch to ${theme === "light" ? "Dark" : "Light"} Mode`,
        run: onToggleTheme,
      },
      {
        id: "project-new",
        category: "Project",
        label: "New Project / Starter Template…",
        run: onOpenNewProject,
      },
      {
        id: "project-export",
        category: "Project",
        label: "Export .subgrade.json",
        run: onExportJson,
      },
    );

    return items;
  }, [
    anchorSnapEnabled,
    dispatch,
    findings,
    onExportJson,
    onFocusRoom,
    onOpenNewProject,
    onSelectFinding,
    onToggleTheme,
    onTriggerFit,
    project.proposedLayers.rooms,
    snapStepEighths,
    theme,
  ]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return allItems.slice(0, 14);
    return allItems
      .filter(
        (item) =>
          item.label.toLowerCase().includes(q) ||
          item.category.toLowerCase().includes(q),
      )
      .slice(0, 16);
  }, [allItems, query]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  const runItem = (item: CommandPaletteItem | undefined) => {
    if (!item) return;
    onClose();
    item.run();
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Command Palette"
      description="Jump to any CAD tool, room, compliance issue, or project action."
      size="md"
    >
      <div
        data-sg-component="command-palette"
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") {
            e.preventDefault();
            setActiveIndex((idx) =>
              filtered.length === 0 ? 0 : (idx + 1) % filtered.length,
            );
          } else if (e.key === "ArrowUp") {
            e.preventDefault();
            setActiveIndex((idx) =>
              filtered.length === 0 ? 0 : (idx - 1 + filtered.length) % filtered.length,
            );
          } else if (e.key === "Enter") {
            e.preventDefault();
            runItem(filtered[activeIndex]);
          }
        }}
      >
        <TextField
          id="command-palette-search"
          label="Search commands"
          placeholder="Type a tool, room, IRC code, or action…"
          value={query}
          data-autofocus="true"
          onChange={setQuery}
        />

        {filtered.length === 0 ? (
          <div style={{ marginTop: "12px" }}>
            <EmptyState
              title="No matching commands"
              description="Try searching for Framed Wall, Bathroom, R305.1, or Export."
            />
          </div>
        ) : (
          <ul className="command-palette-list" aria-label="Matching commands">
            {filtered.map((item, idx) => (
              <li key={item.id}>
                <ListRowButton
                  active={idx === activeIndex}
                  className="command-palette-row"
                  onClick={() => runItem(item)}
                >
                  <span className="command-palette-row-main">
                    <span className="command-palette-category">{item.category}</span>
                    <span className="command-palette-label">{item.label}</span>
                  </span>
                  {item.badge && <Badge tone="neutral">{item.badge}</Badge>}
                  {item.shortcut && <Kbd>{item.shortcut}</Kbd>}
                </ListRowButton>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Dialog>
  );
}
