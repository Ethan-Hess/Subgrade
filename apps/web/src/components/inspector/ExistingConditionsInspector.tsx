import { Button, NumericField, SelectField, Stack } from "../../ui/index.js";
import type { InspectorSectionProps } from "./types.js";

function InspectorHeader({
  title,
  onDelete,
}: {
  title: string;
  onDelete: () => void;
}) {
  return (
    <div className="panel-header">
      <h2>{title}</h2>
      <Button variant="danger" size="sm" onClick={onDelete}>
        Delete
      </Button>
    </div>
  );
}

export function FoundationWallInspector({
  project,
  entityId,
  dispatch,
}: InspectorSectionProps) {
  const fw = project.existingConditions.foundationWalls.find((w) => w.id === entityId);
  if (!fw) return null;

  return (
    <div className="inspector-body" data-sg-component="foundation-wall-inspector">
      <InspectorHeader
        title={`Foundation Wall (${fw.id})`}
        onDelete={() => dispatch({ type: "DELETE_ENTITY" })}
      />
      <Stack gap={2}>
        <SelectField
          id="fw-material"
          label="Material"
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
        </SelectField>
        <NumericField
          id="fw-thick"
          label="Thickness (in)"
          min={4}
          step={1}
          value={fw.thicknessIn}
          onCommit={(val) =>
            dispatch({
              type: "UPDATE_FOUNDATION_WALL",
              id: fw.id,
              patch: { thicknessIn: val },
            })
          }
        />
        <NumericField
          id="fw-height"
          label="Slab-to-Joist Height (in)"
          min={60}
          step={1}
          value={fw.slabToJoistHeightIn}
          onCommit={(val) =>
            dispatch({
              type: "UPDATE_FOUNDATION_WALL",
              id: fw.id,
              patch: { slabToJoistHeightIn: val },
            })
          }
        />
      </Stack>
    </div>
  );
}

export function PostInspector({
  project,
  entityId,
  dispatch,
}: InspectorSectionProps) {
  const post = project.existingConditions.structuralPosts.find((p) => p.id === entityId);
  if (!post) return null;

  return (
    <div className="inspector-body" data-sg-component="post-inspector">
      <InspectorHeader
        title={`Structural Post (${post.id})`}
        onDelete={() => dispatch({ type: "DELETE_ENTITY" })}
      />
      <Stack gap={2}>
        <SelectField
          id="post-type"
          label="Type"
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
        </SelectField>
        <NumericField
          id="post-diam"
          label="Diameter (in)"
          min={2}
          step={0.5}
          value={post.diameterIn}
          onCommit={(val) =>
            dispatch({
              type: "UPDATE_EXISTING_ENTITY",
              kind: "post",
              id: post.id,
              patch: { diameterIn: val },
            })
          }
        />
      </Stack>
    </div>
  );
}

export function createBeamOrSoffitInspector(entityKind: "beam" | "soffit") {
  return function ProjectionInspector({
    project,
    entityId,
    dispatch,
  }: InspectorSectionProps) {
    const isBeam = entityKind === "beam";
    const entity = isBeam
      ? project.existingConditions.structuralBeams.find((b) => b.id === entityId)
      : project.existingConditions.hvacSoffits.find((s) => s.id === entityId);
    if (!entity) return null;

    return (
      <div className="inspector-body" data-sg-component={`${entityKind}-inspector`}>
        <InspectorHeader
          title={`${isBeam ? "Structural Beam" : "HVAC Soffit"} (${entity.id})`}
          onDelete={() => dispatch({ type: "DELETE_ENTITY" })}
        />
        <Stack gap={2}>
          <NumericField
            id="proj-drop"
            label="Drop Depth (in)"
            min={0}
            step={0.5}
            value={entity.dropDepthIn}
            onCommit={(val) =>
              dispatch({
                type: "UPDATE_EXISTING_ENTITY",
                kind: entityKind,
                id: entity.id,
                patch: { dropDepthIn: val },
              })
            }
          />
          <NumericField
            id="proj-width"
            label="Width (in)"
            min={2}
            step={0.5}
            value={entity.widthIn}
            onCommit={(val) =>
              dispatch({
                type: "UPDATE_EXISTING_ENTITY",
                kind: entityKind,
                id: entity.id,
                patch: { widthIn: val },
              })
            }
          />
        </Stack>
      </div>
    );
  };
}

export function ElectricalPanelInspector({
  project,
  entityId,
  dispatch,
}: InspectorSectionProps) {
  const ep = project.existingConditions.utilities.mainElectricalPanel;
  if (!ep || ep.id !== entityId) return null;

  return (
    <div className="inspector-body" data-sg-component="electrical-panel-inspector">
      <InspectorHeader
        title={`Electrical Panel (${ep.id})`}
        onDelete={() => dispatch({ type: "DELETE_ENTITY" })}
      />
      <Stack gap={2}>
        <NumericField
          id="ep-width"
          label="Panel Width (in)"
          min={8}
          step={0.5}
          value={ep.widthIn}
          onCommit={(val) =>
            dispatch({
              type: "UPDATE_EXISTING_ENTITY",
              kind: "electrical_panel",
              id: ep.id,
              patch: { widthIn: val },
            })
          }
        />
        <NumericField
          id="ep-clear"
          label="Clearance Depth (in)"
          min={24}
          step={1}
          value={ep.requiredClearanceDepthIn}
          onCommit={(val) =>
            dispatch({
              type: "UPDATE_EXISTING_ENTITY",
              kind: "electrical_panel",
              id: ep.id,
              patch: { requiredClearanceDepthIn: val },
            })
          }
        />
      </Stack>
    </div>
  );
}

export function PlumbingStubInspector({
  project,
  entityId,
  dispatch,
}: InspectorSectionProps) {
  const stub = project.existingConditions.utilities.plumbingStubOuts.find(
    (p) => p.id === entityId,
  );
  if (!stub) return null;

  return (
    <div className="inspector-body" data-sg-component="plumbing-stub-inspector">
      <InspectorHeader
        title={`Plumbing Stub-Out (${stub.id})`}
        onDelete={() => dispatch({ type: "DELETE_ENTITY" })}
      />
      <Stack gap={2}>
        <SelectField
          id="stub-type"
          label="Type"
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
        </SelectField>
      </Stack>
    </div>
  );
}

export function WindowBuckInspector({
  project,
  entityId,
  dispatch,
}: InspectorSectionProps) {
  const buck = project.existingConditions.windowBucks.find((wb) => wb.id === entityId);
  if (!buck) return null;

  return (
    <div className="inspector-body" data-sg-component="window-buck-inspector">
      <InspectorHeader
        title={`Window Buck (${buck.id})`}
        onDelete={() => dispatch({ type: "DELETE_ENTITY" })}
      />
      <Stack gap={2}>
        <NumericField
          id="wb-width"
          label="Width (in)"
          min={12}
          step={1}
          value={buck.widthIn}
          onCommit={(val) =>
            dispatch({
              type: "UPDATE_EXISTING_ENTITY",
              kind: "window_buck",
              id: buck.id,
              patch: { widthIn: val },
            })
          }
        />
        <NumericField
          id="wb-height"
          label="Height (in)"
          min={12}
          step={1}
          value={buck.heightIn}
          onCommit={(val) =>
            dispatch({
              type: "UPDATE_EXISTING_ENTITY",
              kind: "window_buck",
              id: buck.id,
              patch: { heightIn: val },
            })
          }
        />
        <NumericField
          id="wb-sill"
          label="Sill Height Above Slab (in)"
          min={0}
          step={1}
          value={buck.sillHeightAboveSlabIn}
          onCommit={(val) =>
            dispatch({
              type: "UPDATE_EXISTING_ENTITY",
              kind: "window_buck",
              id: buck.id,
              patch: { sillHeightAboveSlabIn: val },
            })
          }
        />
      </Stack>
    </div>
  );
}
