import type { BasementProject } from "@subgrade/geometry";
import type { RuleFinding } from "@subgrade/rule-engine";
import type { EditorAction, SelectedEntityRef } from "../state/editorReducer.js";
import { InlineComplianceBanner } from "./inspector/InlineComplianceBanner.js";
import { INSPECTOR_REGISTRY } from "./inspector/inspectorRegistry.js";
import { ProjectMetadataInspector } from "./inspector/ProjectMetadataInspector.js";

export { computeResizedWallEndPoint, findEntityRefById } from "./inspector/types.js";

interface PropertyInspectorProps {
  project: BasementProject;
  selectedEntity: SelectedEntityRef;
  findings?: readonly RuleFinding[];
  dispatch: (action: EditorAction) => void;
}

export function PropertyInspector({
  project,
  selectedEntity,
  findings = [],
  dispatch,
}: PropertyInspectorProps) {
  if (!selectedEntity) {
    return <ProjectMetadataInspector project={project} dispatch={dispatch} />;
  }

  const EntityInspector = INSPECTOR_REGISTRY[selectedEntity.kind];
  return (
    <>
      <InlineComplianceBanner findings={findings} entityId={selectedEntity.id} />
      <EntityInspector
        project={project}
        entityId={selectedEntity.id}
        dispatch={dispatch}
      />
    </>
  );
}
