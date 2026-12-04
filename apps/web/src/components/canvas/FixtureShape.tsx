import { memo, useState } from "react";
import { Circle, Ellipse, Group, Line, Rect } from "react-konva";
import type Konva from "konva";
import type { BathFixture, Point2D } from "@subgrade/geometry";
import { getCanvasTheme, type CanvasTheme } from "../../design-system/tokens.js";
import { PX_PER_INCH, toEighths, toPx } from "./canvasUnits.js";

interface FixtureShapeProps {
  fixture: BathFixture;
  canvasTheme?: CanvasTheme;
  isSelected?: boolean;
  isInteractive?: boolean;
  isPreview?: boolean;
  onSelect?: (fixtureId: string) => void;
  onMoveEnd?: (fixtureId: string, rawWorldPoint: Point2D) => void;
}

export const FixtureShape = memo(function FixtureShape({
  fixture,
  canvasTheme = getCanvasTheme("light"),
  isSelected = false,
  isInteractive = false,
  isPreview = false,
  onSelect,
  onMoveEnd,
}: FixtureShapeProps) {
  const [hovered, setHovered] = useState(false);

  const widthPx = fixture.widthIn * PX_PER_INCH;
  const depthPx = fixture.depthIn * PX_PER_INCH;
  const clearancePx = 21 * PX_PER_INCH;
  const showClearance = isSelected || hovered || isPreview;
  const strokeColor =
    isSelected || isPreview ? canvasTheme.selection : canvasTheme.fixtureStroke;

  const handleDragEnd = (e: Konva.KonvaEventObject<DragEvent>) => {
    if (!onMoveEnd) return;
    const rawPoint: Point2D = {
      x: toEighths(e.target.x()),
      y: toEighths(e.target.y()),
    };
    e.target.position({
      x: toPx(fixture.position.x),
      y: toPx(fixture.position.y),
    });
    onMoveEnd(fixture.id, rawPoint);
  };

  return (
    <Group
      x={toPx(fixture.position.x)}
      y={toPx(fixture.position.y)}
      rotation={fixture.rotationDeg}
      opacity={isPreview ? 0.65 : 1}
      draggable={isInteractive && !isPreview}
      listening={!isPreview}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onClick={(e) => {
        if (!isInteractive || !onSelect) return;
        e.cancelBubble = true;
        onSelect(fixture.id);
      }}
      onDragEnd={handleDragEnd}
    >
      {/* 21" Front Clearance Envelope (Layer 4 style indicator on hover/select/preview) */}
      {showClearance && (
        <Rect
          x={0}
          y={depthPx}
          width={widthPx}
          height={clearancePx}
          fill={canvasTheme.fixtureClearanceFill}
          stroke={canvasTheme.fixtureClearanceStroke}
          strokeWidth={1}
          dash={[4, 3]}
          listening={false}
        />
      )}

      {fixture.type === "toilet" && (
        <>
          {/* 30" envelope outline + 15" side centerline indicator */}
          <Rect
            x={0}
            y={0}
            width={widthPx}
            height={depthPx}
            stroke={isSelected ? canvasTheme.selection : canvasTheme.fixtureStrokeMuted}
            strokeWidth={isSelected ? 1.5 : 1}
            dash={[3, 3]}
            fill={canvasTheme.fixtureClearanceFill}
          />
          <Line
            points={[widthPx / 2, 0, widthPx / 2, depthPx]}
            stroke={canvasTheme.fixtureClearanceStroke}
            strokeWidth={0.8}
            dash={[3, 3]}
          />
          {/* Tank */}
          <Rect
            x={widthPx / 2 - 9 * PX_PER_INCH}
            y={2}
            width={18 * PX_PER_INCH}
            height={7.5 * PX_PER_INCH}
            rx={2}
            fill={canvasTheme.fixtureFill}
            stroke={strokeColor}
            strokeWidth={1.5}
          />
          {/* Bowl */}
          <Ellipse
            x={widthPx / 2}
            y={18 * PX_PER_INCH}
            radiusX={7.2 * PX_PER_INCH}
            radiusY={9.5 * PX_PER_INCH}
            fill={canvasTheme.fixtureFill}
            stroke={strokeColor}
            strokeWidth={1.5}
          />
        </>
      )}

      {fixture.type === "vanity" && (
        <>
          <Rect
            x={0}
            y={0}
            width={widthPx}
            height={depthPx}
            fill={canvasTheme.fixtureFill}
            stroke={strokeColor}
            strokeWidth={1.5}
          />
          <Ellipse
            x={widthPx / 2}
            y={depthPx * 0.55}
            radiusX={Math.min(widthPx * 0.28, 9 * PX_PER_INCH)}
            radiusY={depthPx * 0.28}
            fill={canvasTheme.fixtureFillSoft}
            stroke={strokeColor}
            strokeWidth={1.2}
          />
          <Circle
            x={widthPx / 2}
            y={depthPx * 0.2}
            radius={2}
            fill={strokeColor}
          />
        </>
      )}

      {fixture.type === "shower" && (
        <>
          <Rect
            x={0}
            y={0}
            width={widthPx}
            height={depthPx}
            fill={canvasTheme.fixtureFillSoft}
            stroke={strokeColor}
            strokeWidth={2}
          />
          <Rect
            x={3}
            y={3}
            width={widthPx - 6}
            height={depthPx - 6}
            stroke={strokeColor}
            strokeWidth={0.8}
          />
          <Line
            points={[3, 3, widthPx - 3, depthPx - 3]}
            stroke={canvasTheme.fixtureStrokeMuted}
            strokeWidth={1}
          />
          <Line
            points={[widthPx - 3, 3, 3, depthPx - 3]}
            stroke={canvasTheme.fixtureStrokeMuted}
            strokeWidth={1}
          />
          <Circle
            x={widthPx / 2}
            y={depthPx / 2}
            radius={3.5}
            fill={canvasTheme.fixtureFill}
            stroke={strokeColor}
            strokeWidth={1.2}
          />
        </>
      )}

      {fixture.type === "tub_shower" && (
        <>
          <Rect
            x={0}
            y={0}
            width={widthPx}
            height={depthPx}
            fill={canvasTheme.fixtureFill}
            stroke={strokeColor}
            strokeWidth={1.8}
          />
          <Rect
            x={4}
            y={4}
            width={widthPx - 8}
            height={depthPx - 8}
            rx={12}
            fill={canvasTheme.fixtureFillSoft}
            stroke={strokeColor}
            strokeWidth={1.2}
          />
          <Circle
            x={14}
            y={depthPx / 2}
            radius={3}
            fill={canvasTheme.fixtureFill}
            stroke={strokeColor}
            strokeWidth={1.2}
          />
        </>
      )}
    </Group>
  );
});
