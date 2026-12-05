import { Group, Line } from "react-konva";
import type { BasementProject, Point2D } from "@subgrade/geometry";
import type { CanvasTheme } from "../../../design-system/tokens.js";
import { toPx } from "../canvasUnits.js";

export interface AlignmentGuideSegment {
  key: string;
  points: [number, number, number, number];
}

/**
 * Finds orthogonal X/Y alignment guide segments matching existing wall endpoints
 * within `toleranceEighths` of the active cursor point.
 */
export function computeAlignmentGuides(
  cursorPoint: Point2D,
  project: BasementProject,
  toleranceEighths = 2,
): AlignmentGuideSegment[] {
  const anchors: Point2D[] = [];
  for (const wall of project.proposedLayers.framedWalls) {
    anchors.push(wall.startPoint, wall.endPoint);
  }
  for (const fw of project.existingConditions.foundationWalls) {
    anchors.push(...fw.path);
  }

  let matchX: Point2D | null = null;
  let matchY: Point2D | null = null;

  for (const pt of anchors) {
    if (!matchX && Math.abs(pt.x - cursorPoint.x) <= toleranceEighths && pt.y !== cursorPoint.y) {
      matchX = pt;
    }
    if (!matchY && Math.abs(pt.y - cursorPoint.y) <= toleranceEighths && pt.x !== cursorPoint.x) {
      matchY = pt;
    }
    if (matchX && matchY) break;
  }

  const guides: AlignmentGuideSegment[] = [];
  if (matchX) {
    guides.push({
      key: `align-x-${matchX.x}`,
      points: [toPx(matchX.x), toPx(matchX.y), toPx(cursorPoint.x), toPx(cursorPoint.y)],
    });
  }
  if (matchY) {
    guides.push({
      key: `align-y-${matchY.y}`,
      points: [toPx(matchY.x), toPx(matchY.y), toPx(cursorPoint.x), toPx(cursorPoint.y)],
    });
  }
  return guides;
}

export function AlignmentGuidesOverlay({
  guides,
  canvasTheme,
}: {
  guides: readonly AlignmentGuideSegment[];
  canvasTheme: CanvasTheme;
}) {
  if (guides.length === 0) return null;
  return (
    <Group listening={false}>
      {guides.map((guide) => (
        <Line
          key={guide.key}
          points={guide.points}
          stroke={canvasTheme.snapMidpoint}
          strokeWidth={1}
          dash={[4, 4]}
          opacity={0.75}
        />
      ))}
    </Group>
  );
}
