import {
  CONSTRUCTION_PHASES,
  segmentLengthEighths,
  type ConstructionPhase,
} from "@subgrade/geometry";
import {
  ArchitecturalLengthField,
  Button,
  CheckboxField,
  NumericField,
  SelectField,
  Stack,
} from "../../ui/index.js";
import { computeResizedWallEndPoint, type InspectorSectionProps } from "./types.js";

export function FramedWallInspector({
  project,
  entityId,
  dispatch,
}: InspectorSectionProps) {
  const wall = project.proposedLayers.framedWalls.find((w) => w.id === entityId);
  if (!wall) return null;

  const lengthEighths = Math.round(segmentLengthEighths(wall.startPoint, wall.endPoint));

  return (
    <div className="inspector-body" data-sg-component="framed-wall-inspector">
      <div className="panel-header">
        <h2>Framed Wall ({wall.id})</h2>
        <Button variant="danger" size="sm" onClick={() => dispatch({ type: "DELETE_ENTITY" })}>
          Delete
        </Button>
      </div>

      <Stack gap={2}>
        <ArchitecturalLengthField
          id="wall-length"
          label="Length"
          entityKey={wall.id}
          valueEighths={lengthEighths}
          onCommitEighths={(parsed) =>
            dispatch({
              type: "MOVE_FRAMED_WALL_ENDPOINT",
              id: wall.id,
              endpoint: "end",
              point: computeResizedWallEndPoint(wall, parsed),
            })
          }
        />

        <SelectField
          id="wall-stud-size"
          label="Stud Size"
          value={wall.studSize}
          onChange={(e) =>
            dispatch({
              type: "UPDATE_FRAMED_WALL",
              id: wall.id,
              patch: { studSize: e.target.value as "2x4" | "2x6" },
            })
          }
        >
          <option value="2x4">2x4 (3.5&quot;)</option>
          <option value="2x6">2x6 (5.5&quot;)</option>
        </SelectField>

        <SelectField
          id="wall-stud-spacing"
          label="Stud Spacing"
          value={wall.studSpacingIn}
          onChange={(e) =>
            dispatch({
              type: "UPDATE_FRAMED_WALL",
              id: wall.id,
              patch: { studSpacingIn: Number(e.target.value) as 16 | 24 },
            })
          }
        >
          <option value={16}>16&quot; OC</option>
          <option value={24}>24&quot; OC</option>
        </SelectField>

        <CheckboxField
          id="wall-furring"
          label="Furring Wall"
          checked={wall.isFurringWall}
          onChange={(checked) =>
            dispatch({
              type: "UPDATE_FRAMED_WALL",
              id: wall.id,
              patch: { isFurringWall: checked },
            })
          }
        />

        <NumericField
          id="wall-gap"
          label="Gap to Foundation (in)"
          min={0}
          step={0.25}
          value={wall.gapToFoundationIn}
          onCommit={(val) =>
            dispatch({
              type: "UPDATE_FRAMED_WALL",
              id: wall.id,
              patch: { gapToFoundationIn: val },
            })
          }
        />

        <SelectField
          id="wall-phase"
          label="Construction Phase"
          value={wall.phase}
          onChange={(e) =>
            dispatch({
              type: "UPDATE_FRAMED_WALL",
              id: wall.id,
              patch: { phase: e.target.value as ConstructionPhase },
            })
          }
        >
          {CONSTRUCTION_PHASES.map((phase) => (
            <option key={phase} value={phase}>
              {phase}
            </option>
          ))}
        </SelectField>
      </Stack>
    </div>
  );
}
