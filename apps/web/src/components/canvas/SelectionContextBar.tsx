import {
  formatArchitectural,
  segmentLengthEighths,
  type BasementProject,
} from "@subgrade/geometry";
import type { EditorAction, SelectedEntityRef } from "../../state/editorReducer.js";
import {
  Badge,
  Button,
  Divider,
  FloatingBar,
  IconButton,
  IconCrosshair,
  IconFlipHorizontal,
  IconRotateCw,
  IconTrash,
} from "../../ui/index.js";

interface SelectionContextBarProps {
  project: BasementProject;
  selectedEntity: SelectedEntityRef;
  dispatch: (action: EditorAction) => void;
  onFocusEntity: (entityId: string) => void;
}

function describeSelection(
  project: BasementProject,
  selectedEntity: NonNullable<SelectedEntityRef>,
): { label: string; detail?: string; isDoor?: boolean; rotatable?: boolean } | null {
  switch (selectedEntity.kind) {
    case "framed_wall": {
      const w = project.proposedLayers.framedWalls.find((x) => x.id === selectedEntity.id);
      if (!w) return null;
      const len = Math.round(segmentLengthEighths(w.startPoint, w.endPoint));
      return {
        label: `Framed Wall (${w.studSize})`,
        detail: formatArchitectural(len),
      };
    }
    case "foundation_wall": {
      const fw = project.existingConditions.foundationWalls.find(
        (x) => x.id === selectedEntity.id,
      );
      if (!fw) return null;
      return {
        label: "Foundation Wall",
        detail: `${fw.thicknessIn}" ${fw.material === "cmu_block" ? "CMU" : "Concrete"}`,
      };
    }
    case "room": {
      const r = project.proposedLayers.rooms.find((x) => x.id === selectedEntity.id);
      if (!r) return null;
      return {
        label: r.name,
        detail: r.areaSqFt ? `${Math.round(r.areaSqFt)} sq ft` : r.targetUse,
      };
    }
    case "opening": {
      const o = project.proposedLayers.openings.find((x) => x.id === selectedEntity.id);
      if (!o) return null;
      return {
        label: o.kind.replace("_", " "),
        detail: `${o.widthIn}"×${o.heightIn}"`,
        isDoor: o.kind === "interior_door",
        rotatable: true,
      };
    }
    case "bath_fixture": {
      const bf = project.proposedLayers.bathFixtures.find(
        (x) => x.id === selectedEntity.id,
      );
      if (!bf) return null;
      return {
        label: `Fixture (${bf.type})`,
        detail: `${bf.widthIn}"×${bf.depthIn}" · ${bf.rotationDeg}°`,
        rotatable: true,
      };
    }
    default:
      return { label: selectedEntity.kind.replace("_", " ") };
  }
}

export function SelectionContextBar({
  project,
  selectedEntity,
  dispatch,
  onFocusEntity,
}: SelectionContextBarProps) {
  if (!selectedEntity) return null;
  const info = describeSelection(project, selectedEntity);
  if (!info) return null;

  const opening =
    selectedEntity.kind === "opening"
      ? project.proposedLayers.openings.find((o) => o.id === selectedEntity.id)
      : undefined;

  return (
    <FloatingBar data-sg-component="selection-context-bar" aria-label="Selected Element Actions">
      <Badge tone="info">{info.label}</Badge>
      {info.detail && <span className="tabular-nums">{info.detail}</span>}

      <IconButton
        size="sm"
        aria-label="Focus Selected on Canvas"
        title="Zoom & Focus Selected"
        onClick={() => onFocusEntity(selectedEntity.id)}
      >
        <IconCrosshair />
      </IconButton>

      {info.rotatable && (
        <Button
          variant="ghost"
          size="sm"
          title="Rotate / Flip 90° (R)"
          onClick={() => dispatch({ type: "ROTATE_SELECTED" })}
        >
          <IconRotateCw />
          <span>Rotate</span>
        </Button>
      )}

      {info.isDoor && opening && (
        <Button
          variant="ghost"
          size="sm"
          title="Flip Door Swing"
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
          <IconFlipHorizontal />
          <span>Swing</span>
        </Button>
      )}

      <Divider />

      <IconButton
        size="sm"
        aria-label="Delete Selected Element"
        title="Delete (Del)"
        onClick={() => dispatch({ type: "DELETE_ENTITY" })}
      >
        <IconTrash />
      </IconButton>
    </FloatingBar>
  );
}
