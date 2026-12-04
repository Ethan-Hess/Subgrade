import { distanceEighths, snapPointToGrid } from "./math.js";
import type { FoundationWall, FramedWall, Point2D, WallOpening } from "./types.js";
import { COARSE_SNAP_EIGHTHS, inchesToEighths, type EighthInches } from "./units.js";

export type SegmentIntersection =
  | { kind: "none" }
  | { kind: "point"; point: Point2D; tA: number; tB: number }
  | { kind: "collinear"; overlapStart: Point2D; overlapEnd: Point2D };

export type SnapKind = "endpoint" | "midpoint" | "face" | "grid";

export interface SnapSegmentTarget {
  id: string;
  startPoint: Point2D;
  endPoint: Point2D;
}

export interface SnapEndpointTarget {
  id?: string;
  point: Point2D;
}

export interface SnapOptions {
  framedWalls?: readonly FramedWall[];
  foundationWalls?: readonly FoundationWall[];
  extraSegments?: readonly SnapSegmentTarget[];
  extraEndpoints?: readonly SnapEndpointTarget[];
  gridStep?: EighthInches;
  thresholdEighths?: EighthInches;
  includeMidpoints?: boolean;
  includeFaces?: boolean;
}

export interface SnapResult {
  point: Point2D;
  snapKind: SnapKind;
  sourceEntityId?: string;
}

export interface SegmentProjection {
  point: Point2D;
  distanceEighths: number;
  t: number;
}

export function normalizeZero(value: number): number {
  return value === 0 ? 0 : value;
}

export function roundEighths(value: number): EighthInches {
  return normalizeZero(Math.round(value));
}

export function pointsEqual(a: Point2D, b: Point2D): boolean {
  return a.x === b.x && a.y === b.y;
}

export function segmentLengthEighths(a: Point2D, b: Point2D): number {
  return distanceEighths(a, b);
}

export function isZeroLengthSegment(a: Point2D, b: Point2D): boolean {
  return a.x === b.x && a.y === b.y;
}

/**
 * Computes the exact intersection of two 2D segments in integer `EighthInches`.
 * Non-grid intersection points are rounded deterministically without mutating inputs.
 */
export function segmentIntersection(
  a1: Point2D,
  a2: Point2D,
  b1: Point2D,
  b2: Point2D,
): SegmentIntersection {
  if (isZeroLengthSegment(a1, a2) || isZeroLengthSegment(b1, b2)) {
    return { kind: "none" };
  }

  const dAx = a2.x - a1.x;
  const dAy = a2.y - a1.y;
  const dBx = b2.x - b1.x;
  const dBy = b2.y - b1.y;

  const denom = dAx * dBy - dAy * dBx;
  const rx = b1.x - a1.x;
  const ry = b1.y - a1.y;

  if (denom === 0) {
    // Parallel; check collinearity via cross((b1 - a1), dA) === 0.
    const cross = rx * dAy - ry * dAx;
    if (cross !== 0) {
      return { kind: "none" };
    }

    const lenASq = dAx * dAx + dAy * dAy;
    const projB1 = (b1.x - a1.x) * dAx + (b1.y - a1.y) * dAy;
    const projB2 = (b2.x - a1.x) * dAx + (b2.y - a1.y) * dAy;

    const bMin =
      projB1 <= projB2
        ? { proj: projB1, pt: b1, tB: 0 }
        : { proj: projB2, pt: b2, tB: 1 };
    const bMax =
      projB1 <= projB2
        ? { proj: projB2, pt: b2, tB: 1 }
        : { proj: projB1, pt: b1, tB: 0 };

    if (bMax.proj < 0 || bMin.proj > lenASq) {
      return { kind: "none" };
    }

    if (bMax.proj === 0) {
      return {
        kind: "point",
        point: { x: a1.x, y: a1.y },
        tA: 0,
        tB: bMax.tB,
      };
    }

    if (bMin.proj === lenASq) {
      return {
        kind: "point",
        point: { x: a2.x, y: a2.y },
        tA: 1,
        tB: bMin.tB,
      };
    }

    const overlapStart: Point2D =
      bMin.proj >= 0 ? { x: bMin.pt.x, y: bMin.pt.y } : { x: a1.x, y: a1.y };
    const overlapEnd: Point2D =
      bMax.proj <= lenASq ? { x: bMax.pt.x, y: bMax.pt.y } : { x: a2.x, y: a2.y };

    if (pointsEqual(overlapStart, overlapEnd)) {
      return {
        kind: "point",
        point: overlapStart,
        tA: bMin.proj >= 0 ? bMin.proj / lenASq : 0,
        tB: bMin.proj >= 0 ? bMin.tB : bMax.tB,
      };
    }

    return {
      kind: "collinear",
      overlapStart,
      overlapEnd,
    };
  }

  const numA = rx * dBy - ry * dBx;
  const numB = rx * dAy - ry * dAx;

  const inRange =
    denom > 0
      ? numA >= 0 && numA <= denom && numB >= 0 && numB <= denom
      : numA <= 0 && numA >= denom && numB <= 0 && numB >= denom;

  if (!inRange) {
    return { kind: "none" };
  }

  let point: Point2D;
  if (numA === 0) {
    point = { x: a1.x, y: a1.y };
  } else if (numA === denom) {
    point = { x: a2.x, y: a2.y };
  } else if (numB === 0) {
    point = { x: b1.x, y: b1.y };
  } else if (numB === denom) {
    point = { x: b2.x, y: b2.y };
  } else {
    point = {
      x: roundEighths(a1.x + (numA * dAx) / denom),
      y: roundEighths(a1.y + (numA * dAy) / denom),
    };
  }

  return {
    kind: "point",
    point,
    tA: normalizeZero(numA / denom),
    tB: normalizeZero(numB / denom),
  };
}

export function isPointStrictlyOnCollinearSegment(
  pt: Point2D,
  a: Point2D,
  b: Point2D,
): boolean {
  const dX = b.x - a.x;
  const dY = b.y - a.y;
  const lenSq = dX * dX + dY * dY;
  if (lenSq === 0) {
    return false;
  }
  const rx = pt.x - a.x;
  const ry = pt.y - a.y;
  if (rx * dY - ry * dX !== 0) {
    return false;
  }
  const dot = rx * dX + ry * dY;
  return dot > 0 && dot < lenSq;
}

function canonicalSegmentKey(a: Point2D, b: Point2D): string {
  const aFirst = a.x < b.x || (a.x === b.x && a.y <= b.y);
  const minPt = aFirst ? a : b;
  const maxPt = aFirst ? b : a;
  return `${minPt.x},${minPt.y}|${maxPt.x},${maxPt.y}`;
}

function splitSingleWall(
  wall: FramedWall,
  splitPoints: readonly Point2D[],
  usedIds: Set<string>,
): FramedWall[] {
  if (isZeroLengthSegment(wall.startPoint, wall.endPoint)) {
    return [];
  }

  const dX = wall.endPoint.x - wall.startPoint.x;
  const dY = wall.endPoint.y - wall.startPoint.y;

  const candidates: Array<{ pt: Point2D; proj: number }> = [
    { pt: wall.startPoint, proj: 0 },
    ...splitPoints.map((pt) => ({
      pt,
      proj: (pt.x - wall.startPoint.x) * dX + (pt.y - wall.startPoint.y) * dY,
    })),
    { pt: wall.endPoint, proj: dX * dX + dY * dY },
  ];

  const totalLenSq = dX * dX + dY * dY;
  const interiorAndEndpoints = candidates.filter(
    (entry) => entry.proj >= 0 && entry.proj <= totalLenSq,
  );

  interiorAndEndpoints.sort((a, b) => {
    if (a.proj !== b.proj) {
      return a.proj - b.proj;
    }
    if (a.pt.x !== b.pt.x) {
      return a.pt.x - b.pt.x;
    }
    return a.pt.y - b.pt.y;
  });

  const vertices: Point2D[] = [];
  for (const entry of interiorAndEndpoints) {
    const last = vertices[vertices.length - 1];
    if (!last || !pointsEqual(last, entry.pt)) {
      vertices.push({ x: entry.pt.x, y: entry.pt.y });
    }
  }

  if (vertices.length < 2) {
    return [];
  }

  if (vertices.length === 2) {
    const startPoint = vertices[0]!;
    const endPoint = vertices[1]!;
    if (isZeroLengthSegment(startPoint, endPoint)) {
      return [];
    }
    usedIds.add(wall.id);
    return [{ ...wall, startPoint, endPoint }];
  }

  const result: FramedWall[] = [];
  for (let i = 0; i < vertices.length - 1; i += 1) {
    const startPoint = vertices[i]!;
    const endPoint = vertices[i + 1]!;
    if (isZeroLengthSegment(startPoint, endPoint)) {
      continue;
    }

    let candidateId = `${wall.id}__seg_${result.length}`;
    if (usedIds.has(candidateId)) {
      let suffix = 2;
      while (usedIds.has(`${candidateId}_${suffix}`)) {
        suffix += 1;
      }
      candidateId = `${candidateId}_${suffix}`;
    }
    usedIds.add(candidateId);

    result.push({
      ...wall,
      id: candidateId,
      startPoint,
      endPoint,
    });
  }

  return result;
}

/**
 * Inserts `incomingWall` into `existingWalls`, splitting both `incomingWall` and any
 * intersected `existingWalls` at T-junctions, X-crossings, and collinear overlaps.
 * Discards zero-length segments and deduplicates overlapping collinear spans.
 */
export function splitWallsAtIntersections(
  existingWalls: readonly FramedWall[],
  incomingWall: FramedWall,
): FramedWall[] {
  const validExisting = existingWalls.filter(
    (wall) => !isZeroLengthSegment(wall.startPoint, wall.endPoint),
  );

  if (isZeroLengthSegment(incomingWall.startPoint, incomingWall.endPoint)) {
    return validExisting.map((wall) => ({
      ...wall,
      startPoint: { ...wall.startPoint },
      endPoint: { ...wall.endPoint },
    }));
  }

  const existingSplits: Point2D[][] = validExisting.map(() => []);
  const incomingSplits: Point2D[] = [];
  const collinearIndices = new Set<number>();

  for (let i = 0; i < validExisting.length; i += 1) {
    const existing = validExisting[i]!;
    const hit = segmentIntersection(
      existing.startPoint,
      existing.endPoint,
      incomingWall.startPoint,
      incomingWall.endPoint,
    );

    if (hit.kind === "point") {
      existingSplits[i]!.push(hit.point);
      incomingSplits.push(hit.point);
    } else if (hit.kind === "collinear") {
      existingSplits[i]!.push(hit.overlapStart, hit.overlapEnd);
      incomingSplits.push(hit.overlapStart, hit.overlapEnd);
      collinearIndices.add(i);
    }
  }

  // Propagate split points along collinearly overlapping spans in both directions
  // so an intermediate T-junction on incomingWall also splits an overlapping existingWall.
  for (const idx of collinearIndices) {
    const existing = validExisting[idx]!;
    for (const pt of incomingSplits) {
      if (isPointStrictlyOnCollinearSegment(pt, existing.startPoint, existing.endPoint)) {
        existingSplits[idx]!.push(pt);
      }
    }
    for (const pt of existingSplits[idx]!) {
      if (
        isPointStrictlyOnCollinearSegment(
          pt,
          incomingWall.startPoint,
          incomingWall.endPoint,
        )
      ) {
        incomingSplits.push(pt);
      }
    }
  }

  const usedIds = new Set<string>();
  const seenKeys = new Set<string>();
  const output: FramedWall[] = [];

  for (let i = 0; i < validExisting.length; i += 1) {
    const pieces = splitSingleWall(validExisting[i]!, existingSplits[i]!, usedIds);
    for (const piece of pieces) {
      const key = canonicalSegmentKey(piece.startPoint, piece.endPoint);
      if (!seenKeys.has(key)) {
        seenKeys.add(key);
        output.push(piece);
      }
    }
  }

  const incomingPieces = splitSingleWall(incomingWall, incomingSplits, usedIds);
  for (const piece of incomingPieces) {
    const key = canonicalSegmentKey(piece.startPoint, piece.endPoint);
    if (!seenKeys.has(key)) {
      seenKeys.add(key);
      output.push(piece);
    }
  }

  return output;
}

/**
 * Re-anchors and clamps `WallOpening` records after `splitWallsAtIntersections` splits
 * or merges host walls, preserving each opening's physical position along the wall.
 */
export function reconcileOpeningsAfterWallSplit(
  openings: readonly WallOpening[],
  previousWalls: readonly FramedWall[],
  nextWalls: readonly FramedWall[],
): WallOpening[] {
  const nextById = new Map<string, FramedWall>();
  for (const wall of nextWalls) {
    nextById.set(wall.id, wall);
  }

  const prevById = new Map<string, FramedWall>();
  for (const wall of previousWalls) {
    prevById.set(wall.id, wall);
  }

  return openings.map((opening) => {
    const directHost = nextById.get(opening.wallId);
    if (directHost) {
      const wallLen = segmentLengthEighths(directHost.startPoint, directHost.endPoint);
      const maxOffset = Math.max(0, Math.floor(wallLen - inchesToEighths(opening.widthIn)));
      const clampedOffset = Math.max(
        0,
        Math.min(maxOffset, Math.round(opening.offsetAlongWallEighths)),
      );
      if (clampedOffset === opening.offsetAlongWallEighths) {
        return opening;
      }
      return {
        ...opening,
        offsetAlongWallEighths: clampedOffset,
      };
    }

    const prevHost = prevById.get(opening.wallId);
    if (!prevHost) {
      return opening;
    }

    const prevLen = segmentLengthEighths(prevHost.startPoint, prevHost.endPoint);
    const openingWidthEighths = inchesToEighths(opening.widthIn);
    const centerOffset = opening.offsetAlongWallEighths + openingWidthEighths / 2;
    const t = prevLen > 0 ? Math.max(0, Math.min(1, centerOffset / prevLen)) : 0;
    const worldCenter: Point2D = {
      x: roundEighths(
        prevHost.startPoint.x + t * (prevHost.endPoint.x - prevHost.startPoint.x),
      ),
      y: roundEighths(
        prevHost.startPoint.y + t * (prevHost.endPoint.y - prevHost.startPoint.y),
      ),
    };

    const pickClosest = (list: readonly FramedWall[]) => {
      let best: FramedWall | null = null;
      let bestDist = Infinity;
      for (const candidate of list) {
        const proj = projectPointOntoSegment(
          worldCenter,
          candidate.startPoint,
          candidate.endPoint,
        );
        if (proj.distanceEighths < bestDist) {
          bestDist = proj.distanceEighths;
          best = candidate;
        }
      }
      return { best, bestDist };
    };

    const childPrefix = `${prevHost.id}__seg_`;
    const childCandidates = nextWalls.filter((w) => w.id.startsWith(childPrefix));
    let { best: bestWall, bestDist } = pickClosest(childCandidates);

    if (!bestWall || bestDist > 0) {
      const collinearCandidates = nextWalls.filter(
        (w) =>
          !w.id.startsWith(childPrefix) &&
          segmentIntersection(
            prevHost.startPoint,
            prevHost.endPoint,
            w.startPoint,
            w.endPoint,
          ).kind === "collinear",
      );
      const collinearMatch = pickClosest(collinearCandidates);
      if (collinearMatch.best && collinearMatch.bestDist < bestDist) {
        bestWall = collinearMatch.best;
      }
    }

    if (!bestWall) {
      return opening;
    }

    const nextOffset = projectOpeningOnWall(
      bestWall.startPoint,
      bestWall.endPoint,
      worldCenter,
      opening.widthIn,
    );

    return {
      ...opening,
      wallId: bestWall.id,
      offsetAlongWallEighths: nextOffset,
    };
  });
}

/**
 * Projects `point` onto segment `(a, b)` clamped to `[0, 1]`, rounding to integer `EighthInches`.
 */
export function projectPointOntoSegment(
  point: Point2D,
  a: Point2D,
  b: Point2D,
): SegmentProjection {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lenSq = dx * dx + dy * dy;

  if (lenSq === 0) {
    const fallback = { x: a.x, y: a.y };
    return {
      point: fallback,
      distanceEighths: distanceEighths(point, fallback),
      t: 0,
    };
  }

  const rawT = ((point.x - a.x) * dx + (point.y - a.y) * dy) / lenSq;
  const t = Math.max(0, Math.min(1, rawT));

  const projected: Point2D =
    t === 0
      ? { x: a.x, y: a.y }
      : t === 1
        ? { x: b.x, y: b.y }
        : {
            x: roundEighths(a.x + t * dx),
            y: roundEighths(a.y + t * dy),
          };

  return {
    point: projected,
    distanceEighths: distanceEighths(point, projected),
    t: normalizeZero(t),
  };
}

function collectFoundationEdges(
  foundationWalls: readonly FoundationWall[],
): Array<{ id: string; startPoint: Point2D; endPoint: Point2D; thicknessIn: number }> {
  const edges: Array<{
    id: string;
    startPoint: Point2D;
    endPoint: Point2D;
    thicknessIn: number;
  }> = [];

  for (const fw of foundationWalls) {
    const { path } = fw;
    if (path.length < 2) {
      continue;
    }

    for (let i = 0; i < path.length - 1; i += 1) {
      const startPoint = path[i]!;
      const endPoint = path[i + 1]!;
      if (!isZeroLengthSegment(startPoint, endPoint)) {
        edges.push({ id: fw.id, startPoint, endPoint, thicknessIn: fw.thicknessIn });
      }
    }

    if (path.length >= 3) {
      const last = path[path.length - 1]!;
      const first = path[0]!;
      if (!isZeroLengthSegment(last, first)) {
        edges.push({
          id: fw.id,
          startPoint: last,
          endPoint: first,
          thicknessIn: fw.thicknessIn,
        });
      }
    }
  }

  return edges;
}

/**
 * Snaps a candidate cursor point in strict priority order:
 * 1. Wall / foundation endpoints (`"endpoint"`)
 * 2. Segment midpoints (`"midpoint"`)
 * 3. Wall centerlines or foundation faces (`"face"`)
 * 4. Grid fallback (`"grid"`)
 */
export function snapPointWithAnchorsAndFaces(
  candidate: Point2D,
  options: SnapOptions = {},
): SnapResult {
  const {
    framedWalls = [],
    foundationWalls = [],
    extraSegments = [],
    extraEndpoints = [],
    gridStep = COARSE_SNAP_EIGHTHS,
    thresholdEighths = 8,
    includeMidpoints = true,
    includeFaces = true,
  } = options;

  const foundationEdges = collectFoundationEdges(foundationWalls);

  // 1. Endpoints
  const endpoints: SnapEndpointTarget[] = [];
  for (const wall of framedWalls) {
    endpoints.push({ id: wall.id, point: wall.startPoint });
    endpoints.push({ id: wall.id, point: wall.endPoint });
  }
  for (const fw of foundationWalls) {
    for (const pt of fw.path) {
      endpoints.push({ id: fw.id, point: pt });
    }
  }
  for (const extra of extraEndpoints) {
    endpoints.push(extra);
  }

  let bestEndpoint: SnapResult | null = null;
  let bestEndpointDist = thresholdEighths;
  for (const target of endpoints) {
    const dist = distanceEighths(candidate, target.point);
    if (dist <= bestEndpointDist) {
      bestEndpointDist = dist;
      bestEndpoint = {
        point: { x: target.point.x, y: target.point.y },
        snapKind: "endpoint",
        ...(target.id !== undefined ? { sourceEntityId: target.id } : {}),
      };
    }
  }
  if (bestEndpoint) {
    return bestEndpoint;
  }

  // Collect segments for midpoints & faces
  const centerlineSegments: SnapSegmentTarget[] = [];
  for (const wall of framedWalls) {
    if (!isZeroLengthSegment(wall.startPoint, wall.endPoint)) {
      centerlineSegments.push({
        id: wall.id,
        startPoint: wall.startPoint,
        endPoint: wall.endPoint,
      });
    }
  }
  for (const edge of foundationEdges) {
    centerlineSegments.push({
      id: edge.id,
      startPoint: edge.startPoint,
      endPoint: edge.endPoint,
    });
  }
  for (const seg of extraSegments) {
    if (!isZeroLengthSegment(seg.startPoint, seg.endPoint)) {
      centerlineSegments.push(seg);
    }
  }

  // 2. Midpoints
  if (includeMidpoints) {
    let bestMidpoint: SnapResult | null = null;
    let bestMidpointDist = thresholdEighths;
    for (const seg of centerlineSegments) {
      const mid: Point2D = {
        x: roundEighths((seg.startPoint.x + seg.endPoint.x) / 2),
        y: roundEighths((seg.startPoint.y + seg.endPoint.y) / 2),
      };
      const dist = distanceEighths(candidate, mid);
      if (dist <= bestMidpointDist) {
        bestMidpointDist = dist;
        bestMidpoint = {
          point: mid,
          snapKind: "midpoint",
          sourceEntityId: seg.id,
        };
      }
    }
    if (bestMidpoint) {
      return bestMidpoint;
    }
  }

  // 3. Nearest centerline or foundation face projection
  if (includeFaces) {
    const faceSegments: SnapSegmentTarget[] = [...centerlineSegments];
    for (const edge of foundationEdges) {
      const len = segmentLengthEighths(edge.startPoint, edge.endPoint);
      if (len === 0 || edge.thicknessIn <= 0) {
        continue;
      }
      const halfThickEighths = inchesToEighths(edge.thicknessIn / 2);
      const nx = -(edge.endPoint.y - edge.startPoint.y) / len;
      const ny = (edge.endPoint.x - edge.startPoint.x) / len;
      const ox = roundEighths(nx * halfThickEighths);
      const oy = roundEighths(ny * halfThickEighths);

      faceSegments.push({
        id: edge.id,
        startPoint: { x: edge.startPoint.x + ox, y: edge.startPoint.y + oy },
        endPoint: { x: edge.endPoint.x + ox, y: edge.endPoint.y + oy },
      });
      faceSegments.push({
        id: edge.id,
        startPoint: { x: edge.startPoint.x - ox, y: edge.startPoint.y - oy },
        endPoint: { x: edge.endPoint.x - ox, y: edge.endPoint.y - oy },
      });
    }

    let bestFace: SnapResult | null = null;
    let bestFaceDist = thresholdEighths;
    for (const seg of faceSegments) {
      const proj = projectPointOntoSegment(candidate, seg.startPoint, seg.endPoint);
      if (proj.distanceEighths <= bestFaceDist) {
        bestFaceDist = proj.distanceEighths;
        bestFace = {
          point: proj.point,
          snapKind: "face",
          sourceEntityId: seg.id,
        };
      }
    }
    if (bestFace) {
      return bestFace;
    }
  }

  // 4. Grid fallback
  return {
    point: snapPointToGrid(candidate, gridStep),
    snapKind: "grid",
  };
}

/**
 * Constrains `end` relative to `start` to the nearest multiple of `stepDeg` (default 45°),
 * returning exact integer `EighthInches` coordinates.
 */
export function constrainSegmentAngle(
  start: Point2D,
  end: Point2D,
  stepDeg = 45,
): Point2D {
  if (isZeroLengthSegment(start, end) || stepDeg <= 0) {
    return { x: roundEighths(end.x), y: roundEighths(end.y) };
  }

  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const length = Math.hypot(dx, dy);
  const angleRad = Math.atan2(dy, dx);
  const stepRad = (stepDeg * Math.PI) / 180;
  const snappedAngle = Math.round(angleRad / stepRad) * stepRad;

  const rawCos = Math.cos(snappedAngle);
  const rawSin = Math.sin(snappedAngle);
  const cos = Math.abs(rawCos) < 1e-12 ? 0 : rawCos;
  const sin = Math.abs(rawSin) < 1e-12 ? 0 : rawSin;

  return {
    x: roundEighths(start.x + length * cos),
    y: roundEighths(start.y + length * sin),
  };
}

/**
 * Projects `cursor` as the center of an opening of `openingWidthIn` along the host wall
 * `(wallStart, wallEnd)` and returns a clamped integer `offsetAlongWallEighths` so the
 * opening never overhangs the wall endpoints.
 */
export function projectOpeningOnWall(
  wallStart: Point2D,
  wallEnd: Point2D,
  cursor: Point2D,
  openingWidthIn: number,
): EighthInches {
  const wallLen = segmentLengthEighths(wallStart, wallEnd);
  const openingWidthEighths = inchesToEighths(openingWidthIn);
  if (wallLen <= 0 || openingWidthEighths >= wallLen) {
    return 0;
  }

  const proj = projectPointOntoSegment(cursor, wallStart, wallEnd);
  const centerAlongWall = proj.t * wallLen;
  const rawStart = centerAlongWall - openingWidthEighths / 2;
  const maxOffset = Math.max(0, Math.floor(wallLen - openingWidthEighths));

  return roundEighths(Math.max(0, Math.min(maxOffset, rawStart)));
}
