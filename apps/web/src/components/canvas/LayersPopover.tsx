import { useState } from "react";
import {
  Badge,
  Button,
  CheckboxField,
  Divider,
  IconLayers,
  Popover,
  Stack,
} from "../../ui/index.js";
import {
  DEFAULT_CANVAS_VISIBILITY,
  type CanvasVisibility,
} from "./canvasVisibility.js";

interface LayersPopoverProps {
  visibility: CanvasVisibility;
  onChange: (next: CanvasVisibility) => void;
}

export function LayersPopover({ visibility, onChange }: LayersPopoverProps) {
  const [open, setOpen] = useState(false);
  const hiddenCount = Object.values(visibility).filter((v) => !v).length;

  const toggle = (key: keyof CanvasVisibility) => {
    onChange({ ...visibility, [key]: !visibility[key] });
  };

  return (
    <div data-sg-component="layers-popover">
      <Popover
        open={open}
        onClose={() => setOpen(false)}
        align="right"
        ariaLabel="Canvas Layers Visibility"
        anchor={
          <Button
            variant="secondary"
            size="sm"
            aria-expanded={open}
            onClick={() => setOpen((o) => !o)}
          >
            <IconLayers />
            <span>Layers</span>
            {hiddenCount > 0 && <Badge tone="info">{5 - hiddenCount}/5</Badge>}
          </Button>
        }
      >
        <div className="layers-popover-panel">
          <span className="layers-popover-title">Plan Overlays</span>
          <Stack gap={1}>
            <CheckboxField
              id="layer-existing"
              label="Existing Conditions"
              checked={visibility.existingConditions}
              onChange={() => toggle("existingConditions")}
            />
            <CheckboxField
              id="layer-proposed"
              label="Proposed Framing & Openings"
              checked={visibility.proposedFraming}
              onChange={() => toggle("proposedFraming")}
            />
            <CheckboxField
              id="layer-rooms"
              label="Room Fills & Labels"
              checked={visibility.roomFills}
              onChange={() => toggle("roomFills")}
            />
            <CheckboxField
              id="layer-dims"
              label="Live Dimension Callouts"
              checked={visibility.dimensions}
              onChange={() => toggle("dimensions")}
            />
            <CheckboxField
              id="layer-compliance"
              label="Compliance & Clearance Zones"
              checked={visibility.complianceZones}
              onChange={() => toggle("complianceZones")}
            />
          </Stack>
          {hiddenCount > 0 && (
            <>
              <Divider />
              <Button
                variant="ghost"
                size="sm"
                onClick={() => onChange(DEFAULT_CANVAS_VISIBILITY)}
              >
                Show All Layers
              </Button>
            </>
          )}
        </div>
      </Popover>
    </div>
  );
}
