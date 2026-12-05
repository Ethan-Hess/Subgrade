import { useState } from "react";
import { getCanvasTheme } from "./tokens.js";
import { useTheme } from "./useTheme.js";
import {
  ArchitecturalLengthField,
  Badge,
  Button,
  CheckboxField,
  ChipButton,
  Dialog,
  Divider,
  EmptyState,
  FloatingBar,
  IconBathFixture,
  IconBeam,
  IconButton,
  IconCheckCircle,
  IconElectricalPanel,
  IconFit,
  IconFoundation,
  IconLayers,
  IconMagnet,
  IconMeasure,
  IconMoon,
  IconOpening,
  IconPan,
  IconPlumbingStub,
  IconPost,
  IconRedo,
  IconSearch,
  IconSelect,
  IconSoffit,
  IconSun,
  IconUndo,
  IconWall,
  IconWindowBuck,
  IconZoomIn,
  IconZoomOut,
  Inline,
  Kbd,
  NumericField,
  PanelSection,
  Popover,
  SegmentedControl,
  Select,
  SelectField,
  Stack,
  Tabs,
  TextField,
  ToastProvider,
  useToast,
} from "../ui/index.js";

function WorkbenchInner() {
  const { theme, toggleTheme } = useTheme();
  const canvasTheme = getCanvasTheme(theme);
  const { pushToast } = useToast();

  const [sampleText, setSampleText] = useState("Lower Level Suite");
  const [sampleNum, setSampleNum] = useState(84);
  const [sampleEighths, setSampleEighths] = useState(1152);
  const [sampleUse, setSampleUse] = useState("bedroom");
  const [sampleChecked, setSampleChecked] = useState(true);
  const [snapMode, setSnapMode] = useState<"coarse" | "fine">("coarse");
  const [activeTab, setActiveTab] = useState<"fields" | "overlays" | "tokens">("fields");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [popoverOpen, setPopoverOpen] = useState(false);

  const swatches: Array<[string, string]> = [
    ["Canvas BG", canvasTheme.background],
    ["Grid Major", canvasTheme.gridMajor],
    ["Foundation", canvasTheme.foundationStroke],
    ["Proposed Wall", canvasTheme.proposedWallStroke],
    ["Selection", canvasTheme.selection],
    ["Fixture", canvasTheme.fixtureStroke],
    ["Violation", canvasTheme.violationStroke],
    ["Warning", canvasTheme.warningStroke],
  ];

  return (
    <div
      style={{ padding: "24px", maxWidth: "1024px", margin: "0 auto" }}
      data-sg-component="design-system-workbench"
    >
      <Stack gap={4}>
        <Inline gap={3} style={{ justifyContent: "space-between", flexWrap: "wrap" }}>
          <div>
            <h1 style={{ margin: 0, fontSize: "20px" }}>Subgrade Design System Workbench</h1>
            <p style={{ margin: "4px 0 0", color: "var(--sg-text-muted)", fontSize: "13px" }}>
              Semantic tokens, typed primitives, overlays, and CAD swatches ({theme} theme)
            </p>
          </div>
          <Inline gap={2}>
            <Button
              variant="secondary"
              size="md"
              onClick={() =>
                pushToast({
                  title: "Saved to IndexedDB",
                  description: "Design system workbench toast verification.",
                  tone: "pass",
                })
              }
            >
              Trigger Toast
            </Button>
            <Button variant="primary" size="md" onClick={toggleTheme}>
              {theme === "light" ? <IconMoon /> : <IconSun />}
              Switch to {theme === "light" ? "Dark" : "Light"}
            </Button>
          </Inline>
        </Inline>

        <Tabs
          ariaLabel="Workbench Categories"
          activeId={activeTab}
          onChange={setActiveTab}
          tabs={[
            { id: "fields", label: "Primitives & Form Kit" },
            { id: "overlays", label: "Overlays & Empty States" },
            { id: "tokens", label: "CAD Icons & Swatches" },
          ]}
        >
          {activeTab === "fields" && (
            <div id="sg-panel-fields" role="tabpanel" aria-labelledby="sg-tab-fields">
              <Stack gap={3}>
                <PanelSection title="Buttons, Chips & IconButtons">
                  <Inline gap={2} style={{ flexWrap: "wrap" }}>
                    <Button variant="primary">Primary</Button>
                    <Button variant="secondary">Secondary</Button>
                    <Button variant="ghost">Ghost</Button>
                    <Button variant="danger">Danger</Button>
                    <Button variant="primary" disabled>
                      Disabled
                    </Button>
                    <ChipButton active>84&quot; Habitable</ChipButton>
                    <ChipButton>80&quot; Bath</ChipButton>
                    <IconButton aria-label="Undo">
                      <IconUndo />
                    </IconButton>
                    <IconButton aria-label="Redo">
                      <IconRedo />
                    </IconButton>
                    <IconButton aria-label="Wall Tool" active>
                      <IconWall />
                    </IconButton>
                    <IconButton aria-label="Anchor Snap" active size="sm">
                      <IconMagnet />
                    </IconButton>
                    <SegmentedControl
                      ariaLabel="Sample Snap Mode"
                      value={snapMode}
                      onChange={setSnapMode}
                      options={[
                        { value: "coarse", label: '1"' },
                        { value: "fine", label: '1/4"' },
                      ]}
                    />
                  </Inline>
                </PanelSection>

                <PanelSection title="Form Field States (Default, Error, Architectural)">
                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
                      gap: "12px",
                    }}
                  >
                    <TextField
                      id="wb-room-name"
                      label="Room Name"
                      value={sampleText}
                      onChange={setSampleText}
                      hint="Displayed in plan labels & PDF schedule"
                    />
                    <NumericField
                      id="wb-ceiling"
                      label="Ceiling Height (in)"
                      min={60}
                      value={sampleNum}
                      onCommit={setSampleNum}
                      error={sampleNum < 84 ? 'Below 84" habitable minimum (R305.1)' : null}
                    />
                    <ArchitecturalLengthField
                      id="wb-wall-len"
                      label="Wall Length"
                      valueEighths={sampleEighths}
                      onCommitEighths={setSampleEighths}
                    />
                    <SelectField
                      id="wb-use"
                      label="Target Use"
                      value={sampleUse}
                      onChange={(e) => setSampleUse(e.target.value)}
                    >
                      <option value="habitable">habitable</option>
                      <option value="bedroom">bedroom</option>
                      <option value="bathroom">bathroom</option>
                    </SelectField>
                  </div>
                  <CheckboxField
                    id="wb-egress"
                    label="Egress window meets 5.7 sq ft net clear opening"
                    checked={sampleChecked}
                    onChange={setSampleChecked}
                  />
                </PanelSection>

                <PanelSection title="Badges & Shortcuts">
                  <Inline gap={2} style={{ flexWrap: "wrap" }}>
                    <Badge tone="neutral">Neutral</Badge>
                    <Badge tone="pass">Pass · IRC Compliant</Badge>
                    <Badge tone="warning">Warning · R305.1</Badge>
                    <Badge tone="error">Error · R310.2</Badge>
                    <Badge tone="info">Info</Badge>
                    <Kbd>Cmd+K</Kbd>
                    <Kbd>V</Kbd>
                    <Kbd>W</Kbd>
                    <Kbd>Esc</Kbd>
                  </Inline>
                </PanelSection>
              </Stack>
            </div>
          )}

          {activeTab === "overlays" && (
            <div id="sg-panel-overlays" role="tabpanel" aria-labelledby="sg-tab-overlays">
              <Stack gap={3}>
                <PanelSection title="Dialogs, Popovers & Floating Bars">
                  <Inline gap={3} style={{ flexWrap: "wrap" }}>
                    <Button variant="primary" size="md" onClick={() => setDialogOpen(true)}>
                      Open Sample Dialog
                    </Button>
                    <Popover
                      open={popoverOpen}
                      onClose={() => setPopoverOpen(false)}
                      align="left"
                      ariaLabel="Sample Layers Popover"
                      anchor={
                        <Button
                          variant="secondary"
                          size="md"
                          onClick={() => setPopoverOpen((o) => !o)}
                        >
                          <IconLayers />
                          Toggle Popover
                        </Button>
                      }
                    >
                      <Stack gap={2}>
                        <strong style={{ fontSize: "12px" }}>Canvas Overlays</strong>
                        <CheckboxField
                          label="Existing Conditions"
                          checked={true}
                          onChange={() => {}}
                        />
                        <CheckboxField
                          label="Compliance Clearance Zones"
                          checked={true}
                          onChange={() => {}}
                        />
                      </Stack>
                    </Popover>
                    <FloatingBar>
                      <span>Opening Preset</span>
                      <Select aria-label="Sample Preset" defaultValue="door-30">
                        <option value="door-30">30&quot; Interior Door</option>
                        <option value="egress-36">36&quot; Egress Window</option>
                      </Select>
                    </FloatingBar>
                  </Inline>
                </PanelSection>

                <PanelSection title="Empty State">
                  <EmptyState
                    icon={<IconCheckCircle />}
                    title="Zero Code Findings"
                    description="All resolved rooms, egress windows, and bath clearances pass Utah 2021 IRC checks."
                    action={
                      <Button variant="secondary" size="sm">
                        <IconSearch />
                        Inspect Project
                      </Button>
                    }
                  />
                </PanelSection>
              </Stack>
            </div>
          )}

          {activeTab === "tokens" && (
            <div id="sg-panel-tokens" role="tabpanel" aria-labelledby="sg-tab-tokens">
              <Stack gap={3}>
                <PanelSection title="CAD Tool Icons">
                  <Inline gap={2} style={{ flexWrap: "wrap" }}>
                    <IconButton aria-label="Select" active><IconSelect /></IconButton>
                    <IconButton aria-label="Wall"><IconWall /></IconButton>
                    <IconButton aria-label="Foundation"><IconFoundation /></IconButton>
                    <IconButton aria-label="Opening"><IconOpening /></IconButton>
                    <IconButton aria-label="Bath Fixture"><IconBathFixture /></IconButton>
                    <IconButton aria-label="Measure"><IconMeasure /></IconButton>
                    <IconButton aria-label="Pan"><IconPan /></IconButton>
                    <IconButton aria-label="Post"><IconPost /></IconButton>
                    <IconButton aria-label="Beam"><IconBeam /></IconButton>
                    <IconButton aria-label="Soffit"><IconSoffit /></IconButton>
                    <IconButton aria-label="Panel"><IconElectricalPanel /></IconButton>
                    <IconButton aria-label="Stub"><IconPlumbingStub /></IconButton>
                    <IconButton aria-label="Window Buck"><IconWindowBuck /></IconButton>
                    <IconButton aria-label="Zoom In"><IconZoomIn /></IconButton>
                    <IconButton aria-label="Zoom Out"><IconZoomOut /></IconButton>
                    <IconButton aria-label="Fit"><IconFit /></IconButton>
                  </Inline>
                </PanelSection>

                <PanelSection title="Konva Canvas Swatches">
                  <Inline gap={3} style={{ flexWrap: "wrap" }}>
                    {swatches.map(([name, color]) => (
                      <div
                        key={name}
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: "8px",
                          padding: "6px 10px",
                          borderRadius: "var(--sg-radius-sm)",
                          border: "1px solid var(--sg-border-subtle)",
                          background: "var(--sg-bg-surface)",
                          fontSize: "12px",
                        }}
                      >
                        <span
                          style={{
                            width: "16px",
                            height: "16px",
                            borderRadius: "4px",
                            background: color,
                            border: "1px solid var(--sg-border-default)",
                          }}
                        />
                        <span>{name}</span>
                      </div>
                    ))}
                  </Inline>
                </PanelSection>
              </Stack>
            </div>
          )}
        </Tabs>

        <Divider />
      </Stack>

      <Dialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        title="Sample Workbench Dialog"
        description="Accessible modal with Escape dismissal and focus return."
        footer={
          <>
            <Button variant="ghost" size="md" onClick={() => setDialogOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" size="md" onClick={() => setDialogOpen(false)}>
              Confirm
            </Button>
          </>
        }
      >
        <p style={{ margin: 0, fontSize: "12.5px", color: "var(--sg-text-secondary)" }}>
          Dialogs in Subgrade inherit `--sg-bg-surface`, `--sg-border-default`, and focus rings
          automatically across Light and Dark themes.
        </p>
      </Dialog>
    </div>
  );
}

export function DesignSystemGallery() {
  return (
    <ToastProvider>
      <WorkbenchInner />
    </ToastProvider>
  );
}
