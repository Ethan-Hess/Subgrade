import { useState } from "react";
import type { BasementProject } from "@subgrade/geometry";
import { createBlankProject } from "../persistence/projectStorage.js";
import {
  buildRectangularBasementProject,
  buildSampleUtahProject,
} from "../presets/projectTemplates.js";
import {
  Button,
  CheckboxField,
  Dialog,
  ListRowButton,
  NumericField,
  Stack,
  TextField,
} from "../ui/index.js";

export type StarterTemplateId = "rectangle" | "blank" | "sample";

interface NewProjectDialogProps {
  open: boolean;
  onClose: () => void;
  onCreateProject: (project: BasementProject, label: string) => void;
}

export function NewProjectDialog({
  open,
  onClose,
  onCreateProject,
}: NewProjectDialogProps) {
  const [template, setTemplate] = useState<StarterTemplateId>("rectangle");
  const [name, setName] = useState("My Basement Finish");
  const [widthFt, setWidthFt] = useState(32);
  const [lengthFt, setLengthFt] = useState(24);
  const [ceilingIn, setCeilingIn] = useState(96);
  const [includeFraming, setIncludeFraming] = useState(true);

  const handleCreate = () => {
    if (template === "blank") {
      onCreateProject(createBlankProject(), "Blank Canvas");
    } else if (template === "sample") {
      onCreateProject(buildSampleUtahProject(), "Sample Utah Basement");
    } else {
      onCreateProject(
        buildRectangularBasementProject({
          name,
          widthFt,
          lengthFt,
          ceilingHeightIn: ceilingIn,
          includeInteriorPerimeterFraming: includeFraming,
        }),
        `${widthFt}'×${lengthFt}' Basement`,
      );
    }
    onClose();
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="New Basement Project"
      description="Start from a parametric rectangular perimeter, blank grid, or the Utah sample."
      size="md"
      footer={
        <>
          <Button variant="ghost" size="md" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" size="md" onClick={handleCreate}>
            Create Project
          </Button>
        </>
      }
    >
      <Stack gap={3}>
        <div className="template-grid" role="radiogroup" aria-label="Starter Templates">
          <ListRowButton
            className={`template-card ${template === "rectangle" ? "is-active" : ""}`}
            active={template === "rectangle"}
            onClick={() => setTemplate("rectangle")}
          >
            <strong>Rectangle Wizard</strong>
            <span>Auto-draw foundation &amp; perimeter walls to exact dimensions.</span>
          </ListRowButton>
          <ListRowButton
            className={`template-card ${template === "blank" ? "is-active" : ""}`}
            active={template === "blank"}
            onClick={() => setTemplate("blank")}
          >
            <strong>Blank Canvas</strong>
            <span>Start with an empty grid and trace walls manually.</span>
          </ListRowButton>
          <ListRowButton
            className={`template-card ${template === "sample" ? "is-active" : ""}`}
            active={template === "sample"}
            onClick={() => setTemplate("sample")}
          >
            <strong>Utah Sample</strong>
            <span>Complete multi-room basement with bath, bedroom &amp; MEP.</span>
          </ListRowButton>
        </div>

        {template === "rectangle" && (
          <Stack gap={2}>
            <TextField
              id="tpl-name"
              label="Project Name"
              value={name}
              onChange={setName}
            />
            <div className="field-grid-2">
              <NumericField
                id="tpl-width"
                label="Width (ft)"
                min={8}
                max={120}
                step={1}
                value={widthFt}
                onCommit={setWidthFt}
              />
              <NumericField
                id="tpl-length"
                label="Length (ft)"
                min={8}
                max={120}
                step={1}
                value={lengthFt}
                onCommit={setLengthFt}
              />
            </div>
            <NumericField
              id="tpl-ceiling"
              label="Ceiling Height (in)"
              min={72}
              max={144}
              step={1}
              value={ceilingIn}
              onCommit={setCeilingIn}
              hint={`${Math.round(widthFt * lengthFt)} sq ft footprint`}
            />
            <CheckboxField
              id="tpl-framing"
              label="Include interior furring perimeter walls (auto-resolves Room 1)"
              checked={includeFraming}
              onChange={setIncludeFraming}
            />
          </Stack>
        )}
      </Stack>
    </Dialog>
  );
}
