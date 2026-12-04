import {
  eighthsToInches,
  segmentLengthEighths,
  type EighthInches,
  type FoundationWall,
  type Point2D,
} from "@subgrade/geometry";

export const PX_PER_INCH = 1.5;

export function toPx(eighths: EighthInches): number {
  return eighthsToInches(eighths) * PX_PER_INCH;
}

export function toEighths(px: number): number {
  return (px / PX_PER_INCH) * 8;
}

export function isClosedPolyline(path: readonly Point2D[]): boolean {
  if (path.length < 3) return false;
  const first = path[0]!;
  const last = path[path.length - 1]!;
  return first.x === last.x && first.y === last.y;
}

export interface ResolvedWallOffset {
  startPoint: Point2D;
  endPoint: Point2D;
  localOffsetEighths: EighthInches;
  baseOffsetEighths: EighthInches;
  thicknessIn: number;
  xPx: number;
  yPx: number;
  angleDeg: number;
}

export function resolveWallOffset(
  wallId: string,
  offsetEighths: EighthInches,
  foundationWalls: readonly FoundationWall[],
): ResolvedWallOffset | null {
  const host = foundationWalls.find((fw) => fw.id === wallId);
  if (!host || host.path.length < 2) {
    return null;
  }

  let remainingEighths = offsetEighths;
  let baseOffsetEighths = 0;
  const segCount = host.path.length - 1;

  for (let i = 0; i < segCount; i += 1) {
    const a = host.path[i]!;
    const b = host.path[i + 1]!;
    const segLen = segmentLengthEighths(a, b);
    if (segLen <= 0) continue;

    if (remainingEighths <= segLen || i === segCount - 1) {
      const localOffsetEighths = Math.max(0, Math.min(segLen, remainingEighths));
      const t = localOffsetEighths / segLen;
      return {
        startPoint: a,
        endPoint: b,
        localOffsetEighths,
        baseOffsetEighths,
        thicknessIn: host.thicknessIn,
        xPx: toPx(a.x + t * (b.x - a.x)),
        yPx: toPx(a.y + t * (b.y - a.y)),
        angleDeg: (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI,
      };
    }

    remainingEighths -= segLen;
    baseOffsetEighths += segLen;
  }

  return null;
}
