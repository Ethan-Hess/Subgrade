import type { BasementProject } from "@subgrade/geometry";
import type { EditorAction } from "../../state/editorReducer.js";
import {
  Kbd,
  ListRowButton,
  NumericField,
  PanelSection,
  Stack,
  TextField,
} from "../../ui/index.js";

interface ProjectMetadataInspectorProps {
  project: BasementProject;
  dispatch: (action: EditorAction) => void;
}

export function ProjectMetadataInspector({
  project,
  dispatch,
}: ProjectMetadataInspectorProps) {
  return (
    <div className="inspector-body" data-sg-component="project-metadata-inspector">
      <PanelSection title="Project Metadata">
        <Stack gap={2}>
          <TextField
            id="meta-name"
            label="Project Name"
            value={project.metadata.name}
            onChange={(name) => dispatch({ type: "UPDATE_METADATA", patch: { name } })}
          />
          <TextField
            id="meta-address"
            label="Address"
            value={project.metadata.address}
            onChange={(address) =>
              dispatch({ type: "UPDATE_METADATA", patch: { address } })
            }
          />
          <TextField
            id="meta-jurisdiction"
            label="Jurisdiction"
            value={project.metadata.jurisdiction}
            onChange={(jurisdiction) =>
              dispatch({ type: "UPDATE_METADATA", patch: { jurisdiction } })
            }
          />
          <NumericField
            id="meta-ceiling"
            label="Default Ceiling (in)"
            min={60}
            step={1}
            value={project.metadata.defaultCeilingHeightIn}
            onCommit={(val) =>
              dispatch({
                type: "UPDATE_METADATA",
                patch: { defaultCeilingHeightIn: val },
              })
            }
          />
        </Stack>
      </PanelSection>

      <PanelSection title={`Resolved Rooms (${project.proposedLayers.rooms.length})`}>
        {project.proposedLayers.rooms.length === 0 ? (
          <p className="muted">Draw a closed wall loop to detect rooms automatically.</p>
        ) : (
          <ul className="room-quick-list">
            {project.proposedLayers.rooms.map((room) => (
              <li key={room.id}>
                <ListRowButton
                  className="room-quick-btn"
                  onClick={() =>
                    dispatch({
                      type: "SELECT_ENTITY",
                      entity: { kind: "room", id: room.id },
                    })
                  }
                >
                  <strong>{room.name}</strong>
                  <span className="muted tabular-nums">
                    {room.targetUse} ·{" "}
                    {room.areaSqFt ? `${Math.round(room.areaSqFt)} sq ft` : "open"} ·{" "}
                    {room.finishedCeilingHeightIn}&quot; · {room.phase}
                  </span>
                </ListRowButton>
              </li>
            ))}
          </ul>
        )}
      </PanelSection>

      <PanelSection title="Quick Shortcuts">
        <div className="shortcut-grid">
          <div className="shortcut-item"><span>Select</span><Kbd>V</Kbd></div>
          <div className="shortcut-item"><span>Framed Wall</span><Kbd>W</Kbd></div>
          <div className="shortcut-item"><span>Foundation</span><Kbd>F</Kbd></div>
          <div className="shortcut-item"><span>Opening</span><Kbd>D</Kbd></div>
          <div className="shortcut-item"><span>Bath Fixture</span><Kbd>B</Kbd></div>
          <div className="shortcut-item"><span>Measure</span><Kbd>M</Kbd></div>
          <div className="shortcut-item"><span>Pan</span><Kbd>H</Kbd></div>
          <div className="shortcut-item"><span>Cancel</span><Kbd>Esc</Kbd></div>
        </div>
      </PanelSection>
    </div>
  );
}
