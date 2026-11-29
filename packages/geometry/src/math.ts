import type { Point2D } from "./types.js";
import { COARSE_SNAP_EIGHTHS, type EighthInches } from "./units.js";

export function distanceEighths(a: Point2D, b: Point2D): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  return Math.hypot(dx, dy);
}

export function snapScalar(value: number, step: EighthInches = COARSE_SNAP_EIGHTHS): EighthInches {
  if (step <= 0) {
    return Math.round(value);
  }
  return Math.round(value / step) * step;
}

export function snapPointToGrid(
  point: Point2D,
  step: EighthInches = COARSE_SNAP_EIGHTHS,
): Point2D {
  return {
    x: snapScalar(point.x, step),
    y: snapScalar(point.y, step),
  };
}

/**
 * Snaps a candidate point to the closest existing anchor within `threshold` eighth-inches,
 * falling back to grid snapping when no anchor is within range.
 */
export function snapPointWithAnchors(
  candidate: Point2D,
  anchors: readonly Point2D[],
  gridStep: EighthInches = COARSE_SNAP_EIGHTHS,
  threshold: EighthInches = 8,
): Point2D {
  let nearest: Point2D | null = null;
  let minDistance = threshold;

  for (const anchor of anchors) {
    const dist = distanceEighths(candidate, anchor);
    if (dist <= minDistance) {
      minDistance = dist;
      nearest = anchor;
    }
  }

  return nearest ?? snapPointToGrid(candidate, gridStep);
}

/**
 * Computes the area of a simple 2D polygon using the shoelace formula (in square inches).
 */
export function polygonAreaSqIn(vertices: readonly Point2D[]): number {
  if (vertices.length < 3) {
    return 0;
  }

  let doubleAreaEighthsSq = 0;
  for (let i = 0; i < vertices.length; i += 1) {
    const current = vertices[i]!;
    const next = vertices[(i + 1) % vertices.length]!;
    doubleAreaEighthsSq += current.x * next.y - next.x * current.y;
  }

  // 1 sq inch = 8 * 8 = 64 sq eighth-inches
  return Math.abs(doubleAreaEighthsSq) / 2 / 64;
}
