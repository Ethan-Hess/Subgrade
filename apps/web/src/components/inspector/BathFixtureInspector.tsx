import type { BathFixture } from "@subgrade/geometry";
import { BATH_FIXTURE_PRESETS } from "../../presets/cadPresets.js";
import { Button, NumericField, SelectField, Stack } from "../../ui/index.js";
import type { InspectorSectionProps } from "./types.js";

export function BathFixtureInspector({
  project,
  entityId,
  dispatch,
}: InspectorSectionProps) {
  const fixture = project.proposedLayers.bathFixtures.find((f) => f.id === entityId);
  if (!fixture) return null;

  return (
    <div className="inspector-body" data-sg-component="bath-fixture-inspector">
      <div className="panel-header">
        <h2>Bath Fixture ({fixture.type})</h2>
        <Button variant="danger" size="sm" onClick={() => dispatch({ type: "DELETE_ENTITY" })}>
          Delete
        </Button>
      </div>

      <Stack gap={2}>
        <SelectField
          id="fixture-preset"
          label="Apply Preset Size"
          value=""
          onChange={(e) => {
            const preset = BATH_FIXTURE_PRESETS.find((p) => p.id === e.target.value);
            if (preset) {
              dispatch({
                type: "UPDATE_BATH_FIXTURE",
                id: fixture.id,
                patch: {
                  type: preset.type,
                  widthIn: preset.widthIn,
                  depthIn: preset.depthIn,
                },
              });
            }
          }}
        >
          <option value="">Choose preset…</option>
          {BATH_FIXTURE_PRESETS.map((preset) => (
            <option key={preset.id} value={preset.id}>
              {preset.label}
            </option>
          ))}
        </SelectField>

        <NumericField
          id="fixture-width"
          label="Width (in)"
          min={10}
          step={1}
          value={fixture.widthIn}
          onCommit={(val) =>
            dispatch({
              type: "UPDATE_BATH_FIXTURE",
              id: fixture.id,
              patch: { widthIn: val },
            })
          }
        />

        <NumericField
          id="fixture-depth"
          label="Depth (in)"
          min={10}
          step={1}
          value={fixture.depthIn}
          onCommit={(val) =>
            dispatch({
              type: "UPDATE_BATH_FIXTURE",
              id: fixture.id,
              patch: { depthIn: val },
            })
          }
        />

        <SelectField
          id="fixture-rotation"
          label="Rotation (deg)"
          value={fixture.rotationDeg}
          onChange={(e) =>
            dispatch({
              type: "UPDATE_BATH_FIXTURE",
              id: fixture.id,
              patch: {
                rotationDeg: Number(e.target.value) as BathFixture["rotationDeg"],
              },
            })
          }
        >
          <option value={0}>0°</option>
          <option value={90}>90°</option>
          <option value={180}>180°</option>
          <option value={270}>270°</option>
        </SelectField>

        <SelectField
          id="fixture-room"
          label="Assigned Room"
          value={fixture.roomId}
          onChange={(e) =>
            dispatch({
              type: "UPDATE_BATH_FIXTURE",
              id: fixture.id,
              patch: { roomId: e.target.value },
            })
          }
        >
          <option value="">Unassigned</option>
          {project.proposedLayers.rooms.map((room) => (
            <option key={room.id} value={room.id}>
              {room.name}
            </option>
          ))}
        </SelectField>
      </Stack>
    </div>
  );
}
