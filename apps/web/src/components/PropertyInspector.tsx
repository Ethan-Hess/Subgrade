import { useEffect, useState } from "react";
import {
  CONSTRUCTION_PHASES,
  formatArchitectural,
  segmentLengthEighths,
  type BasementProject,
  type BathFixture,
  type ConstructionPhase,
  type EighthInches,
  type FramedWall,
  type Point2D,
  type RoomUse,
  type WallOpeningKind,
} from "@subgrade/geometry";
import { BATH_FIXTURE_PRESETS } from "../presets/cadPresets.js";
import type { EditorAction, SelectedEntityRef } from "../state/editorReducer.js";
import { parseArchitecturalLength } from "../utils/architecturalInput.js";

interface PropertyInspectorProps {
  project: BasementProject;
  selectedEntity: SelectedEntityRef;
  dispatch: (action: EditorAction) => void;
}

const ROOM_USES: readonly RoomUse[] = [
  "habitable",
  "bedroom",
  "bathroom",
  "laundry",
  "hallway",
  "utility",
  "storage",
];

const OPENING_KINDS: readonly WallOpeningKind[] = [
  "interior_door",
  "cased_opening",
  "egress_window",
];

/**
 * Computes a new `endPoint` for `wall` along its current unit direction vector
 * with exact integer `EighthInches` length `nextLengthEighths`.
 */
export function computeResizedWallEndPoint(
  wall: Pick<FramedWall, "startPoint" | "endPoint">,
  nextLengthEighths: EighthInches,
): Point2D {
  const dx = wall.endPoint.x - wall.startPoint.x;
  const dy = wall.endPoint.y - wall.startPoint.y;
  const len = Math.hypot(dx, dy);
  const ux = len > 0 ? dx / len : 1;
  const uy = len > 0 ? dy / len : 0;

  return {
    x: Math.round(wall.startPoint.x + ux * nextLengthEighths),
    y: Math.round(wall.startPoint.y + uy * nextLengthEighths),
  };
}

/**
 * Resolves a scene entity ID (e.g. from `RuleFinding.entityIds`) to a `SelectedEntityRef`.
 */
export function findEntityRefById(
  project: BasementProject,
  entityId: string,
): SelectedEntityRef {
  if (project.proposedLayers.rooms.some((r) => r.id === entityId)) {
    return { kind: "room", id: entityId };
  }
  if (project.proposedLayers.framedWalls.some((w) => w.id === entityId)) {
    return { kind: "framed_wall", id: entityId };
  }
  if (project.proposedLayers.openings.some((o) => o.id === entityId)) {
    return { kind: "opening", id: entityId };
  }
  if (project.proposedLayers.bathFixtures.some((f) => f.id === entityId)) {
    return { kind: "bath_fixture", id: entityId };
  }
  if (project.existingConditions.foundationWalls.some((w) => w.id === entityId)) {
    return { kind: "foundation_wall", id: entityId };
  }
  if (project.existingConditions.structuralPosts.some((p) => p.id === entityId)) {
    return { kind: "post", id: entityId };
  }
  if (project.existingConditions.structuralBeams.some((b) => b.id === entityId)) {
    return { kind: "beam", id: entityId };
  }
  if (project.existingConditions.hvacSoffits.some((s) => s.id === entityId)) {
    return { kind: "soffit", id: entityId };
  }
  if (project.existingConditions.utilities.mainElectricalPanel?.id === entityId) {
    return { kind: "electrical_panel", id: entityId };
  }
  if (
    project.existingConditions.utilities.plumbingStubOuts.some((p) => p.id === entityId)
  ) {
    return { kind: "plumbing_stub", id: entityId };
  }
  if (project.existingConditions.windowBucks.some((wb) => wb.id === entityId)) {
    return { kind: "window_buck", id: entityId };
  }
  return null;
}

function parsePositiveNumber(value: string): number | null {
  const num = Number(value);
  return Number.isFinite(num) && num > 0 ? num : null;
}

function parseNonNegativeNumber(value: string): number | null {
  const num = Number(value);
  return Number.isFinite(num) && num >= 0 ? num : null;
}

export function PropertyInspector({
  project,
  selectedEntity,
  dispatch,
}: PropertyInspectorProps) {
  const selectedWall =
    selectedEntity?.kind === "framed_wall"
      ? project.proposedLayers.framedWalls.find((w) => w.id === selectedEntity.id)
      : undefined;

  const currentWallLenFormatted = selectedWall
    ? formatArchitectural(
        Math.round(segmentLengthEighths(selectedWall.startPoint, selectedWall.endPoint)),
      )
    : "";

  const [wallLengthInput, setWallLengthInput] = useState(currentWallLenFormatted);
  const [wallLengthError, setWallLengthError] = useState<string | null>(null);

  useEffect(() => {
    setWallLengthInput(currentWallLenFormatted);
    setWallLengthError(null);
  }, [currentWallLenFormatted, selectedWall?.id]);

  if (!selectedEntity) {
    return (
      <div className="inspector-body">
        <section className="panel">
          <h2>Project Metadata</h2>
          <div className="inspector-grid">
            <div className="inspector-field">
              <label htmlFor="meta-name">Project Name</label>
              <input
                id="meta-name"
                type="text"
                value={project.metadata.name}
                onChange={(e) =>
                  dispatch({
                    type: "UPDATE_METADATA",
                    patch: { name: e.target.value },
                  })
                }
              />
            </div>

            <div className="inspector-field">
              <label htmlFor="meta-address">Address</label>
              <input
                id="meta-address"
                type="text"
                value={project.metadata.address}
                onChange={(e) =>
                  dispatch({
                    type: "UPDATE_METADATA",
                    patch: { address: e.target.value },
                  })
                }
              />
            </div>

            <div className="inspector-field">
              <label htmlFor="meta-jurisdiction">Jurisdiction</label>
              <input
                id="meta-jurisdiction"
                type="text"
                value={project.metadata.jurisdiction}
                onChange={(e) =>
                  dispatch({
                    type: "UPDATE_METADATA",
                    patch: { jurisdiction: e.target.value },
                  })
                }
              />
            </div>

            <div className="inspector-field">
              <label htmlFor="meta-ceiling">Default Ceiling (in)</label>
              <input
                id="meta-ceiling"
                type="number"
                min={60}
                step={1}
                value={project.metadata.defaultCeilingHeightIn}
                onChange={(e) => {
                  const val = parsePositiveNumber(e.target.value);
                  if (val !== null) {
                    dispatch({
                      type: "UPDATE_METADATA",
                      patch: { defaultCeilingHeightIn: val },
                    });
                  }
                }}
              />
            </div>
          </div>
        </section>

        <section className="panel">
          <h2>Resolved Rooms ({project.proposedLayers.rooms.length})</h2>
          {project.proposedLayers.rooms.length === 0 ? (
            <p className="muted">Draw a closed wall loop to detect rooms automatically.</p>
          ) : (
            <ul className="room-quick-list">
              {project.proposedLayers.rooms.map((room) => (
                <li key={room.id}>
                  <button
                    type="button"
                    className="room-quick-btn"
                    onClick={() =>
                      dispatch({
                        type: "SELECT_ENTITY",
                        entity: { kind: "room", id: room.id },
                      })
                    }
                  >
                    <strong>{room.name}</strong>
                    <span className="muted">
                      {room.targetUse} · {room.areaSqFt ? `${Math.round(room.areaSqFt)} sq ft` : "open"} ·{" "}
                      {room.finishedCeilingHeightIn}&quot; · {room.phase}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    );
  }

  if (selectedEntity.kind === "framed_wall" && selectedWall) {
    const handleWallLengthSubmit = (e: React.FormEvent) => {
      e.preventDefault();
      const parsed = parseArchitecturalLength(wallLengthInput);
      if (parsed === null) {
        setWallLengthError(`Invalid length (e.g. 12'6" or 96")`);
        return;
      }
      setWallLengthError(null);
      dispatch({
        type: "UPDATE_FRAMED_WALL",
        id: selectedWall.id,
        patch: {
          endPoint: computeResizedWallEndPoint(selectedWall, parsed),
        },
      });
    };

    return (
      <div className="inspector-body">
        <div className="panel-header">
          <h2>Framed Wall ({selectedWall.id})</h2>
          <button
            type="button"
            className="btn-danger-sm"
            onClick={() => dispatch({ type: "DELETE_ENTITY" })}
          >
            Delete
          </button>
        </div>

        <form className="inspector-grid" onSubmit={handleWallLengthSubmit}>
          <div className="inspector-field">
            <label htmlFor="wall-length">Length</label>
            <div className="inspector-inline">
              <input
                id="wall-length"
                type="text"
                value={wallLengthInput}
                onChange={(e) => {
                  setWallLengthInput(e.target.value);
                  setWallLengthError(null);
                }}
              />
              <button type="submit" className="btn-secondary-sm">
                Apply
              </button>
            </div>
            {wallLengthError && <span className="field-err">{wallLengthError}</span>}
          </div>
        </form>

        <div className="inspector-grid">
          <div className="inspector-field">
            <label htmlFor="wall-stud-size">Stud Size</label>
            <select
              id="wall-stud-size"
              value={selectedWall.studSize}
              onChange={(e) =>
                dispatch({
                  type: "UPDATE_FRAMED_WALL",
                  id: selectedWall.id,
                  patch: { studSize: e.target.value as "2x4" | "2x6" },
                })
              }
            >
              <option value="2x4">2x4 (3.5&quot;)</option>
              <option value="2x6">2x6 (5.5&quot;)</option>
            </select>
          </div>

          <div className="inspector-field">
            <label htmlFor="wall-stud-spacing">Stud Spacing</label>
            <select
              id="wall-stud-spacing"
              value={selectedWall.studSpacingIn}
              onChange={(e) =>
                dispatch({
                  type: "UPDATE_FRAMED_WALL",
                  id: selectedWall.id,
                  patch: { studSpacingIn: Number(e.target.value) as 16 | 24 },
                })
              }
            >
              <option value={16}>16&quot; OC</option>
              <option value={24}>24&quot; OC</option>
            </select>
          </div>

          <div className="inspector-field inspector-checkbox">
            <input
              id="wall-furring"
              type="checkbox"
              checked={selectedWall.isFurringWall}
              onChange={(e) =>
                dispatch({
                  type: "UPDATE_FRAMED_WALL",
                  id: selectedWall.id,
                  patch: { isFurringWall: e.target.checked },
                })
              }
            />
            <label htmlFor="wall-furring">Furring Wall</label>
          </div>

          <div className="inspector-field">
            <label htmlFor="wall-gap">Gap to Foundation (in)</label>
            <input
              id="wall-gap"
              type="number"
              min={0}
              step={0.25}
              value={selectedWall.gapToFoundationIn}
              onChange={(e) => {
                const val = parseNonNegativeNumber(e.target.value);
                if (val !== null) {
                  dispatch({
                    type: "UPDATE_FRAMED_WALL",
                    id: selectedWall.id,
                    patch: { gapToFoundationIn: val },
                  });
                }
              }}
            />
          </div>

          <div className="inspector-field">
            <label htmlFor="wall-phase">Construction Phase</label>
            <select
              id="wall-phase"
              value={selectedWall.phase}
              onChange={(e) =>
                dispatch({
                  type: "UPDATE_FRAMED_WALL",
                  id: selectedWall.id,
                  patch: { phase: e.target.value as ConstructionPhase },
                })
              }
            >
              {CONSTRUCTION_PHASES.map((phase) => (
                <option key={phase} value={phase}>
                  {phase}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>
    );
  }

  if (selectedEntity.kind === "room") {
    const room = project.proposedLayers.rooms.find((r) => r.id === selectedEntity.id);
    if (!room) return null;

    return (
      <div className="inspector-body">
        <div className="panel-header">
          <h2>Room ({room.id})</h2>
          <button
            type="button"
            className="btn-danger-sm"
            onClick={() => dispatch({ type: "DELETE_ENTITY" })}
          >
            Delete
          </button>
        </div>

        <div className="stat-grid">
          <div className="stat-card">
            <span className="stat-label">Area</span>
            <strong>{room.areaSqFt !== undefined ? `${room.areaSqFt.toFixed(1)} sq ft` : "—"}</strong>
          </div>
          <div className="stat-card">
            <span className="stat-label">Perimeter</span>
            <strong>
              {room.perimeterLf !== undefined ? `${room.perimeterLf.toFixed(1)} lf` : "—"}
            </strong>
          </div>
        </div>

        <div className="inspector-grid">
          <div className="inspector-field">
            <label htmlFor="room-name">Room Name</label>
            <input
              id="room-name"
              type="text"
              value={room.name}
              onChange={(e) =>
                dispatch({
                  type: "UPDATE_ROOM",
                  id: room.id,
                  patch: { name: e.target.value },
                })
              }
            />
          </div>

          <div className="inspector-field">
            <label htmlFor="room-use">Target Use</label>
            <select
              id="room-use"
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
            </select>
          </div>

          <div className="inspector-field">
            <label htmlFor="room-ceiling">Finished Ceiling Height (in)</label>
            <input
              id="room-ceiling"
              type="number"
              min={60}
              step={1}
              value={room.finishedCeilingHeightIn}
              onChange={(e) => {
                const val = parsePositiveNumber(e.target.value);
                if (val !== null) {
                  dispatch({
                    type: "UPDATE_ROOM",
                    id: room.id,
                    patch: { finishedCeilingHeightIn: val },
                  });
                }
              }}
            />
          </div>

          <div className="inspector-field">
            <label htmlFor="room-phase">Construction Phase</label>
            <select
              id="room-phase"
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
            </select>
          </div>

          <div className="inspector-field">
            <label htmlFor="room-fan">Exhaust Fan (CFM)</label>
            <input
              id="room-fan"
              type="number"
              min={0}
              step={10}
              value={room.hasExhaustFanCfm ?? 0}
              onChange={(e) => {
                const val = parseNonNegativeNumber(e.target.value);
                if (val !== null) {
                  dispatch({
                    type: "UPDATE_ROOM",
                    id: room.id,
                    patch: { hasExhaustFanCfm: val },
                  });
                }
              }}
            />
          </div>

          <div className="inspector-field inspector-checkbox">
            <input
              id="room-moisture"
              type="checkbox"
              checked={room.moistureProtectionRequired}
              onChange={(e) =>
                dispatch({
                  type: "UPDATE_ROOM",
                  id: room.id,
                  patch: { moistureProtectionRequired: e.target.checked },
                })
              }
            />
            <label htmlFor="room-moisture">Moisture Protection Required</label>
          </div>

          <div className="inspector-field inspector-checkbox">
            <input
              id="room-window"
              type="checkbox"
              checked={room.hasOperableWindow ?? false}
              onChange={(e) =>
                dispatch({
                  type: "UPDATE_ROOM",
                  id: room.id,
                  patch: { hasOperableWindow: e.target.checked },
                })
              }
            />
            <label htmlFor="room-window">Operable Window</label>
          </div>

          <div className="inspector-field inspector-checkbox">
            <input
              id="room-smoke"
              type="checkbox"
              checked={room.hasSmokeAlarm ?? false}
              onChange={(e) =>
                dispatch({
                  type: "UPDATE_ROOM",
                  id: room.id,
                  patch: { hasSmokeAlarm: e.target.checked },
                })
              }
            />
            <label htmlFor="room-smoke">Smoke Alarm</label>
          </div>

          <div className="inspector-field inspector-checkbox">
            <input
              id="room-co"
              type="checkbox"
              checked={room.hasCoAlarm ?? false}
              onChange={(e) =>
                dispatch({
                  type: "UPDATE_ROOM",
                  id: room.id,
                  patch: { hasCoAlarm: e.target.checked },
                })
              }
            />
            <label htmlFor="room-co">CO Alarm</label>
          </div>
        </div>
      </div>
    );
  }

  if (selectedEntity.kind === "opening") {
    const opening = project.proposedLayers.openings.find(
      (o) => o.id === selectedEntity.id,
    );
    if (!opening) return null;

    return (
      <div className="inspector-body">
        <div className="panel-header">
          <h2>Wall Opening ({opening.id})</h2>
          <button
            type="button"
            className="btn-danger-sm"
            onClick={() => dispatch({ type: "DELETE_ENTITY" })}
          >
            Delete
          </button>
        </div>

        <div className="inspector-grid">
          <div className="inspector-field">
            <label htmlFor="opening-kind">Kind</label>
            <select
              id="opening-kind"
              value={opening.kind}
              onChange={(e) =>
                dispatch({
                  type: "UPDATE_OPENING",
                  id: opening.id,
                  patch: { kind: e.target.value as WallOpeningKind },
                })
              }
            >
              {OPENING_KINDS.map((kind) => (
                <option key={kind} value={kind}>
                  {kind}
                </option>
              ))}
            </select>
          </div>

          <div className="inspector-field">
            <label htmlFor="opening-width">Width (in)</label>
            <input
              id="opening-width"
              type="number"
              min={12}
              step={1}
              value={opening.widthIn}
              onChange={(e) => {
                const val = parsePositiveNumber(e.target.value);
                if (val !== null) {
                  dispatch({
                    type: "UPDATE_OPENING",
                    id: opening.id,
                    patch: { widthIn: val },
                  });
                }
              }}
            />
          </div>

          <div className="inspector-field">
            <label htmlFor="opening-height">Height (in)</label>
            <input
              id="opening-height"
              type="number"
              min={12}
              step={1}
              value={opening.heightIn}
              onChange={(e) => {
                const val = parsePositiveNumber(e.target.value);
                if (val !== null) {
                  dispatch({
                    type: "UPDATE_OPENING",
                    id: opening.id,
                    patch: { heightIn: val },
                  });
                }
              }}
            />
          </div>

          <div className="inspector-field">
            <label htmlFor="opening-sill">Sill Height (in)</label>
            <input
              id="opening-sill"
              type="number"
              min={0}
              step={1}
              value={opening.sillHeightIn ?? 0}
              onChange={(e) => {
                const val = parseNonNegativeNumber(e.target.value);
                if (val !== null) {
                  dispatch({
                    type: "UPDATE_OPENING",
                    id: opening.id,
                    patch: { sillHeightIn: val },
                  });
                }
              }}
            />
          </div>

          {opening.kind === "interior_door" && (
            <div className="inspector-inline">
              <button
                type="button"
                className="btn-secondary-sm"
                onClick={() =>
                  dispatch({
                    type: "UPDATE_OPENING",
                    id: opening.id,
                    patch: {
                      hingeSide: opening.hingeSide === "right" ? "left" : "right",
                    },
                  })
                }
              >
                Flip Hinge ({opening.hingeSide ?? "left"})
              </button>
              <button
                type="button"
                className="btn-secondary-sm"
                onClick={() =>
                  dispatch({
                    type: "UPDATE_OPENING",
                    id: opening.id,
                    patch: {
                      swingDirection:
                        opening.swingDirection === "outward" ? "inward" : "outward",
                    },
                  })
                }
              >
                Flip Swing ({opening.swingDirection ?? "inward"})
              </button>
            </div>
          )}
        </div>
      </div>
    );
  }

  if (selectedEntity.kind === "bath_fixture") {
    const fixture = project.proposedLayers.bathFixtures.find(
      (f) => f.id === selectedEntity.id,
    );
    if (!fixture) return null;

    return (
      <div className="inspector-body">
        <div className="panel-header">
          <h2>Bath Fixture ({fixture.type})</h2>
          <button
            type="button"
            className="btn-danger-sm"
            onClick={() => dispatch({ type: "DELETE_ENTITY" })}
          >
            Delete
          </button>
        </div>

        <div className="inspector-grid">
          <div className="inspector-field">
            <label htmlFor="fixture-preset">Apply Preset Size</label>
            <select
              id="fixture-preset"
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
            </select>
          </div>

          <div className="inspector-field">
            <label htmlFor="fixture-width">Width (in)</label>
            <input
              id="fixture-width"
              type="number"
              min={10}
              step={1}
              value={fixture.widthIn}
              onChange={(e) => {
                const val = parsePositiveNumber(e.target.value);
                if (val !== null) {
                  dispatch({
                    type: "UPDATE_BATH_FIXTURE",
                    id: fixture.id,
                    patch: { widthIn: val },
                  });
                }
              }}
            />
          </div>

          <div className="inspector-field">
            <label htmlFor="fixture-depth">Depth (in)</label>
            <input
              id="fixture-depth"
              type="number"
              min={10}
              step={1}
              value={fixture.depthIn}
              onChange={(e) => {
                const val = parsePositiveNumber(e.target.value);
                if (val !== null) {
                  dispatch({
                    type: "UPDATE_BATH_FIXTURE",
                    id: fixture.id,
                    patch: { depthIn: val },
                  });
                }
              }}
            />
          </div>

          <div className="inspector-field">
            <label htmlFor="fixture-rotation">Rotation (deg)</label>
            <select
              id="fixture-rotation"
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
            </select>
          </div>

          <div className="inspector-field">
            <label htmlFor="fixture-room">Assigned Room</label>
            <select
              id="fixture-room"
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
            </select>
          </div>
        </div>
      </div>
    );
  }

  if (selectedEntity.kind === "foundation_wall") {
    const fw = project.existingConditions.foundationWalls.find(
      (w) => w.id === selectedEntity.id,
    );
    if (!fw) return null;

    return (
      <div className="inspector-body">
        <div className="panel-header">
          <h2>Foundation Wall ({fw.id})</h2>
          <button
            type="button"
            className="btn-danger-sm"
            onClick={() => dispatch({ type: "DELETE_ENTITY" })}
          >
            Delete
          </button>
        </div>
        <div className="inspector-grid">
          <div className="inspector-field">
            <label htmlFor="fw-material">Material</label>
            <select
              id="fw-material"
              value={fw.material}
              onChange={(e) =>
                dispatch({
                  type: "UPDATE_FOUNDATION_WALL",
                  id: fw.id,
                  patch: { material: e.target.value as "cast_concrete" | "cmu_block" },
                })
              }
            >
              <option value="cast_concrete">Cast Concrete</option>
              <option value="cmu_block">CMU Block</option>
            </select>
          </div>
          <div className="inspector-field">
            <label htmlFor="fw-thick">Thickness (in)</label>
            <input
              id="fw-thick"
              type="number"
              min={4}
              step={1}
              value={fw.thicknessIn}
              onChange={(e) => {
                const val = parsePositiveNumber(e.target.value);
                if (val !== null) {
                  dispatch({
                    type: "UPDATE_FOUNDATION_WALL",
                    id: fw.id,
                    patch: { thicknessIn: val },
                  });
                }
              }}
            />
          </div>
          <div className="inspector-field">
            <label htmlFor="fw-height">Slab-to-Joist Height (in)</label>
            <input
              id="fw-height"
              type="number"
              min={60}
              step={1}
              value={fw.slabToJoistHeightIn}
              onChange={(e) => {
                const val = parsePositiveNumber(e.target.value);
                if (val !== null) {
                  dispatch({
                    type: "UPDATE_FOUNDATION_WALL",
                    id: fw.id,
                    patch: { slabToJoistHeightIn: val },
                  });
                }
              }}
            />
          </div>
        </div>
      </div>
    );
  }

  if (selectedEntity.kind === "post") {
    const post = project.existingConditions.structuralPosts.find(
      (p) => p.id === selectedEntity.id,
    );
    if (!post) return null;

    return (
      <div className="inspector-body">
        <div className="panel-header">
          <h2>Structural Post ({post.id})</h2>
          <button
            type="button"
            className="btn-danger-sm"
            onClick={() => dispatch({ type: "DELETE_ENTITY" })}
          >
            Delete
          </button>
        </div>
        <div className="inspector-grid">
          <div className="inspector-field">
            <label htmlFor="post-type">Type</label>
            <select
              id="post-type"
              value={post.type}
              onChange={(e) =>
                dispatch({
                  type: "UPDATE_EXISTING_ENTITY",
                  kind: "post",
                  id: post.id,
                  patch: {
                    type: e.target.value as "steel_telepost" | "wood_post" | "concrete_column",
                  },
                })
              }
            >
              <option value="steel_telepost">Steel Telepost</option>
              <option value="wood_post">Wood Post</option>
              <option value="concrete_column">Concrete Column</option>
            </select>
          </div>
          <div className="inspector-field">
            <label htmlFor="post-diam">Diameter (in)</label>
            <input
              id="post-diam"
              type="number"
              min={2}
              step={0.5}
              value={post.diameterIn}
              onChange={(e) => {
                const val = parsePositiveNumber(e.target.value);
                if (val !== null) {
                  dispatch({
                    type: "UPDATE_EXISTING_ENTITY",
                    kind: "post",
                    id: post.id,
                    patch: { diameterIn: val },
                  });
                }
              }}
            />
          </div>
        </div>
      </div>
    );
  }

  if (selectedEntity.kind === "beam" || selectedEntity.kind === "soffit") {
    const entityKind = selectedEntity.kind;
    const isBeam = entityKind === "beam";
    const entity = isBeam
      ? project.existingConditions.structuralBeams.find((b) => b.id === selectedEntity.id)
      : project.existingConditions.hvacSoffits.find((s) => s.id === selectedEntity.id);
    if (!entity) return null;

    return (
      <div className="inspector-body">
        <div className="panel-header">
          <h2>{isBeam ? "Structural Beam" : "HVAC Soffit"} ({entity.id})</h2>
          <button
            type="button"
            className="btn-danger-sm"
            onClick={() => dispatch({ type: "DELETE_ENTITY" })}
          >
            Delete
          </button>
        </div>
        <div className="inspector-grid">
          <div className="inspector-field">
            <label htmlFor="proj-drop">Drop Depth (in)</label>
            <input
              id="proj-drop"
              type="number"
              min={0}
              step={0.5}
              value={entity.dropDepthIn}
              onChange={(e) => {
                const val = parseNonNegativeNumber(e.target.value);
                if (val !== null) {
                  dispatch({
                    type: "UPDATE_EXISTING_ENTITY",
                    kind: entityKind,
                    id: entity.id,
                    patch: { dropDepthIn: val },
                  });
                }
              }}
            />
          </div>
          <div className="inspector-field">
            <label htmlFor="proj-width">Width (in)</label>
            <input
              id="proj-width"
              type="number"
              min={2}
              step={0.5}
              value={entity.widthIn}
              onChange={(e) => {
                const val = parsePositiveNumber(e.target.value);
                if (val !== null) {
                  dispatch({
                    type: "UPDATE_EXISTING_ENTITY",
                    kind: entityKind,
                    id: entity.id,
                    patch: { widthIn: val },
                  });
                }
              }}
            />
          </div>
        </div>
      </div>
    );
  }

  if (selectedEntity.kind === "electrical_panel") {
    const ep = project.existingConditions.utilities.mainElectricalPanel;
    if (!ep || ep.id !== selectedEntity.id) return null;

    return (
      <div className="inspector-body">
        <div className="panel-header">
          <h2>Electrical Panel ({ep.id})</h2>
          <button
            type="button"
            className="btn-danger-sm"
            onClick={() => dispatch({ type: "DELETE_ENTITY" })}
          >
            Delete
          </button>
        </div>
        <div className="inspector-grid">
          <div className="inspector-field">
            <label htmlFor="ep-width">Panel Width (in)</label>
            <input
              id="ep-width"
              type="number"
              min={8}
              step={0.5}
              value={ep.widthIn}
              onChange={(e) => {
                const val = parsePositiveNumber(e.target.value);
                if (val !== null) {
                  dispatch({
                    type: "UPDATE_EXISTING_ENTITY",
                    kind: "electrical_panel",
                    id: ep.id,
                    patch: { widthIn: val },
                  });
                }
              }}
            />
          </div>
          <div className="inspector-field">
            <label htmlFor="ep-clear">Clearance Depth (in)</label>
            <input
              id="ep-clear"
              type="number"
              min={24}
              step={1}
              value={ep.requiredClearanceDepthIn}
              onChange={(e) => {
                const val = parsePositiveNumber(e.target.value);
                if (val !== null) {
                  dispatch({
                    type: "UPDATE_EXISTING_ENTITY",
                    kind: "electrical_panel",
                    id: ep.id,
                    patch: { requiredClearanceDepthIn: val },
                  });
                }
              }}
            />
          </div>
        </div>
      </div>
    );
  }

  if (selectedEntity.kind === "plumbing_stub") {
    const stub = project.existingConditions.utilities.plumbingStubOuts.find(
      (p) => p.id === selectedEntity.id,
    );
    if (!stub) return null;

    return (
      <div className="inspector-body">
        <div className="panel-header">
          <h2>Plumbing Stub-Out ({stub.id})</h2>
          <button
            type="button"
            className="btn-danger-sm"
            onClick={() => dispatch({ type: "DELETE_ENTITY" })}
          >
            Delete
          </button>
        </div>
        <div className="inspector-grid">
          <div className="inspector-field">
            <label htmlFor="stub-type">Type</label>
            <select
              id="stub-type"
              value={stub.type}
              onChange={(e) =>
                dispatch({
                  type: "UPDATE_EXISTING_ENTITY",
                  kind: "plumbing_stub",
                  id: stub.id,
                  patch: {
                    type: e.target.value as
                      | "toilet_rough"
                      | "sink_drain"
                      | "shower_drain"
                      | "main_stack",
                  },
                })
              }
            >
              <option value="toilet_rough">Toilet Rough</option>
              <option value="sink_drain">Sink Drain</option>
              <option value="shower_drain">Shower Drain</option>
              <option value="main_stack">Main Stack</option>
            </select>
          </div>
        </div>
      </div>
    );
  }

  if (selectedEntity.kind === "window_buck") {
    const buck = project.existingConditions.windowBucks.find(
      (wb) => wb.id === selectedEntity.id,
    );
    if (!buck) return null;

    return (
      <div className="inspector-body">
        <div className="panel-header">
          <h2>Window Buck ({buck.id})</h2>
          <button
            type="button"
            className="btn-danger-sm"
            onClick={() => dispatch({ type: "DELETE_ENTITY" })}
          >
            Delete
          </button>
        </div>
        <div className="inspector-grid">
          <div className="inspector-field">
            <label htmlFor="wb-width">Width (in)</label>
            <input
              id="wb-width"
              type="number"
              min={12}
              step={1}
              value={buck.widthIn}
              onChange={(e) => {
                const val = parsePositiveNumber(e.target.value);
                if (val !== null) {
                  dispatch({
                    type: "UPDATE_EXISTING_ENTITY",
                    kind: "window_buck",
                    id: buck.id,
                    patch: { widthIn: val },
                  });
                }
              }}
            />
          </div>
          <div className="inspector-field">
            <label htmlFor="wb-height">Height (in)</label>
            <input
              id="wb-height"
              type="number"
              min={12}
              step={1}
              value={buck.heightIn}
              onChange={(e) => {
                const val = parsePositiveNumber(e.target.value);
                if (val !== null) {
                  dispatch({
                    type: "UPDATE_EXISTING_ENTITY",
                    kind: "window_buck",
                    id: buck.id,
                    patch: { heightIn: val },
                  });
                }
              }}
            />
          </div>
          <div className="inspector-field">
            <label htmlFor="wb-sill">Sill Height Above Slab (in)</label>
            <input
              id="wb-sill"
              type="number"
              min={0}
              step={1}
              value={buck.sillHeightAboveSlabIn}
              onChange={(e) => {
                const val = parseNonNegativeNumber(e.target.value);
                if (val !== null) {
                  dispatch({
                    type: "UPDATE_EXISTING_ENTITY",
                    kind: "window_buck",
                    id: buck.id,
                    patch: { sillHeightAboveSlabIn: val },
                  });
                }
              }}
            />
          </div>
        </div>
      </div>
    );
  }

  return null;
}
