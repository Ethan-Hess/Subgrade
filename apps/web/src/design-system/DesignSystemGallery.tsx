import { getCanvasTheme } from "./tokens.js";
import { useTheme } from "./useTheme.js";
import {
  Badge,
  Button,
  Divider,
  FloatingBar,
  IconBathFixture,
  IconBeam,
  IconButton,
  IconElectricalPanel,
  IconFit,
  IconFoundation,
  IconMagnet,
  IconMeasure,
  IconMoon,
  IconOpening,
  IconPan,
  IconPlumbingStub,
  IconPost,
  IconRedo,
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
  PanelSection,
  Select,
  Stack,
} from "../ui/index.js";

export function DesignSystemGallery() {
  const { theme, toggleTheme } = useTheme();
  const canvasTheme = getCanvasTheme(theme);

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
    <div style={{ padding: "24px", maxWidth: "960px", margin: "0 auto" }}>
      <Stack gap={4}>
        <Inline gap={3} style={{ justifyContent: "space-between" }}>
          <div>
            <h1 style={{ margin: 0, fontSize: "20px" }}>Subgrade Design System</h1>
            <p style={{ margin: "4px 0 0", color: "var(--sg-text-muted)", fontSize: "13px" }}>
              Semantic tokens, typed primitives, and CAD swatches ({theme} theme)
            </p>
          </div>
          <Button variant="secondary" size="md" onClick={toggleTheme}>
            {theme === "light" ? <IconMoon /> : <IconSun />}
            Switch to {theme === "light" ? "Dark" : "Light"}
          </Button>
        </Inline>

        <Divider />

        <PanelSection title="Buttons & IconButtons">
          <Inline gap={2} style={{ flexWrap: "wrap" }}>
            <Button variant="primary">Primary</Button>
            <Button variant="secondary">Secondary</Button>
            <Button variant="ghost">Ghost</Button>
            <Button variant="danger">Danger</Button>
            <Button variant="primary" disabled>
              Disabled
            </Button>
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
          </Inline>
        </PanelSection>

        <PanelSection title="Badges & Shortcuts">
          <Inline gap={2} style={{ flexWrap: "wrap" }}>
            <Badge tone="neutral">Neutral</Badge>
            <Badge tone="pass">Pass · IRC Compliant</Badge>
            <Badge tone="warning">Warning · R305.1</Badge>
            <Badge tone="error">Error · R310.2</Badge>
            <Badge tone="info">Info</Badge>
            <Kbd>V</Kbd>
            <Kbd>W</Kbd>
            <Kbd>Esc</Kbd>
          </Inline>
        </PanelSection>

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

        <PanelSection title="Floating Contextual Bar">
          <div>
            <FloatingBar>
              <span>Opening Preset</span>
              <Select aria-label="Sample Preset" defaultValue="door-30">
                <option value="door-30">30&quot; Interior Door</option>
                <option value="egress-36">36&quot; Egress Window</option>
              </Select>
            </FloatingBar>
          </div>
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
  );
}
