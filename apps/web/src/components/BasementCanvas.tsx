import { useEffect, useRef, useState } from "react";
import { Circle, Layer, Line, Rect, Stage, Text } from "react-konva";
import type Konva from "konva";
import {
  eighthsToInches,
  inchesToEighths,
  snapPointToGrid,
  type BasementProject,
  type EighthInches,
  type Point2D,
} from "@subgrade/geometry";

interface BasementCanvasProps {
  project: BasementProject;
  snapStepEighths: EighthInches;
  onCursorMove: (point: Point2D) => void;
  onZoomChange: (scale: number) => void;
}

const PX_PER_INCH = 1.5;

function toPx(eighths: EighthInches): number {
  return eighthsToInches(eighths) * PX_PER_INCH;
}

function toEighths(px: number): number {
  return (px / PX_PER_INCH) * 8;
}

export function BasementCanvas({
  project,
  snapStepEighths,
  onCursorMove,
  onZoomChange,
}: BasementCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: 900, height: 640 });
  const [stagePos, setStagePos] = useState({ x: 70, y: 70 });
  const [scale, setScale] = useState(1);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const observer = new ResizeObserver((entries) => {
      const rect = entries[0]?.contentRect;
      if (rect) {
        setSize({
          width: Math.max(300, Math.floor(rect.width)),
          height: Math.max(300, Math.floor(rect.height)),
        });
      }
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const handleWheel = (e: Konva.KonvaEventObject<WheelEvent>) => {
    e.evt.preventDefault();
    const stage = e.target.getStage();
    if (!stage) return;

    const pointer = stage.getPointerPosition();
    if (!pointer) return;

    const scaleBy = 1.08;
    const oldScale = scale;
    const nextScale = e.evt.deltaY > 0 ? oldScale / scaleBy : oldScale * scaleBy;
    const clampedScale = Math.min(4, Math.max(0.35, nextScale));

    const mousePointTo = {
      x: (pointer.x - stagePos.x) / oldScale,
      y: (pointer.y - stagePos.y) / oldScale,
    };

    setScale(clampedScale);
    onZoomChange(clampedScale);
    setStagePos({
      x: pointer.x - mousePointTo.x * clampedScale,
      y: pointer.y - mousePointTo.y * clampedScale,
    });
  };

  const handleMouseMove = (e: Konva.KonvaEventObject<MouseEvent>) => {
    const stage = e.target.getStage();
    if (!stage) return;
    const pointer = stage.getPointerPosition();
    if (!pointer) return;

    const worldX = (pointer.x - stagePos.x) / scale;
    const worldY = (pointer.y - stagePos.y) / scale;
    const snapped = snapPointToGrid(
      { x: toEighths(worldX), y: toEighths(worldY) },
      snapStepEighths,
    );
    onCursorMove(snapped);
  };

  // Render 1-foot major grid lines over a 48' x 36' drafting area
  const gridLines: Array<{ key: string; points: number[]; major: boolean }> = [];
  const maxWidthIn = 576;
  const maxHeightIn = 432;
  for (let x = 0; x <= maxWidthIn; x += 12) {
    gridLines.push({
      key: `gx-${x}`,
      points: [x * PX_PER_INCH, 0, x * PX_PER_INCH, maxHeightIn * PX_PER_INCH],
      major: x % 48 === 0,
    });
  }
  for (let y = 0; y <= maxHeightIn; y += 12) {
    gridLines.push({
      key: `gy-${y}`,
      points: [0, y * PX_PER_INCH, maxWidthIn * PX_PER_INCH, y * PX_PER_INCH],
      major: y % 48 === 0,
    });
  }

  return (
    <div ref={containerRef} className="canvas-container">
      <Stage
        width={size.width}
        height={size.height}
        x={stagePos.x}
        y={stagePos.y}
        scaleX={scale}
        scaleY={scale}
        draggable
        onDragEnd={(e) => setStagePos({ x: e.target.x(), y: e.target.y() })}
        onWheel={handleWheel}
        onMouseMove={handleMouseMove}
      >
        <Layer listening={false}>
          {gridLines.map((line) => (
            <Line
              key={line.key}
              points={line.points}
              stroke={line.major ? "#cbd5e1" : "#e2e8f0"}
              strokeWidth={line.major ? 1 : 0.5}
            />
          ))}
        </Layer>

        <Layer>
          {project.existingConditions.foundationWalls.map((fw) => (
            <Line
              key={fw.id}
              points={fw.path.flatMap((pt) => [toPx(pt.x), toPx(pt.y)])}
              closed
              stroke="#334155"
              strokeWidth={fw.thicknessIn * PX_PER_INCH}
              fill="#f8fafc"
            />
          ))}

          {project.existingConditions.hvacSoffits.map((soffit) => (
            <Line
              key={soffit.id}
              points={soffit.path.flatMap((pt) => [toPx(pt.x), toPx(pt.y)])}
              stroke="rgba(59, 130, 246, 0.25)"
              strokeWidth={soffit.widthIn * PX_PER_INCH}
              dash={[8, 6]}
            />
          ))}

          {project.existingConditions.structuralBeams.map((beam) => (
            <Line
              key={beam.id}
              points={beam.path.flatMap((pt) => [toPx(pt.x), toPx(pt.y)])}
              stroke="#92400e"
              strokeWidth={beam.widthIn * PX_PER_INCH}
              opacity={0.55}
            />
          ))}

          {project.existingConditions.structuralPosts.map((post) => (
            <Circle
              key={post.id}
              x={toPx(post.position.x)}
              y={toPx(post.position.y)}
              radius={(post.diameterIn / 2) * PX_PER_INCH * 2}
              fill="#475569"
              stroke="#0f172a"
              strokeWidth={1.5}
            />
          ))}

          {project.existingConditions.utilities.plumbingStubOuts.map((stub) => (
            <Circle
              key={stub.id}
              x={toPx(stub.position.x)}
              y={toPx(stub.position.y)}
              radius={6}
              fill="#0284c7"
              stroke="#0369a1"
              strokeWidth={1.5}
            />
          ))}

          {project.existingConditions.utilities.mainElectricalPanel && (
            <Rect
              x={toPx(project.existingConditions.utilities.mainElectricalPanel.position.x)}
              y={toPx(project.existingConditions.utilities.mainElectricalPanel.position.y)}
              width={project.existingConditions.utilities.mainElectricalPanel.widthIn * PX_PER_INCH}
              height={10}
              fill="#eab308"
              stroke="#854d0e"
              strokeWidth={1}
            />
          )}

          {project.proposedLayers.framedWalls.map((wall) => (
            <Line
              key={wall.id}
              points={[
                toPx(wall.startPoint.x),
                toPx(wall.startPoint.y),
                toPx(wall.endPoint.x),
                toPx(wall.endPoint.y),
              ]}
              stroke="#0f172a"
              strokeWidth={4.5}
              lineCap="square"
            />
          ))}

          <Text
            x={toPx(project.existingConditions.foundationWalls[0]?.path[0]?.x ?? 0) + 18}
            y={toPx(project.existingConditions.foundationWalls[0]?.path[0]?.y ?? 0) + 22}
            text={`Main Living / Rec (CLG 7'-10")`}
            fontSize={13}
            fill="#1e293b"
          />
          <Text
            x={toPx(inchesToEighths(355))}
            y={toPx(inchesToEighths(255))}
            text={`Bathroom (CLG 7'-0")`}
            fontSize={13}
            fill="#0f766e"
          />
        </Layer>
      </Stage>
    </div>
  );
}
