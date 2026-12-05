import { useMemo } from "react";
import { Layer, Line } from "react-konva";
import { eighthsToInches } from "@subgrade/geometry";
import type { CanvasTheme } from "../../../design-system/tokens.js";
import { PX_PER_INCH, toEighths } from "../canvasUnits.js";

interface GridLayerProps {
  width: number;
  height: number;
  stageX: number;
  stageY: number;
  scale: number;
  canvasTheme: CanvasTheme;
}

export function GridLayer({
  width,
  height,
  stageX,
  stageY,
  scale,
  canvasTheme,
}: GridLayerProps) {
  const gridLines = useMemo(() => {
    const minXIn = Math.floor(eighthsToInches(toEighths(-stageX / scale)) / 12) * 12 - 24;
    const maxXIn =
      Math.ceil(eighthsToInches(toEighths((width - stageX) / scale)) / 12) * 12 + 24;
    const minYIn = Math.floor(eighthsToInches(toEighths(-stageY / scale)) / 12) * 12 - 24;
    const maxYIn =
      Math.ceil(eighthsToInches(toEighths((height - stageY) / scale)) / 12) * 12 + 24;

    const lines: Array<{ key: string; points: number[]; major: boolean }> = [];
    for (let x = minXIn; x <= maxXIn; x += 12) {
      lines.push({
        key: `gx-${x}`,
        points: [x * PX_PER_INCH, minYIn * PX_PER_INCH, x * PX_PER_INCH, maxYIn * PX_PER_INCH],
        major: ((x % 48) + 48) % 48 === 0,
      });
    }
    for (let y = minYIn; y <= maxYIn; y += 12) {
      lines.push({
        key: `gy-${y}`,
        points: [minXIn * PX_PER_INCH, y * PX_PER_INCH, maxXIn * PX_PER_INCH, y * PX_PER_INCH],
        major: ((y % 48) + 48) % 48 === 0,
      });
    }
    return lines;
  }, [height, scale, stageX, stageY, width]);

  return (
    <Layer listening={false}>
      {gridLines.map((line) => (
        <Line
          key={line.key}
          points={line.points}
          stroke={line.major ? canvasTheme.gridMajor : canvasTheme.gridMinor}
          strokeWidth={line.major ? 1 : 0.5}
          perfectDrawEnabled={false}
        />
      ))}
    </Layer>
  );
}
