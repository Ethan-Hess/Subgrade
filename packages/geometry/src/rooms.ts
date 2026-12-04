import { polygonAreaSqIn } from "./math.js";
import {
  isPointStrictlyOnCollinearSegment,
  isZeroLengthSegment,
  pointsEqual,
  projectPointOntoSegment,
  roundEighths,
  segmentIntersection,
  segmentLengthEighths,
} from "./segments.js";
import type { BasementProject, Point2D, Room } from "./types.js";
import { EIGHTHS_PER_FOOT, inchesToEighths } from "./units.js";

export interface DetectedRoomPolygon {
  polygon: Point2D[];
  boundaryWallIds: string[];
  areaSqFt: number;
  perimeterLf: number;
}

export interface DetectRoomPolygonsOptions {
  /** Minimum enclosed area in sq ft before a cycle is discarded as a sliver (default `2`). */
  minAreaSqFt?: number;
  /**
   * Bridge non-furring degree-1 `FramedWall` endpoints landing within `fw.thicknessIn`
   * of a `FoundationWall` centerline onto that centerline (default `true`).
   */
  bridgeFoundationGap?: boolean;
}

interface SolverEdge {
  wallIds: string[];
  hasFoundation: boolean;
  hasFramed: boolean;
  allFurring: boolean;
  start: Point2D;
  end: Point2D;
}

interface InternalPolygon extends DetectedRoomPolygon {
  isFoundationOnly: boolean;
  isFurringOnly: boolean;
  hasFurringBoundary: boolean;
  hasFurringAndFoundation: boolean;
  minDimensionIn: number;
  grossAreaSqFt: number;
}

interface HalfEdge {
  from: Point2D;
  to: Point2D;
  fromKey: string;
  toKey: string;
  edgeIdx: number;
  twin: number;
  angle: number;
  outIdx: number;
}

function pointKey(pt: Point2D): string {
  return `${pt.x},${pt.y}`;
}

function canonicalEdgeKey(a: Point2D, b: Point2D): string {
  const aFirst = a.x < b.x || (a.x === b.x && a.y <= b.y);
  const minPt = aFirst ? a : b;
  const maxPt = aFirst ? b : a;
  return `${minPt.x},${minPt.y}|${maxPt.x},${maxPt.y}`;
}

function signedDoubleAreaEighthsSq(vertices: readonly Point2D[]): number {
  if (vertices.length < 3) {
    return 0;
  }
  let sum = 0;
  for (let i = 0; i < vertices.length; i += 1) {
    const curr = vertices[i]!;
    const next = vertices[(i + 1) % vertices.length]!;
    sum += curr.x * next.y - next.x * curr.y;
  }
  return sum;
}

function simplifyCollinearVertices(vertices: readonly Point2D[]): Point2D[] {
  if (vertices.length <= 3) {
    return vertices.map((p) => ({ x: p.x, y: p.y }));
  }

  let current = vertices.map((p) => ({ x: p.x, y: p.y }));
  let changed = true;

  while (changed && current.length > 3) {
    changed = false;
    const next: Point2D[] = [];
    const n = current.length;

    for (let i = 0; i < n; i += 1) {
      const prev = current[(i - 1 + n) % n]!;
      const curr = current[i]!;
      const succ = current[(i + 1) % n]!;

      const d1x = curr.x - prev.x;
      const d1y = curr.y - prev.y;
      const d2x = succ.x - curr.x;
      const d2y = succ.y - curr.y;

      const cross = d1x * d2y - d1y * d2x;
      const dot = d1x * d2x + d1y * d2y;
      if (cross === 0 && dot > 0) {
        changed = true;
      } else {
        next.push(curr);
      }
    }

    current = next;
  }

  return current;
}

function canonicalPolygonKey(vertices: readonly Point2D[]): string {
  if (vertices.length === 0) {
    return "";
  }
  let minIdx = 0;
  for (let i = 1; i < vertices.length; i += 1) {
    const v = vertices[i]!;
    const m = vertices[minIdx]!;
    if (v.x < m.x || (v.x === m.x && v.y < m.y)) {
      minIdx = i;
    }
  }
  const rotated: string[] = [];
  for (let i = 0; i < vertices.length; i += 1) {
    const pt = vertices[(minIdx + i) % vertices.length]!;
    rotated.push(pointKey(pt));
  }
  return rotated.join(";");
}

function boundingMinDimensionIn(vertices: readonly Point2D[]): number {
  if (vertices.length === 0) {
    return 0;
  }
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const pt of vertices) {
    if (pt.x < minX) minX = pt.x;
    if (pt.x > maxX) maxX = pt.x;
    if (pt.y < minY) minY = pt.y;
    if (pt.y > maxY) maxY = pt.y;
  }
  return Math.min(maxX - minX, maxY - minY) / 8;
}

/**
 * Computes the area-weighted centroid of a 2D polygon in integer `EighthInches`.
 */
export function polygonCentroid(polygon: readonly Point2D[]): Point2D {
  if (polygon.length === 0) {
    return { x: 0, y: 0 };
  }
  if (polygon.length < 3) {
    const sumX = polygon.reduce((acc, p) => acc + p.x, 0);
    const sumY = polygon.reduce((acc, p) => acc + p.y, 0);
    return {
      x: roundEighths(sumX / polygon.length),
      y: roundEighths(sumY / polygon.length),
    };
  }

  let doubleArea = 0;
  let cxSum = 0;
  let cySum = 0;

  for (let i = 0; i < polygon.length; i += 1) {
    const curr = polygon[i]!;
    const next = polygon[(i + 1) % polygon.length]!;
    const cross = curr.x * next.y - next.x * curr.y;
    doubleArea += cross;
    cxSum += (curr.x + next.x) * cross;
    cySum += (curr.y + next.y) * cross;
  }

  if (doubleArea === 0) {
    const sumX = polygon.reduce((acc, p) => acc + p.x, 0);
    const sumY = polygon.reduce((acc, p) => acc + p.y, 0);
    return {
      x: roundEighths(sumX / polygon.length),
      y: roundEighths(sumY / polygon.length),
    };
  }

  return {
    x: roundEighths(cxSum / (3 * doubleArea)),
    y: roundEighths(cySum / (3 * doubleArea)),
  };
}

/**
 * Tests whether `point` lies inside or on the boundary of `polygon`.
 */
export function pointInPolygon(
  point: Point2D,
  polygon: readonly Point2D[],
): boolean {
  if (polygon.length < 3) {
    return false;
  }

  for (let i = 0; i < polygon.length; i += 1) {
    const a = polygon[i]!;
    const b = polygon[(i + 1) % polygon.length]!;
    if (projectPointOntoSegment(point, a, b).distanceEighths === 0) {
      return true;
    }
  }

  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i, i += 1) {
    const pi = polygon[i]!;
    const pj = polygon[j]!;

    const intersects =
      pi.y > point.y !== pj.y > point.y &&
      point.x < ((pj.x - pi.x) * (point.y - pi.y)) / (pj.y - pi.y) + pi.x;

    if (intersects) {
      inside = !inside;
    }
  }

  return inside;
}

function buildSolverEdges(
  project: BasementProject,
  bridgeFoundationGap: boolean,
): SolverEdge[] {
  const foundationSegments: Array<{
    id: string;
    start: Point2D;
    end: Point2D;
    thicknessIn: number;
  }> = [];

  for (const fw of project.existingConditions.foundationWalls) {
    const { path } = fw;
    if (path.length < 2) {
      continue;
    }
    for (let i = 0; i < path.length - 1; i += 1) {
      const start = path[i]!;
      const end = path[i + 1]!;
      if (!isZeroLengthSegment(start, end)) {
        foundationSegments.push({
          id: fw.id,
          start: { ...start },
          end: { ...end },
          thicknessIn: fw.thicknessIn,
        });
      }
    }
    if (path.length >= 3) {
      const last = path[path.length - 1]!;
      const first = path[0]!;
      if (!isZeroLengthSegment(last, first)) {
        foundationSegments.push({
          id: fw.id,
          start: { ...last },
          end: { ...first },
          thicknessIn: fw.thicknessIn,
        });
      }
    }
  }

  const framedWalls = project.proposedLayers.framedWalls
    .filter((w) => !isZeroLengthSegment(w.startPoint, w.endPoint))
    .map((w) => ({
      ...w,
      startPoint: { ...w.startPoint },
      endPoint: { ...w.endPoint },
    }));

  if (bridgeFoundationGap && foundationSegments.length > 0 && framedWalls.length > 0) {
    const endpointCounts = new Map<string, number>();
    const addCount = (pt: Point2D) => {
      const key = pointKey(pt);
      endpointCounts.set(key, (endpointCounts.get(key) ?? 0) + 1);
    };

    for (const wall of framedWalls) {
      addCount(wall.startPoint);
      addCount(wall.endPoint);
    }
    for (const fSeg of foundationSegments) {
      addCount(fSeg.start);
      addCount(fSeg.end);
    }

    const tryBridgeEndpoint = (
      pt: Point2D,
      other: Point2D,
    ): Point2D => {
      if ((endpointCounts.get(pointKey(pt)) ?? 0) !== 1) {
        return pt;
      }

      const liesOnExistingSegment =
        foundationSegments.some(
          (fSeg) =>
            projectPointOntoSegment(pt, fSeg.start, fSeg.end).distanceEighths === 0,
        ) ||
        framedWalls.some((fw) =>
          isPointStrictlyOnCollinearSegment(pt, fw.startPoint, fw.endPoint),
        );
      if (liesOnExistingSegment) {
        return pt;
      }

      const wallDx = pt.x - other.x;
      const wallDy = pt.y - other.y;
      const wallLen = Math.hypot(wallDx, wallDy);
      if (wallLen === 0) {
        return pt;
      }

      let bestPoint: Point2D | null = null;
      let bestDist = Infinity;

      for (const fSeg of foundationSegments) {
        const maxGap = inchesToEighths(fSeg.thicknessIn) + 1;
        const proj = projectPointOntoSegment(pt, fSeg.start, fSeg.end);
        if (proj.distanceEighths === 0 || proj.distanceEighths > maxGap) {
          continue;
        }

        const fwDx = fSeg.end.x - fSeg.start.x;
        const fwDy = fSeg.end.y - fSeg.start.y;
        const fwLen = Math.hypot(fwDx, fwDy);
        if (fwLen === 0) {
          continue;
        }

        const cosTheta = Math.abs(
          (wallDx * fwDx + wallDy * fwDy) / (wallLen * fwLen),
        );
        // Only bridge walls approaching the foundation face at an angle,
        // never walls running parallel alongside it (such as furring runs).
        if (cosTheta <= 0.75 && proj.distanceEighths < bestDist) {
          bestDist = proj.distanceEighths;
          bestPoint = proj.point;
        }
      }

      return bestPoint ?? pt;
    };

    for (const wall of framedWalls) {
      if (wall.isFurringWall) {
        continue;
      }
      const nextStart = tryBridgeEndpoint(wall.startPoint, wall.endPoint);
      const nextEnd = tryBridgeEndpoint(wall.endPoint, wall.startPoint);
      wall.startPoint = nextStart;
      wall.endPoint = nextEnd;
    }
  }

  const rawEdges: SolverEdge[] = [
    ...foundationSegments.map((seg) => ({
      wallIds: [seg.id],
      hasFoundation: true,
      hasFramed: false,
      allFurring: false,
      start: seg.start,
      end: seg.end,
    })),
    ...framedWalls
      .filter((w) => !isZeroLengthSegment(w.startPoint, w.endPoint))
      .map((wall) => ({
        wallIds: [wall.id],
        hasFoundation: false,
        hasFramed: true,
        allFurring: wall.isFurringWall,
        start: wall.startPoint,
        end: wall.endPoint,
      })),
  ];

  // Split every edge at all pairwise intersections so T-junctions & crossings
  // form shared planar graph vertices.
  const splitLists: Point2D[][] = rawEdges.map(() => []);
  const collinearPairs: Array<[number, number]> = [];

  for (let i = 0; i < rawEdges.length; i += 1) {
    const a = rawEdges[i]!;
    for (let j = i + 1; j < rawEdges.length; j += 1) {
      const b = rawEdges[j]!;
      const hit = segmentIntersection(a.start, a.end, b.start, b.end);
      if (hit.kind === "point") {
        splitLists[i]!.push(hit.point);
        splitLists[j]!.push(hit.point);
      } else if (hit.kind === "collinear") {
        splitLists[i]!.push(hit.overlapStart, hit.overlapEnd);
        splitLists[j]!.push(hit.overlapStart, hit.overlapEnd);
        collinearPairs.push([i, j]);
      }
    }
  }

  for (const [i, j] of collinearPairs) {
    const a = rawEdges[i]!;
    const b = rawEdges[j]!;
    for (const pt of splitLists[j]!) {
      if (isPointStrictlyOnCollinearSegment(pt, a.start, a.end)) {
        splitLists[i]!.push(pt);
      }
    }
    for (const pt of splitLists[i]!) {
      if (isPointStrictlyOnCollinearSegment(pt, b.start, b.end)) {
        splitLists[j]!.push(pt);
      }
    }
  }

  const elementaryByKey = new Map<string, SolverEdge>();

  for (let i = 0; i < rawEdges.length; i += 1) {
    const edge = rawEdges[i]!;
    const dX = edge.end.x - edge.start.x;
    const dY = edge.end.y - edge.start.y;
    const totalLenSq = dX * dX + dY * dY;
    if (totalLenSq === 0) {
      continue;
    }

    const candidates = [
      { pt: edge.start, proj: 0 },
      ...splitLists[i]!.map((pt) => ({
        pt,
        proj: (pt.x - edge.start.x) * dX + (pt.y - edge.start.y) * dY,
      })),
      { pt: edge.end, proj: totalLenSq },
    ].filter((c) => c.proj >= 0 && c.proj <= totalLenSq);

    candidates.sort((a, b) => {
      if (a.proj !== b.proj) return a.proj - b.proj;
      if (a.pt.x !== b.pt.x) return a.pt.x - b.pt.x;
      return a.pt.y - b.pt.y;
    });

    const vertices: Point2D[] = [];
    for (const c of candidates) {
      const last = vertices[vertices.length - 1];
      if (!last || !pointsEqual(last, c.pt)) {
        vertices.push(c.pt);
      }
    }

    for (let k = 0; k < vertices.length - 1; k += 1) {
      const start = vertices[k]!;
      const end = vertices[k + 1]!;
      if (isZeroLengthSegment(start, end)) {
        continue;
      }

      const key = canonicalEdgeKey(start, end);
      const existing = elementaryByKey.get(key);
      if (existing) {
        for (const id of edge.wallIds) {
          if (!existing.wallIds.includes(id)) {
            existing.wallIds.push(id);
          }
        }
        existing.hasFoundation = existing.hasFoundation || edge.hasFoundation;
        existing.hasFramed = existing.hasFramed || edge.hasFramed;
        existing.allFurring = existing.allFurring && edge.allFurring;
      } else {
        elementaryByKey.set(key, {
          wallIds: [...edge.wallIds],
          hasFoundation: edge.hasFoundation,
          hasFramed: edge.hasFramed,
          allFurring: edge.allFurring,
          start,
          end,
        });
      }
    }
  }

  return Array.from(elementaryByKey.values());
}

function pruneDeadEndSpurs(edges: readonly SolverEdge[]): SolverEdge[] {
  const adjacency = new Map<string, Set<number>>();
  const active = edges.map(() => true);

  for (let i = 0; i < edges.length; i += 1) {
    const edge = edges[i]!;
    const uKey = pointKey(edge.start);
    const vKey = pointKey(edge.end);
    if (!adjacency.has(uKey)) adjacency.set(uKey, new Set());
    if (!adjacency.has(vKey)) adjacency.set(vKey, new Set());
    adjacency.get(uKey)!.add(i);
    adjacency.get(vKey)!.add(i);
  }

  const queue: string[] = [];
  for (const [vKey, incident] of adjacency.entries()) {
    if (incident.size === 1) {
      queue.push(vKey);
    }
  }

  while (queue.length > 0) {
    const vKey = queue.pop()!;
    const incident = adjacency.get(vKey);
    if (!incident || incident.size !== 1) {
      continue;
    }

    const edgeIdx = incident.values().next().value as number;
    if (!active[edgeIdx]) {
      continue;
    }

    active[edgeIdx] = false;
    const edge = edges[edgeIdx]!;
    const uKey = pointKey(edge.start);
    const wKey = pointKey(edge.end);
    const otherKey = uKey === vKey ? wKey : uKey;

    incident.delete(edgeIdx);
    const otherSet = adjacency.get(otherKey);
    if (otherSet) {
      otherSet.delete(edgeIdx);
      if (otherSet.size === 1) {
        queue.push(otherKey);
      }
    }
  }

  return edges.filter((_, idx) => active[idx]);
}

function extractMinimalPolygons(
  edges: readonly SolverEdge[],
  minAreaSqFt: number,
): DetectedRoomPolygon[] {
  if (edges.length < 3) {
    return [];
  }

  const halfEdges: HalfEdge[] = [];
  const outgoing = new Map<string, HalfEdge[]>();

  for (let edgeIdx = 0; edgeIdx < edges.length; edgeIdx += 1) {
    const edge = edges[edgeIdx]!;
    const u = edge.start;
    const v = edge.end;
    const uKey = pointKey(u);
    const vKey = pointKey(v);

    const h0Idx = halfEdges.length;
    const h1Idx = h0Idx + 1;

    const h0: HalfEdge = {
      from: u,
      to: v,
      fromKey: uKey,
      toKey: vKey,
      edgeIdx,
      twin: h1Idx,
      angle: Math.atan2(v.y - u.y, v.x - u.x),
      outIdx: -1,
    };
    const h1: HalfEdge = {
      from: v,
      to: u,
      fromKey: vKey,
      toKey: uKey,
      edgeIdx,
      twin: h0Idx,
      angle: Math.atan2(u.y - v.y, u.x - v.x),
      outIdx: -1,
    };

    halfEdges.push(h0, h1);

    if (!outgoing.has(uKey)) outgoing.set(uKey, []);
    if (!outgoing.has(vKey)) outgoing.set(vKey, []);
    outgoing.get(uKey)!.push(h0);
    outgoing.get(vKey)!.push(h1);
  }

  for (const list of outgoing.values()) {
    list.sort((a, b) => a.angle - b.angle);
    for (let i = 0; i < list.length; i += 1) {
      list[i]!.outIdx = i;
    }
  }

  const visited = new Uint8Array(halfEdges.length);
  const seenSignatures = new Set<string>();
  const rawFaces: InternalPolygon[] = [];

  for (let startIdx = 0; startIdx < halfEdges.length; startIdx += 1) {
    if (visited[startIdx]) {
      continue;
    }

    const cycleVertices: Point2D[] = [];
    const cycleEdgeIndices: number[] = [];
    let currIdx = startIdx;
    let closed = false;

    for (let step = 0; step <= halfEdges.length; step += 1) {
      if (visited[currIdx]) {
        closed = currIdx === startIdx;
        break;
      }

      visited[currIdx] = 1;
      const curr = halfEdges[currIdx]!;
      cycleVertices.push(curr.from);
      cycleEdgeIndices.push(curr.edgeIdx);

      const list = outgoing.get(curr.toKey);
      if (!list || list.length === 0) {
        break;
      }

      const twin = halfEdges[curr.twin]!;
      const nextOutIdx = (twin.outIdx - 1 + list.length) % list.length;
      const nextHalf = list[nextOutIdx]!;
      currIdx = halfEdges[nextHalf.twin]!.twin;
    }

    if (!closed || cycleVertices.length < 3) {
      continue;
    }

    // In Y-down CAD coordinates, interior minimal faces have positive signed area
    // while the unbounded outer perimeter face has negative signed area.
    const doubleSignedArea = signedDoubleAreaEighthsSq(cycleVertices);
    if (doubleSignedArea <= 0) {
      continue;
    }

    const areaSqIn = polygonAreaSqIn(cycleVertices);
    const areaSqFt = areaSqIn / 144;
    if (areaSqFt < minAreaSqFt) {
      continue;
    }

    const simplified = simplifyCollinearVertices(cycleVertices);
    if (simplified.length < 3) {
      continue;
    }

    const signature = canonicalPolygonKey(simplified);
    if (seenSignatures.has(signature)) {
      continue;
    }
    seenSignatures.add(signature);

    let totalEighths = 0;
    for (let i = 0; i < simplified.length; i += 1) {
      totalEighths += segmentLengthEighths(
        simplified[i]!,
        simplified[(i + 1) % simplified.length]!,
      );
    }

    const wallIdSet = new Set<string>();
    let isFoundationOnly = true;
    let isFurringOnly = true;
    let sawFoundation = false;
    let sawFurring = false;

    for (const eIdx of cycleEdgeIndices) {
      const edge = edges[eIdx]!;
      for (const id of edge.wallIds) {
        wallIdSet.add(id);
      }
      if (!edge.hasFoundation) {
        isFoundationOnly = false;
      }
      if (!edge.hasFramed || !edge.allFurring) {
        isFurringOnly = false;
      }
      if (edge.hasFoundation) sawFoundation = true;
      if (edge.allFurring) sawFurring = true;
    }

    const minDimIn = boundingMinDimensionIn(simplified);
    const hasFurringAndFoundation = sawFoundation && sawFurring;

    // Suppress narrow furring-wall air-gap cavities (< 12" wide) along foundation walls.
    if (hasFurringAndFoundation && minDimIn < 12) {
      continue;
    }

    rawFaces.push({
      polygon: simplified,
      boundaryWallIds: Array.from(wallIdSet),
      areaSqFt,
      perimeterLf: totalEighths / EIGHTHS_PER_FOOT,
      isFoundationOnly,
      isFurringOnly,
      hasFurringBoundary: sawFurring,
      hasFurringAndFoundation,
      minDimensionIn: minDimIn,
      grossAreaSqFt: areaSqFt,
    });
  }

  const isFaceContainedIn = (
    inner: InternalPolygon,
    outer: InternalPolygon,
  ): boolean => {
    if (inner === outer || inner.grossAreaSqFt >= outer.grossAreaSqFt) {
      return false;
    }
    return (
      pointInPolygon(polygonCentroid(inner.polygon), outer.polygon) &&
      inner.polygon.every((pt) => pointInPolygon(pt, outer.polygon))
    );
  };

  // If interior rooms bounded by furring walls sit inside a foundation-only
  // outer loop and cover >= 75% of its area, suppress the outer foundation shell.
  const filtered = rawFaces.filter((face) => {
    if (!face.isFoundationOnly) {
      return true;
    }
    const containedInterior = rawFaces.filter(
      (inner) => !inner.isFoundationOnly && isFaceContainedIn(inner, face),
    );
    if (
      containedInterior.length === 0 ||
      !containedInterior.some((inner) => inner.hasFurringBoundary || inner.isFurringOnly)
    ) {
      return true;
    }
    const topLevelInterior = containedInterior.filter(
      (inner) =>
        !containedInterior.some((other) => isFaceContainedIn(inner, other)),
    );
    const coveredAreaSqFt = topLevelInterior.reduce(
      (sum, inner) => sum + inner.grossAreaSqFt,
      0,
    );
    return coveredAreaSqFt / face.grossAreaSqFt < 0.75;
  });

  // Subtract contained CW island/hole polygon areas from their immediate
  // enclosing CW room face.
  for (const inner of filtered) {
    let immediateParent: InternalPolygon | null = null;
    for (const candidate of filtered) {
      if (!isFaceContainedIn(inner, candidate)) {
        continue;
      }
      if (
        !immediateParent ||
        candidate.grossAreaSqFt < immediateParent.grossAreaSqFt
      ) {
        immediateParent = candidate;
      }
    }
    if (immediateParent) {
      immediateParent.areaSqFt = Math.max(
        0,
        immediateParent.areaSqFt - inner.grossAreaSqFt,
      );
    }
  }

  filtered.sort((a, b) => {
    const ca = polygonCentroid(a.polygon);
    const cb = polygonCentroid(b.polygon);
    if (ca.y !== cb.y) return ca.y - cb.y;
    if (ca.x !== cb.x) return ca.x - cb.x;
    return b.areaSqFt - a.areaSqFt;
  });

  return filtered.map(({ polygon, boundaryWallIds, areaSqFt, perimeterLf }) => ({
    polygon,
    boundaryWallIds,
    areaSqFt,
    perimeterLf,
  }));
}

/**
 * Extracts all minimal closed room polygons from `FoundationWall` and `FramedWall`
 * graphs in `project`, pruning dead-end spur walls and discarding the unbounded outer face.
 *
 * Behavior for furring walls & foundation thickness offsets:
 * - Non-furring (`isFurringWall: false`) free endpoints landing within `fw.thicknessIn`
 *   of a `FoundationWall` centerline at an angle (`|cos θ| <= 0.75`) are bridged onto the
 *   foundation centerline internally without mutating `proposedLayers.framedWalls`.
 * - Furring walls (`isFurringWall: true`) are never bridged to foundation walls; standalone
 *   closed furring loops suppress redundant outer foundation shells when covering `>= 75%`
 *   of the foundation area, and micro-sliver cavities (`areaSqFt < minAreaSqFt` or `< 12"`
 *   furring-to-foundation gaps) are discarded.
 */
export function detectRoomPolygons(
  project: BasementProject,
  options: DetectRoomPolygonsOptions = {},
): DetectedRoomPolygon[] {
  const { minAreaSqFt = 2, bridgeFoundationGap = true } = options;
  const solverEdges = buildSolverEdges(project, bridgeFoundationGap);
  const prunedEdges = pruneDeadEndSpurs(solverEdges);
  return extractMinimalPolygons(prunedEdges, minAreaSqFt);
}

function baseWallId(wallId: string): string {
  const idx = wallId.indexOf("__seg_");
  return idx >= 0 ? wallId.slice(0, idx) : wallId;
}

function jaccardScore(a: readonly string[], b: readonly string[]): number {
  if (a.length === 0 || b.length === 0) {
    return 0;
  }
  const setA = new Set(a);
  const setB = new Set(b);
  let intersection = 0;
  for (const item of setA) {
    if (setB.has(item)) {
      intersection += 1;
    }
  }
  const union = setA.size + setB.size - intersection;
  return union === 0 ? 0 : intersection / union;
}

/**
 * Resolves closed room polygons from `project` and reconciles user-edited `Room`
 * metadata (`name`, `targetUse`, `finishedCeilingHeightIn`, `phase`, etc.) via
 * 1-to-1 matching on `boundaryWallIds` Jaccard overlap, existing centroid containment,
 * or referenced wall midpoint containment.
 */
export function reconcileRooms(
  project: BasementProject,
  options: DetectRoomPolygonsOptions = {},
): Room[] {
  const detected = detectRoomPolygons(project, options);
  const existingRooms = project.proposedLayers.rooms;

  const wallSegmentsById = new Map<
    string,
    Array<{ start: Point2D; end: Point2D }>
  >();
  for (const fw of project.existingConditions.foundationWalls) {
    const segs: Array<{ start: Point2D; end: Point2D }> = [];
    for (let i = 0; i < fw.path.length - 1; i += 1) {
      const start = fw.path[i]!;
      const end = fw.path[i + 1]!;
      if (!isZeroLengthSegment(start, end)) {
        segs.push({ start, end });
      }
    }
    if (fw.path.length >= 3) {
      const last = fw.path[fw.path.length - 1]!;
      const first = fw.path[0]!;
      if (!isZeroLengthSegment(last, first)) {
        segs.push({ start: last, end: first });
      }
    }
    if (segs.length > 0) {
      wallSegmentsById.set(fw.id, segs);
    }
  }
  for (const wall of project.proposedLayers.framedWalls) {
    wallSegmentsById.set(wall.id, [
      { start: wall.startPoint, end: wall.endPoint },
    ]);
  }

  interface MatchCandidate {
    cycleIdx: number;
    existingIdx: number;
    tier: number;
    score: number;
    areaDiff: number;
    cycleAreaSqFt: number;
  }

  const candidates: MatchCandidate[] = [];

  for (let cIdx = 0; cIdx < detected.length; cIdx += 1) {
    const cycle = detected[cIdx]!;
    const cycleBaseIds = cycle.boundaryWallIds.map(baseWallId);

    for (let eIdx = 0; eIdx < existingRooms.length; eIdx += 1) {
      const existing = existingRooms[eIdx]!;
      const areaDiff =
        existing.areaSqFt !== undefined
          ? Math.abs(existing.areaSqFt - cycle.areaSqFt)
          : cycle.areaSqFt;

      const hasCentroidInside =
        existing.polygon !== undefined &&
        existing.polygon.length >= 3 &&
        pointInPolygon(polygonCentroid(existing.polygon), cycle.polygon);

      const exactOverlap = jaccardScore(cycle.boundaryWallIds, existing.boundaryWallIds);
      const baseOverlap = jaccardScore(
        cycleBaseIds,
        existing.boundaryWallIds.map(baseWallId),
      );

      if (exactOverlap > 0 || baseOverlap > 0) {
        const wallScore = exactOverlap > 0 ? exactOverlap : baseOverlap * 0.85;
        candidates.push({
          cycleIdx: cIdx,
          existingIdx: eIdx,
          tier: 1,
          score: wallScore + (hasCentroidInside ? 1 : 0),
          areaDiff,
          cycleAreaSqFt: cycle.areaSqFt,
        });
        continue;
      }

      if (hasCentroidInside) {
        const prevArea = existing.areaSqFt ?? cycle.areaSqFt;
        const areaRatio =
          Math.max(prevArea, cycle.areaSqFt) > 0
            ? Math.min(prevArea, cycle.areaSqFt) / Math.max(prevArea, cycle.areaSqFt)
            : 1;
        candidates.push({
          cycleIdx: cIdx,
          existingIdx: eIdx,
          tier: 2,
          score: areaRatio,
          areaDiff,
          cycleAreaSqFt: cycle.areaSqFt,
        });
        continue;
      }

      const hasWallMidpointInside = existing.boundaryWallIds.some((wallId) => {
        const segments = wallSegmentsById.get(wallId);
        if (!segments) {
          return false;
        }
        return segments.some((seg) => {
          const mid: Point2D = {
            x: roundEighths((seg.start.x + seg.end.x) / 2),
            y: roundEighths((seg.start.y + seg.end.y) / 2),
          };
          return pointInPolygon(mid, cycle.polygon);
        });
      });

      if (hasWallMidpointInside) {
        candidates.push({
          cycleIdx: cIdx,
          existingIdx: eIdx,
          tier: 3,
          score: 1 / Math.max(1, cycle.areaSqFt),
          areaDiff,
          cycleAreaSqFt: cycle.areaSqFt,
        });
      }
    }
  }

  candidates.sort((a, b) => {
    if (a.tier !== b.tier) return a.tier - b.tier;
    if (a.score !== b.score) return b.score - a.score;
    if (a.areaDiff !== b.areaDiff) return a.areaDiff - b.areaDiff;
    if (a.cycleAreaSqFt !== b.cycleAreaSqFt) return a.cycleAreaSqFt - b.cycleAreaSqFt;
    if (a.cycleIdx !== b.cycleIdx) return a.cycleIdx - b.cycleIdx;
    return a.existingIdx - b.existingIdx;
  });

  const assignedExistingByCycle = new Map<number, Room>();
  const usedExisting = new Set<number>();

  for (const candidate of candidates) {
    if (
      assignedExistingByCycle.has(candidate.cycleIdx) ||
      usedExisting.has(candidate.existingIdx)
    ) {
      continue;
    }
    usedExisting.add(candidate.existingIdx);
    assignedExistingByCycle.set(
      candidate.cycleIdx,
      existingRooms[candidate.existingIdx]!,
    );
  }

  const usedIds = new Set<string>();
  const usedNames = new Set<string>();
  for (const matched of assignedExistingByCycle.values()) {
    usedIds.add(matched.id);
    usedNames.add(matched.name);
  }

  let nextIdCounter = 1;
  let nextNameCounter = 1;

  const allocateRoomId = (): string => {
    while (usedIds.has(`room_${nextIdCounter}`)) {
      nextIdCounter += 1;
    }
    const id = `room_${nextIdCounter}`;
    usedIds.add(id);
    nextIdCounter += 1;
    return id;
  };

  const allocateRoomName = (): string => {
    while (usedNames.has(`Room ${nextNameCounter}`)) {
      nextNameCounter += 1;
    }
    const name = `Room ${nextNameCounter}`;
    usedNames.add(name);
    nextNameCounter += 1;
    return name;
  };

  return detected.map((cycle, idx) => {
    const matched = assignedExistingByCycle.get(idx);
    if (matched) {
      return {
        ...matched,
        boundaryWallIds: cycle.boundaryWallIds,
        polygon: cycle.polygon,
        areaSqFt: cycle.areaSqFt,
        perimeterLf: cycle.perimeterLf,
      };
    }

    return {
      id: allocateRoomId(),
      name: allocateRoomName(),
      boundaryWallIds: cycle.boundaryWallIds,
      targetUse: "habitable",
      finishedCeilingHeightIn: project.metadata.defaultCeilingHeightIn,
      moistureProtectionRequired: false,
      phase: "Unframed",
      polygon: cycle.polygon,
      areaSqFt: cycle.areaSqFt,
      perimeterLf: cycle.perimeterLf,
    };
  });
}
