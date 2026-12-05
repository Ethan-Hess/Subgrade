import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import {
  ArchitecturalLengthField,
  Badge,
  Button,
  CheckboxField,
  Dialog,
  EmptyState,
  NumericField,
  SegmentedControl,
  SelectField,
  Tabs,
  TextField,
} from "./index.js";

describe("Subgrade UI primitives & accessibility markup", () => {
  it("renders form fields with accessible labels, hints, and error alerts", () => {
    const html = renderToStaticMarkup(
      <div>
        <TextField
          id="proj-name"
          label="Project Name"
          value="Basement Finish"
          onChange={vi.fn()}
          hint="Displayed in title block"
        />
        <NumericField
          id="room-ceil"
          label="Ceiling (in)"
          value={84}
          onCommit={vi.fn()}
          error={'Below 84" IRC minimum'}
        />
        <ArchitecturalLengthField
          id="wall-len"
          label="Wall Length"
          valueEighths={1152}
          onCommitEighths={vi.fn()}
        />
        <SelectField id="room-use" label="Room Use" value="bedroom" onChange={vi.fn()}>
          <option value="bedroom">bedroom</option>
        </SelectField>
        <CheckboxField
          id="egress-ok"
          label="Operable Window"
          checked={true}
          onChange={vi.fn()}
        />
      </div>,
    );

    expect(html).toContain('for="proj-name"');
    expect(html).toContain("Displayed in title block");
    expect(html).toContain('aria-invalid="true"');
    expect(html).toContain('role="alert"');
    expect(html).toContain("Below 84&quot; IRC minimum");
    expect(html).toContain("12&#x27;-0&quot;");
    expect(html).toContain("Apply");
    expect(html).toContain('type="checkbox"');
  });

  it("renders Tabs, SegmentedControl, Dialog, EmptyState, and Badges with ARIA contracts", () => {
    const html = renderToStaticMarkup(
      <div>
        <Tabs
          ariaLabel="Sidebar Panels"
          activeId="inspector"
          onChange={vi.fn()}
          tabs={[
            {
              id: "inspector",
              label: "Inspector",
              tabId: "sidebar-tab-inspector",
              panelId: "sidebar-panel-inspector",
            },
            {
              id: "compliance",
              label: "Compliance",
              tabId: "sidebar-tab-compliance",
              panelId: "sidebar-panel-compliance",
            },
          ]}
        >
          <div id="sidebar-panel-inspector" role="tabpanel">
            Body
          </div>
        </Tabs>
        <SegmentedControl
          ariaLabel="Grid Snap"
          value="coarse"
          onChange={vi.fn()}
          options={[
            { value: "coarse", label: 'Snap 1"' },
            { value: "fine", label: 'Snap 1/4"' },
          ]}
        />
        <Dialog
          open={true}
          onClose={vi.fn()}
          title="New Project"
          description="Pick a starting template"
        >
          <p>Template options</p>
        </Dialog>
        <EmptyState
          title="No rooms resolved"
          description="Draw 4 connected walls to create a room."
          action={<Button variant="primary">Start</Button>}
        />
        <Badge tone="pass">PASS</Badge>
      </div>,
    );

    expect(html).toContain('role="tablist"');
    expect(html).toContain('aria-controls="sidebar-panel-inspector"');
    expect(html).toContain('aria-pressed="true"');
    expect(html).toContain('role="dialog"');
    expect(html).toContain('aria-modal="true"');
    expect(html).toContain("No rooms resolved");
    expect(html).toContain("sg-badge--pass");
  });
});
