import { Button, Kbd, PanelSection } from "../ui/index.js";

interface HelpPopoverProps {
  onClose: () => void;
}

export function HelpPopover({ onClose }: HelpPopoverProps) {
  return (
    <div
      className="help-popover"
      role="dialog"
      aria-label="Controls and Workflow Guide"
    >
      <div className="help-popover-header">
        <strong>Controls &amp; Workflow Guide</strong>
        <Button variant="ghost" size="sm" onClick={onClose}>
          Close
        </Button>
      </div>

      <PanelSection title="Trackpad & Mouse Navigation">
        <div className="help-list">
          <div className="help-row">
            <span>Pan Up / Down / Left / Right</span>
            <span className="help-keys">2-Finger Scroll · Space+Drag</span>
          </div>
          <div className="help-row">
            <span>Zoom In / Out</span>
            <span className="help-keys">
              <Kbd>Shift</Kbd> + Scroll · Pinch
            </span>
          </div>
          <div className="help-row">
            <span>Ortho Angle Lock (45°/90°)</span>
            <span className="help-keys">
              Hold <Kbd>Shift</Kbd> while drawing
            </span>
          </div>
        </div>
      </PanelSection>

      <PanelSection title="How Subgrade Works">
        <ol className="help-steps">
          <li>
            <strong>Existing Site:</strong> Trace foundation walls, posts, beams, soffits, and
            utilities.
          </li>
          <li>
            <strong>Draw Proposed:</strong> Frame rooms with walls, doors, egress windows, and bath
            fixtures.
          </li>
          <li>
            <strong>Inspect &amp; Verify:</strong> Live Utah 2021 IRC compliance flags issues on the
            plan; Takeoff estimates lumber &amp; drywall.
          </li>
        </ol>
      </PanelSection>
    </div>
  );
}
