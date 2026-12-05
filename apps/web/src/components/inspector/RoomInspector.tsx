import {
  CONSTRUCTION_PHASES,
  type ConstructionPhase,
  type RoomUse,
} from "@subgrade/geometry";
import {
  Button,
  CheckboxField,
  ChipButton,
  NumericField,
  SelectField,
  Stack,
  TextField,
} from "../../ui/index.js";
import type { InspectorSectionProps } from "./types.js";

const ROOM_USES: readonly RoomUse[] = [
  "habitable",
  "bedroom",
  "bathroom",
  "laundry",
  "hallway",
  "utility",
  "storage",
];

export function RoomInspector({
  project,
  entityId,
  dispatch,
}: InspectorSectionProps) {
  const room = project.proposedLayers.rooms.find((r) => r.id === entityId);
  if (!room) return null;

  return (
    <div className="inspector-body" data-sg-component="room-inspector">
      <div className="panel-header">
        <h2>Room ({room.id})</h2>
        <Button variant="danger" size="sm" onClick={() => dispatch({ type: "DELETE_ENTITY" })}>
          Delete
        </Button>
      </div>

      <div className="stat-grid">
        <div className="stat-card">
          <span className="stat-label">Area</span>
          <strong className="tabular-nums">
            {room.areaSqFt !== undefined ? `${room.areaSqFt.toFixed(1)} sq ft` : "—"}
          </strong>
        </div>
        <div className="stat-card">
          <span className="stat-label">Perimeter</span>
          <strong className="tabular-nums">
            {room.perimeterLf !== undefined ? `${room.perimeterLf.toFixed(1)} lf` : "—"}
          </strong>
        </div>
      </div>

      <Stack gap={2}>
        <TextField
          id="room-name"
          label="Room Name"
          value={room.name}
          onChange={(name) =>
            dispatch({
              type: "UPDATE_ROOM",
              id: room.id,
              patch: { name },
            })
          }
        />

        <SelectField
          id="room-use"
          label="Target Use"
          value={room.targetUse}
          onChange={(e) =>
            dispatch({
              type: "UPDATE_ROOM",
              id: room.id,
              patch: { targetUse: e.target.value as RoomUse },
            })
          }
        >
          {ROOM_USES.map((use) => (
            <option key={use} value={use}>
              {use}
            </option>
          ))}
        </SelectField>

        <NumericField
          id="room-ceiling"
          label="Finished Ceiling Height (in)"
          min={60}
          step={1}
          value={room.finishedCeilingHeightIn}
          onCommit={(val) =>
            dispatch({
              type: "UPDATE_ROOM",
              id: room.id,
              patch: { finishedCeilingHeightIn: val },
            })
          }
        />

        <div className="quick-pick-row" role="group" aria-label="Common Ceiling Heights">
          {[
            { label: '80" Bath', val: 80 },
            { label: '84" Habitable', val: 84 },
            { label: '96" (8\'-0")', val: 96 },
          ].map((preset) => (
            <ChipButton
              key={preset.val}
              active={room.finishedCeilingHeightIn === preset.val}
              onClick={() =>
                dispatch({
                  type: "UPDATE_ROOM",
                  id: room.id,
                  patch: { finishedCeilingHeightIn: preset.val },
                })
              }
            >
              {preset.label}
            </ChipButton>
          ))}
        </div>

        <SelectField
          id="room-phase"
          label="Construction Phase"
          value={room.phase}
          onChange={(e) =>
            dispatch({
              type: "UPDATE_ROOM",
              id: room.id,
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

        <NumericField
          id="room-fan"
          label="Exhaust Fan (CFM)"
          min={0}
          step={10}
          value={room.hasExhaustFanCfm ?? 0}
          onCommit={(val) =>
            dispatch({
              type: "UPDATE_ROOM",
              id: room.id,
              patch: { hasExhaustFanCfm: val },
            })
          }
        />

        <CheckboxField
          id="room-moisture"
          label="Moisture Protection Required"
          checked={room.moistureProtectionRequired}
          onChange={(checked) =>
            dispatch({
              type: "UPDATE_ROOM",
              id: room.id,
              patch: { moistureProtectionRequired: checked },
            })
          }
        />

        <CheckboxField
          id="room-window"
          label="Operable Window"
          checked={room.hasOperableWindow ?? false}
          onChange={(checked) =>
            dispatch({
              type: "UPDATE_ROOM",
              id: room.id,
              patch: { hasOperableWindow: checked },
            })
          }
        />

        <CheckboxField
          id="room-smoke"
          label="Smoke Alarm"
          checked={room.hasSmokeAlarm ?? false}
          onChange={(checked) =>
            dispatch({
              type: "UPDATE_ROOM",
              id: room.id,
              patch: { hasSmokeAlarm: checked },
            })
          }
        />

        <CheckboxField
          id="room-co"
          label="CO Alarm"
          checked={room.hasCoAlarm ?? false}
          onChange={(checked) =>
            dispatch({
              type: "UPDATE_ROOM",
              id: room.id,
              patch: { hasCoAlarm: checked },
            })
          }
        />
      </Stack>
    </div>
  );
}
