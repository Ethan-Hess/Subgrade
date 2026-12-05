import type { ReactNode } from "react";
import { Circle, Group, Layer, Line, Rect, Text } from "react-konva";
import {
  formatArchitectural,
  isZeroLengthSegment,
  segmentLengthEighths,
  type BasementProject,
  type Point2D,
  type SnapKind,
  type WallOpening,
} from "@subgrade/geometry";
import type { CanvasTheme } from "../../../design-system/tokens.js";
import { getBathFixturePreset, getOpeningPreset } from "../../../presets/cadPresets.js";
import type { CadTool } from "../../../state/editorReducer.js";
import { findOpeningHostTarget } from "../canvasGeometry.js";
import { PX_PER_INCH, toPx } from "../canvasUnits.js";
import { FixtureShape } from "../FixtureShape.js";
import {
  AlignmentGuidesOverlay,
  computeAlignmentGuides,
} from "./AlignmentGuidesLayer.js";
import { OpeningShape } from "../OpeningShape.js";

interface DraftingHudLayerProps {
  project: BasementProject;
  canvasTheme: CanvasTheme;
  activeTool: CadTool;
  isSpaceDown: boolean;
  foundationDraft: readonly Point2D[];
  activeGhostSegment: { start: Point2D; end: Point2D } | null;
  cursorSnap: { point: Point2D; snapKind: SnapKind };
  openingPresetId: string;
  fixturePresetId: string;
  showDimensions?: boolean;
  isDrafting?: boolean;
  extraOverlay?: ReactNode;
}

export function DraftingHudLayer({
  project,
  canvasTheme,
  activeTool,
  isSpaceDown,
  foundationDraft,
  activeGhostSegment,
  cursorSnap,
  openingPresetId,
  fixturePresetId,
  showDimensions = true,
  isDrafting = false,
  extraOverlay,
}: DraftingHudLayerProps) {
  const alignmentGuides = isDrafting
    ? computeAlignmentGuides(cursorSnap.point, project)
    : [];

  return (
    <Layer listening={false}>
      {extraOverlay}
      <AlignmentGuidesOverlay guides={alignmentGuides} canvasTheme={canvasTheme} />

      {activeTool === "foundation" && foundationDraft.length > 0 && (
        <>
          <Line
            points={foundationDraft.flatMap((pt) => [toPx(pt.x), toPx(pt.y)])}
            stroke={canvasTheme.selection}
            strokeWidth={8 * PX_PER_INCH}
            opacity={0.4}
          />
          {foundationDraft.map((pt, idx) => (
            <Circle
              key={`fd-${idx}`}
              x={toPx(pt.x)}
              y={toPx(pt.y)}
              radius={4}
              fill={canvasTheme.selection}
            />
          ))}
        </>
      )}

      {activeGhostSegment &&
        !isZeroLengthSegment(activeGhostSegment.start, activeGhostSegment.end) && (() => {
          const { start, end } = activeGhostSegment;
          const x1 = toPx(start.x);
          const y1 = toPx(start.y);
          const x2 = toPx(end.x);
          const y2 = toPx(end.y);
          const lenEighths = Math.round(segmentLengthEighths(start, end));
          const label = formatArchitectural(lenEighths);
          const midX = (x1 + x2) / 2;
          const midY = (y1 + y2) / 2;
          const isMeasure = activeTool === "measure";

          return (
            <Group>
              <Line
                points={[x1, y1, x2, y2]}
                stroke={isMeasure ? canvasTheme.warningStroke : canvasTheme.selection}
                strokeWidth={isMeasure ? 2 : 3.5 * PX_PER_INCH}
                opacity={isMeasure ? 1 : 0.45}
                dash={[6, 4]}
              />
              {showDimensions && (
                <>
                  <Rect
                    x={midX - 38}
                    y={midY - 22}
                    width={76}
                    height={18}
                    rx={4}
                    fill={canvasTheme.proposedWallStroke}
                    opacity={0.88}
                  />
                  <Text
                    x={midX - 38}
                    y={midY - 19}
                    width={76}
                    align="center"
                    text={label}
                    fontSize={11}
                    fill={canvasTheme.handleFill}
                  />
                </>
              )}
            </Group>
          );
        })()}

      {activeTool === "opening" && (() => {
        const preset = getOpeningPreset(openingPresetId);
        const target = findOpeningHostTarget(
          cursorSnap.point,
          preset,
          project.proposedLayers.framedWalls,
          project.existingConditions.foundationWalls,
        );
        if (!target) return null;
        const previewOpening: WallOpening = {
          id: "__preview_opening__",
          wallId: target.wallId,
          kind: preset.kind,
          offsetAlongWallEighths: target.offsetAlongWallEighths,
          widthIn: preset.widthIn,
          heightIn: preset.heightIn,
          ...(preset.sillHeightIn !== undefined
            ? { sillHeightIn: preset.sillHeightIn }
            : {}),
          ...(preset.hingeSide !== undefined ? { hingeSide: preset.hingeSide } : {}),
          ...(preset.swingDirection !== undefined
            ? { swingDirection: preset.swingDirection }
            : {}),
          ...(preset.isEgress !== undefined ? { isEgress: preset.isEgress } : {}),
        };
        return (
          <OpeningShape
            opening={previewOpening}
            framedWalls={project.proposedLayers.framedWalls}
            foundationWalls={project.existingConditions.foundationWalls}
            canvasTheme={canvasTheme}
            isPreview
          />
        );
      })()}

      {activeTool === "bath_fixture" && (() => {
        const preset = getBathFixturePreset(fixturePresetId);
        return (
          <FixtureShape
            fixture={{
              id: "__preview_fixture__",
              roomId: "",
              type: preset.type,
              position: cursorSnap.point,
              widthIn: preset.widthIn,
              depthIn: preset.depthIn,
              rotationDeg: 0,
            }}
            canvasTheme={canvasTheme}
            isPreview
          />
        );
      })()}

      {activeTool !== "pan" && !isSpaceDown && (() => {
        const sx = toPx(cursorSnap.point.x);
        const sy = toPx(cursorSnap.point.y);

        if (cursorSnap.snapKind === "endpoint") {
          return (
            <Group>
              <Rect
                x={sx - 5}
                y={sy - 5}
                width={10}
                height={10}
                stroke={canvasTheme.snapEndpoint}
                strokeWidth={2}
              />
              <Text
                x={sx + 9}
                y={sy - 6}
                text="Endpoint"
                fontSize={10}
                fill={canvasTheme.snapEndpoint}
              />
            </Group>
          );
        }
        if (cursorSnap.snapKind === "midpoint") {
          return (
            <Group>
              <Line
                points={[sx, sy - 6, sx + 5.5, sy + 4.5, sx - 5.5, sy + 4.5]}
                closed
                stroke={canvasTheme.snapMidpoint}
                strokeWidth={2}
              />
              <Text
                x={sx + 9}
                y={sy - 6}
                text="Midpoint"
                fontSize={10}
                fill={canvasTheme.snapMidpoint}
              />
            </Group>
          );
        }
        if (cursorSnap.snapKind === "face") {
          return (
            <Group>
              <Line
                points={[sx, sy - 6, sx + 6, sy, sx, sy + 6, sx - 6, sy]}
                closed
                stroke={canvasTheme.snapFace}
                strokeWidth={2}
              />
              <Text
                x={sx + 9}
                y={sy - 6}
                text="Wall Face"
                fontSize={10}
                fill={canvasTheme.snapFace}
              />
            </Group>
          );
        }
        return (
          <Group>
            <Line
              points={[sx - 6, sy, sx + 6, sy]}
              stroke={canvasTheme.snapCrosshair}
              strokeWidth={1.2}
            />
            <Line
              points={[sx, sy - 6, sx, sy + 6]}
              stroke={canvasTheme.snapCrosshair}
              strokeWidth={1.2}
            />
          </Group>
        );
      })()}
    </Layer>
  );
}
