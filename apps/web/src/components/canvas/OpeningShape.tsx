import { memo } from "react";
import { Arc, Group, Line, Rect } from "react-konva";
import type Konva from "konva";
import {
  projectOpeningOnWall,
  segmentLengthEighths,
  type EighthInches,
  type FoundationWall,
  type FramedWall,
  type Point2D,
  type WallOpening,
} from "@subgrade/geometry";
import { getCanvasTheme, type CanvasTheme } from "../../design-system/tokens.js";
import { PX_PER_INCH, resolveWallOffset, toEighths, toPx } from "./canvasUnits.js";

interface HostSegmentGeometry {
  startPoint: Point2D;
  endPoint: Point2D;
  localOffsetEighths: EighthInches;
  thicknessIn: number;
  baseOffsetEighths: EighthInches;
}

export function resolveOpeningHostGeometry(
  opening: WallOpening,
  framedWalls: readonly FramedWall[],
  foundationWalls: readonly FoundationWall[],
): HostSegmentGeometry | null {
  const framed = framedWalls.find((w) => w.id === opening.wallId);
  if (framed) {
    return {
      startPoint: framed.startPoint,
      endPoint: framed.endPoint,
      localOffsetEighths: opening.offsetAlongWallEighths,
      thicknessIn: framed.studSize === "2x6" ? 5.5 : 3.5,
      baseOffsetEighths: 0,
    };
  }

  const resolved = resolveWallOffset(
    opening.wallId,
    opening.offsetAlongWallEighths,
    foundationWalls,
  );
  if (!resolved) {
    return null;
  }

  return {
    startPoint: resolved.startPoint,
    endPoint: resolved.endPoint,
    localOffsetEighths: resolved.localOffsetEighths,
    thicknessIn: resolved.thicknessIn,
    baseOffsetEighths: resolved.baseOffsetEighths,
  };
}

interface OpeningShapeProps {
  opening: WallOpening;
  framedWalls: readonly FramedWall[];
  foundationWalls: readonly FoundationWall[];
  canvasTheme?: CanvasTheme;
  isSelected?: boolean;
  isInteractive?: boolean;
  isPreview?: boolean;
  onSelect?: (openingId: string) => void;
  onMoveOffset?: (openingId: string, nextOffsetEighths: EighthInches) => void;
}

export const OpeningShape = memo(function OpeningShape({
  opening,
  framedWalls,
  foundationWalls,
  canvasTheme = getCanvasTheme("light"),
  isSelected = false,
  isInteractive = false,
  isPreview = false,
  onSelect,
  onMoveOffset,
}: OpeningShapeProps) {
  const host = resolveOpeningHostGeometry(opening, framedWalls, foundationWalls);
  if (!host) {
    return null;
  }

  const segLen = segmentLengthEighths(host.startPoint, host.endPoint);
  if (segLen <= 0) {
    return null;
  }

  const t = Math.min(1, Math.max(0, host.localOffsetEighths / segLen));
  const dx = host.endPoint.x - host.startPoint.x;
  const dy = host.endPoint.y - host.startPoint.y;

  const anchorX = toPx(host.startPoint.x + t * dx);
  const anchorY = toPx(host.startPoint.y + t * dy);
  const angleRad = Math.atan2(dy, dx);
  const angleDeg = (angleRad * 180) / Math.PI;

  const widthPx = opening.widthIn * PX_PER_INCH;
  const thickPx = host.thicknessIn * PX_PER_INCH;
  const halfThickPx = thickPx / 2;
  const strokeColor = isPreview
    ? canvasTheme.selection
    : isSelected
      ? canvasTheme.selection
      : canvasTheme.openingStroke;

  const hingeSide = opening.hingeSide ?? "left";
  const swingDirection = opening.swingDirection ?? "inward";

  const handleDragEnd = (e: Konva.KonvaEventObject<DragEvent>) => {
    if (!onMoveOffset) return;
    const node = e.target;
    const startX = node.x();
    const startY = node.y();
    // Convert dragged start-edge to opening center along wall direction
    const centerX = startX + (Math.cos(angleRad) * widthPx) / 2;
    const centerY = startY + (Math.sin(angleRad) * widthPx) / 2;

    const localOffset = projectOpeningOnWall(
      host.startPoint,
      host.endPoint,
      { x: toEighths(centerX), y: toEighths(centerY) },
      opening.widthIn,
    );
    // Reset node position to match authoritative host projection on next render
    node.position({ x: anchorX, y: anchorY });
    onMoveOffset(opening.id, host.baseOffsetEighths + localOffset);
  };

  return (
    <Group
      x={anchorX}
      y={anchorY}
      rotation={angleDeg}
      opacity={isPreview ? 0.65 : 1}
      draggable={isInteractive && !isPreview}
      listening={!isPreview}
      onClick={(e) => {
        if (!isInteractive || !onSelect) return;
        e.cancelBubble = true;
        onSelect(opening.id);
      }}
      onDragEnd={handleDragEnd}
    >
      {/* Wall break mask */}
      <Rect
        x={0}
        y={-halfThickPx - 1}
        width={widthPx}
        height={thickPx + 2}
        fill={canvasTheme.openingFill}
      />

      {opening.kind === "interior_door" && (() => {
        const hingeX = hingeSide === "right" ? widthPx : 0;
        const swingSign = swingDirection === "outward" ? -1 : 1;
        let arcRotation = 0;
        if (hingeSide === "left" && swingDirection === "inward") arcRotation = 0;
        else if (hingeSide === "left" && swingDirection === "outward") arcRotation = -90;
        else if (hingeSide === "right" && swingDirection === "inward") arcRotation = 90;
        else arcRotation = 180;

        return (
          <>
            {/* Jambs */}
            <Line
              points={[0, -halfThickPx, 0, halfThickPx]}
              stroke={strokeColor}
              strokeWidth={1.6}
            />
            <Line
              points={[widthPx, -halfThickPx, widthPx, halfThickPx]}
              stroke={strokeColor}
              strokeWidth={1.6}
            />
            {/* Door leaf */}
            <Line
              points={[hingeX, 0, hingeX, swingSign * widthPx]}
              stroke={strokeColor}
              strokeWidth={2}
            />
            {/* 90-degree swing arc */}
            <Arc
              x={hingeX}
              y={0}
              innerRadius={widthPx}
              outerRadius={widthPx}
              angle={90}
              rotation={arcRotation}
              stroke={isSelected ? canvasTheme.selection : canvasTheme.openingDoorLeaf}
              strokeWidth={1}
              dash={[4, 3]}
            />
          </>
        );
      })()}

      {opening.kind === "cased_opening" && (
        <>
          <Line
            points={[0, -halfThickPx, 0, halfThickPx]}
            stroke={strokeColor}
            strokeWidth={2}
          />
          <Line
            points={[3, -halfThickPx, 3, halfThickPx]}
            stroke={strokeColor}
            strokeWidth={1}
          />
          <Line
            points={[widthPx, -halfThickPx, widthPx, halfThickPx]}
            stroke={strokeColor}
            strokeWidth={2}
          />
          <Line
            points={[widthPx - 3, -halfThickPx, widthPx - 3, halfThickPx]}
            stroke={strokeColor}
            strokeWidth={1}
          />
          <Line
            points={[0, 0, widthPx, 0]}
            stroke={canvasTheme.foundationStroke}
            strokeWidth={1}
            dash={[4, 4]}
          />
        </>
      )}

      {opening.kind === "egress_window" && (
        <>
          <Rect
            x={0}
            y={-halfThickPx}
            width={widthPx}
            height={thickPx}
            fill={canvasTheme.openingWindowFill}
            stroke={isSelected ? canvasTheme.selection : canvasTheme.openingWindowStroke}
            strokeWidth={isSelected ? 2 : 1.4}
          />
          <Line
            points={[0, 0, widthPx, 0]}
            stroke={canvasTheme.openingWindowDetail}
            strokeWidth={1.5}
          />
          {opening.isEgress && (
            <Rect
              x={0}
              y={-halfThickPx - 36 * PX_PER_INCH}
              width={widthPx}
              height={36 * PX_PER_INCH}
              stroke={canvasTheme.openingSwingStroke}
              strokeWidth={1}
              dash={[4, 4]}
              fill={canvasTheme.openingSwingFill}
            />
          )}
        </>
      )}
    </Group>
  );
});
