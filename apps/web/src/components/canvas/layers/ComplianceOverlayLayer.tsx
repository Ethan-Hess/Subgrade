import { Circle, Group, Layer, Line, Rect, Text } from "react-konva";
import type { BasementProject } from "@subgrade/geometry";
import type { RuleFinding } from "@subgrade/rule-engine";
import type { CanvasTheme } from "../../../design-system/tokens.js";
import { resolveWindowBuckPosition } from "../canvasGeometry.js";
import { PX_PER_INCH, toPx } from "../canvasUnits.js";
import { resolveOpeningCenterPx } from "../focusViewport.js";

interface ComplianceOverlayLayerProps {
  project: BasementProject;
  canvasTheme: CanvasTheme;
  highlightSet: ReadonlySet<string>;
  findings: readonly RuleFinding[];
  hoveredFinding: RuleFinding | null;
  visible?: boolean;
}

export function ComplianceOverlayLayer({
  project,
  canvasTheme,
  highlightSet,
  findings,
  hoveredFinding,
  visible = true,
}: ComplianceOverlayLayerProps) {
  const panel = project.existingConditions.utilities.mainElectricalPanel;

  return (
    <Layer listening={false} visible={visible}>
      {panel && (
        <Group>
          <Rect
            x={
              toPx(panel.position.x) -
              ((Math.max(30, panel.widthIn) - panel.widthIn) / 2) * PX_PER_INCH
            }
            y={toPx(panel.position.y) + 10}
            width={Math.max(30, panel.widthIn) * PX_PER_INCH}
            height={panel.requiredClearanceDepthIn * PX_PER_INCH}
            fill={canvasTheme.measureFill}
            stroke={canvasTheme.measureStroke}
            strokeWidth={1.5}
            dash={[6, 4]}
          />
          <Text
            x={toPx(panel.position.x) - 10}
            y={toPx(panel.position.y) + 16}
            text={`NEC 30"x36"`}
            fontSize={10}
            fill={canvasTheme.measureText}
          />
        </Group>
      )}

      {project.proposedLayers.rooms.map((room) => {
        if (!highlightSet.has(room.id) || !room.polygon || room.polygon.length < 3) {
          return null;
        }
        return (
          <Line
            key={`err-room-${room.id}`}
            points={room.polygon.flatMap((pt) => [toPx(pt.x), toPx(pt.y)])}
            closed
            stroke={canvasTheme.violationStroke}
            strokeWidth={2.5}
            dash={[6, 4]}
          />
        );
      })}

      {project.proposedLayers.framedWalls.map((wall) =>
        highlightSet.has(wall.id) ? (
          <Line
            key={`err-wall-${wall.id}`}
            points={[
              toPx(wall.startPoint.x),
              toPx(wall.startPoint.y),
              toPx(wall.endPoint.x),
              toPx(wall.endPoint.y),
            ]}
            stroke={canvasTheme.violationStroke}
            strokeWidth={8}
            opacity={0.45}
          />
        ) : null,
      )}

      {project.existingConditions.structuralBeams.map((beam) =>
        highlightSet.has(beam.id) ? (
          <Line
            key={`err-beam-${beam.id}`}
            points={beam.path.flatMap((pt) => [toPx(pt.x), toPx(pt.y)])}
            stroke={canvasTheme.violationStroke}
            strokeWidth={beam.widthIn * PX_PER_INCH + 4}
            opacity={0.4}
          />
        ) : null,
      )}

      {project.existingConditions.hvacSoffits.map((soffit) =>
        highlightSet.has(soffit.id) ? (
          <Line
            key={`err-soff-${soffit.id}`}
            points={soffit.path.flatMap((pt) => [toPx(pt.x), toPx(pt.y)])}
            stroke={canvasTheme.violationStroke}
            strokeWidth={soffit.widthIn * PX_PER_INCH + 4}
            opacity={0.35}
          />
        ) : null,
      )}

      {project.proposedLayers.bathFixtures.map((fixture) =>
        highlightSet.has(fixture.id) ? (
          <Circle
            key={`err-fixture-${fixture.id}`}
            x={toPx(fixture.position.x)}
            y={toPx(fixture.position.y)}
            radius={Math.max(fixture.widthIn, fixture.depthIn) * PX_PER_INCH * 0.65}
            stroke={canvasTheme.violationStroke}
            strokeWidth={2.5}
            dash={[6, 4]}
          />
        ) : null,
      )}

      {project.proposedLayers.openings.map((opening) => {
        if (!highlightSet.has(opening.id)) return null;
        const pos = resolveOpeningCenterPx(opening, project);
        if (!pos) return null;
        return (
          <Circle
            key={`err-opening-${opening.id}`}
            x={pos.x}
            y={pos.y}
            radius={(opening.widthIn * PX_PER_INCH) / 2 + 6}
            stroke={canvasTheme.violationStroke}
            strokeWidth={2.5}
            dash={[5, 3]}
          />
        );
      })}

      {panel && highlightSet.has(panel.id) && (
        <Rect
          x={toPx(panel.position.x) - 6}
          y={toPx(panel.position.y) - 6}
          width={panel.widthIn * PX_PER_INCH + 12}
          height={16}
          stroke={canvasTheme.violationStroke}
          strokeWidth={2.5}
          dash={[5, 3]}
        />
      )}

      {project.existingConditions.structuralPosts.map((post) => {
        if (!highlightSet.has(post.id)) return null;
        const r = Math.max(4, (post.diameterIn / 2) * PX_PER_INCH * 2) + 5;
        return (
          <Circle
            key={`err-post-${post.id}`}
            x={toPx(post.position.x)}
            y={toPx(post.position.y)}
            radius={r}
            stroke={canvasTheme.violationStroke}
            strokeWidth={2.5}
            dash={[5, 3]}
          />
        );
      })}

      {project.existingConditions.utilities.plumbingStubOuts.map((stub) =>
        highlightSet.has(stub.id) ? (
          <Circle
            key={`err-stub-${stub.id}`}
            x={toPx(stub.position.x)}
            y={toPx(stub.position.y)}
            radius={11}
            stroke={canvasTheme.violationStroke}
            strokeWidth={2.5}
            dash={[5, 3]}
          />
        ) : null,
      )}

      {project.existingConditions.windowBucks.map((buck) => {
        if (!highlightSet.has(buck.id)) return null;
        const pos = resolveWindowBuckPosition(
          buck.wallId,
          buck.offsetAlongWallIn,
          project.existingConditions.foundationWalls,
        );
        if (!pos) return null;
        const widthPx = buck.widthIn * PX_PER_INCH;
        return (
          <Group key={`err-wb-${buck.id}`} x={pos.x} y={pos.y} rotation={pos.angleDeg}>
            <Rect
              x={-4}
              y={-9}
              width={widthPx + 8}
              height={18}
              stroke={canvasTheme.violationStroke}
              strokeWidth={2.5}
              dash={[5, 3]}
            />
          </Group>
        );
      })}

      {findings.map((finding, idx) => {
        if (!finding.clearanceZone) return null;
        const zone = finding.clearanceZone;
        const isHovered =
          hoveredFinding !== null &&
          (hoveredFinding === finding ||
            (hoveredFinding.ruleId === finding.ruleId &&
              hoveredFinding.clearanceZone === finding.clearanceZone));
        const isWarning = finding.severity === "warning";
        const isInfo = finding.severity === "info";
        const stroke = isInfo
          ? canvasTheme.selection
          : isWarning
            ? canvasTheme.warningStroke
            : canvasTheme.violationStroke;
        const fill = isInfo
          ? isHovered
            ? canvasTheme.infoFillHover
            : canvasTheme.infoFill
          : isWarning
            ? isHovered
              ? canvasTheme.warningFillHover
              : canvasTheme.warningFill
            : isHovered
              ? canvasTheme.violationFillHover
              : canvasTheme.violationFill;
        return (
          <Group
            key={`cz-${finding.ruleId}-${idx}`}
            x={toPx(zone.x)}
            y={toPx(zone.y)}
            rotation={zone.rotationDeg ?? 0}
          >
            <Rect
              x={0}
              y={0}
              width={toPx(zone.width)}
              height={toPx(zone.height)}
              fill={fill}
              stroke={stroke}
              strokeWidth={isHovered ? 2.5 : 1.5}
              dash={[6, 4]}
            />
            <Text
              x={4}
              y={4}
              text={zone.label ?? finding.codeReference}
              fontSize={10}
              fontStyle="bold"
              fill={stroke}
            />
          </Group>
        );
      })}
    </Layer>
  );
}
