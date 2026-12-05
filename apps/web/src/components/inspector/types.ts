import type { BasementProject, EighthInches, FramedWall, Point2D } from "@subgrade/geometry";
import type { EditorAction, SelectedEntityKind, SelectedEntityRef } from "../../state/editorReducer.js";

export interface InspectorSectionProps {
  project: BasementProject;
  entityId: string;
  dispatch: (action: EditorAction) => void;
}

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

export type InspectorComponentMap = Record<
  SelectedEntityKind,
  React.ComponentType<InspectorSectionProps>
>;
