import {
  distanceEighths,
  eighthsToInches,
  inchesToEighths,
  type BasementProject,
  type BathFixture,
  type EighthInches,
  type FoundationWall,
  type FramedWall,
  type HvacSoffit,
  type Point2D,
  type Room,
  type StructuralBeam,
  type WallOpening,
  type WindowBuck,
} from "@subgrade/geometry";
import type {
  ClearanceZone,
  ComplianceSummary,
  RuleDefinition,
  RuleFinding,
  SceneGraphAST,
} from "./types.js";

const MIN_PANEL_CLEARANCE_WIDTH_IN = 30;
const MIN_PANEL_CLEARANCE_DEPTH_IN = 36;
const WINDOW_BUCK_PROXIMITY_MARGIN_IN = 12;

function nowMs(): number {
  const perf = (globalThis as { performance?: { now(): number } }).performance;
  return perf ? perf.now() : Date.now();
}

function appendToMapArray<T>(map: Map<string, T[]>, key: string, value: T): void {
  const list = map.get(key);
  if (list) {
    list.push(value);
  } else {
    map.set(key, [value]);
  }
}

export function pointToSegmentDistanceEighths(pt: Point2D, a: Point2D, b: Point2D): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) {
    return distanceEighths(pt, a);
  }
  const t = Math.max(0, Math.min(1, ((pt.x - a.x) * dx + (pt.y - a.y) * dy) / lenSq));
  return Math.hypot(pt.x - (a.x + t * dx), pt.y - (a.y + t * dy));
}

function isPointInPolygon(pt: Point2D, polygon: readonly Point2D[]): boolean {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const xi = polygon[i]!.x;
    const yi = polygon[i]!.y;
    const xj = polygon[j]!.x;
    const yj = polygon[j]!.y;
    const intersect =
      yi > pt.y !== yj > pt.y && pt.x < ((xj - xi) * (pt.y - yi)) / (yj - yi) + xi;
    if (intersect) {
      inside = !inside;
    }
  }
  return inside;
}

function isPointNearPolygon(
  pt: Point2D,
  polygon: readonly Point2D[],
  maxDistEighths: number,
): boolean {
  if (isPointInPolygon(pt, polygon)) {
    return true;
  }
  for (let i = 0; i < polygon.length; i += 1) {
    const a = polygon[i]!;
    const b = polygon[(i + 1) % polygon.length]!;
    if (pointToSegmentDistanceEighths(pt, a, b) <= maxDistEighths) {
      return true;
    }
  }
  return false;
}

function getPolylinePointAndNormalAtDistance(
  path: readonly Point2D[],
  targetDistEighths: number,
): { point: Point2D; normal: { x: number; y: number } } | null {
  if (path.length === 0) {
    return null;
  }
  if (path.length === 1) {
    return { point: path[0]!, normal: { x: 0, y: 0 } };
  }
  let remaining = Math.max(0, targetDistEighths);
  for (let i = 0; i < path.length - 1; i += 1) {
    const a = path[i]!;
    const b = path[i + 1]!;
    const segLen = distanceEighths(a, b);
    if (segLen === 0) {
      continue;
    }
    if (remaining <= segLen) {
      const t = remaining / segLen;
      return {
        point: {
          x: Math.round(a.x + (b.x - a.x) * t),
          y: Math.round(a.y + (b.y - a.y) * t),
        },
        normal: {
          x: -(b.y - a.y) / segLen,
          y: (b.x - a.x) / segLen,
        },
      };
    }
    remaining -= segLen;
  }
  const prev = path[path.length - 2]!;
  const last = path[path.length - 1]!;
  const lastLen = distanceEighths(prev, last);
  return {
    point: last,
    normal:
      lastLen > 0
        ? { x: -(last.y - prev.y) / lastLen, y: (last.x - prev.x) / lastLen }
        : { x: 0, y: 0 },
  };
}

/**
 * Transforms a fixture-local rectangle `(lx, ly, lw, lh)` into world-space
 * axis-aligned `ClearanceZone` coordinates in integer `EighthInches`.
 */
export function transformFixtureLocalBox(
  origin: Point2D,
  rotationDeg: 0 | 90 | 180 | 270,
  lx: EighthInches,
  ly: EighthInches,
  lw: EighthInches,
  lh: EighthInches,
  label?: string,
): ClearanceZone {
  const px = Math.round(origin.x);
  const py = Math.round(origin.y);
  switch (rotationDeg) {
    case 0:
      return { x: px + lx, y: py + ly, width: lw, height: lh, label };
    case 90:
      return { x: px - ly - lh, y: py + lx, width: lh, height: lw, label };
    case 180:
      return { x: px - lx - lw, y: py - ly - lh, width: lw, height: lh, label };
    case 270:
      return { x: px + ly, y: py - lx - lw, width: lh, height: lw, label };
  }
}

function getLinearProjectionBox(
  path: readonly [Point2D, Point2D],
  widthIn: number,
  label: string,
): ClearanceZone {
  const [p0, p1] = path;
  const halfWidth = Math.round(inchesToEighths(widthIn) / 2);
  const dx = p1.x - p0.x;
  const dy = p1.y - p0.y;
  const len = Math.hypot(dx, dy);

  let perpX = halfWidth;
  let perpY = halfWidth;
  if (len > 0) {
    perpX = Math.round((Math.abs(dy) / len) * halfWidth);
    perpY = Math.round((Math.abs(dx) / len) * halfWidth);
  }

  const minX = Math.round(Math.min(p0.x, p1.x)) - perpX;
  const maxX = Math.round(Math.max(p0.x, p1.x)) + perpX;
  const minY = Math.round(Math.min(p0.y, p1.y)) - perpY;
  const maxY = Math.round(Math.max(p0.y, p1.y)) + perpY;

  return {
    x: minX,
    y: minY,
    width: Math.max(0, maxX - minX),
    height: Math.max(0, maxY - minY),
    label,
  };
}

/**
 * Returns true if two axis-aligned `ClearanceZone` boxes have a strict interior overlap.
 * Touching along an edge or corner returns false.
 */
export function boxesIntersect(a: ClearanceZone, b: ClearanceZone): boolean {
  if (a.width <= 0 || a.height <= 0 || b.width <= 0 || b.height <= 0) {
    return false;
  }
  return (
    a.x < b.x + b.width &&
    a.x + a.width > b.x &&
    a.y < b.y + b.height &&
    a.y + a.height > b.y
  );
}

/**
 * Returns true if line segment `a -> b` passes through the strict interior of `box`.
 * Segments collinear with or merely touching a boundary edge return false.
 */
export function segmentIntersectsBox(a: Point2D, b: Point2D, box: ClearanceZone): boolean {
  if (box.width <= 0 || box.height <= 0) {
    return false;
  }

  const minX = box.x;
  const maxX = box.x + box.width;
  const minY = box.y;
  const maxY = box.y + box.height;
  const dx = b.x - a.x;
  const dy = b.y - a.y;

  let tEnter = 0;
  let tExit = 1;

  const clip = (p: number, q: number): boolean => {
    if (p === 0) {
      // Parallel to boundary; must be strictly inside to intersect interior.
      return q > 0;
    }
    const r = q / p;
    if (p < 0) {
      if (r > tExit) return false;
      if (r > tEnter) tEnter = r;
    } else {
      if (r < tEnter) return false;
      if (r < tExit) tExit = r;
    }
    return true;
  };

  if (
    !clip(-dx, a.x - minX) ||
    !clip(dx, maxX - a.x) ||
    !clip(-dy, a.y - minY) ||
    !clip(dy, maxY - a.y)
  ) {
    return false;
  }

  return tEnter < tExit;
}

/**
 * Returns the physical thickness in inches of a `FramedWall` based on its stud size.
 */
export function getFramedWallThicknessIn(wall: Pick<FramedWall, "studSize">): number {
  return wall.studSize === "2x6" ? 5.5 : 3.5;
}

function expandBoxByEighths(box: ClearanceZone, expandEighths: number): ClearanceZone {
  if (expandEighths <= 0 || box.width <= 0 || box.height <= 0) {
    return box;
  }
  return {
    ...box,
    x: box.x - expandEighths,
    y: box.y - expandEighths,
    width: box.width + expandEighths * 2,
    height: box.height + expandEighths * 2,
  };
}

/**
 * Returns true if a wall centerline segment `a -> b` with physical `thicknessIn`
 * intrudes into the strict interior of `box`.
 */
export function segmentIntersectsBoxWithThickness(
  a: Point2D,
  b: Point2D,
  box: ClearanceZone,
  thicknessIn: number,
): boolean {
  const halfThicknessEighths = Math.round(inchesToEighths(thicknessIn) / 2);
  return segmentIntersectsBox(a, b, expandBoxByEighths(box, halfThicknessEighths));
}

/**
 * Returns true if any segment of `path` passes through the strict interior of `box`.
 */
export function polylineIntersectsBox(path: readonly Point2D[], box: ClearanceZone): boolean {
  for (let i = 0; i < path.length - 1; i += 1) {
    if (segmentIntersectsBox(path[i]!, path[i + 1]!, box)) {
      return true;
    }
  }
  return false;
}

/**
 * Returns true if a polyline wall `path` with physical `thicknessIn`
 * intrudes into the strict interior of `box`.
 */
export function polylineIntersectsBoxWithThickness(
  path: readonly Point2D[],
  box: ClearanceZone,
  thicknessIn: number,
): boolean {
  const halfThicknessEighths = Math.round(inchesToEighths(thicknessIn) / 2);
  const expanded = expandBoxByEighths(box, halfThicknessEighths);
  return polylineIntersectsBox(path, expanded);
}

/**
 * Computes the world-space front clearance `ClearanceZone` for a `BathFixture`
 * (defaults to 21" per IRC P2705.1).
 */
export function getFixtureFrontClearanceBox(
  fixture: BathFixture,
  frontClearanceIn: number = 21,
): ClearanceZone {
  const widthEighths = inchesToEighths(fixture.widthIn);
  const depthEighths = inchesToEighths(fixture.depthIn);
  const clearanceEighths = inchesToEighths(frontClearanceIn);

  return transformFixtureLocalBox(
    fixture.position,
    fixture.rotationDeg,
    0,
    depthEighths,
    widthEighths,
    clearanceEighths,
    `${fixture.type} front clearance`,
  );
}

/**
 * Computes the left and right side clearance `ClearanceZone` boxes measured from the
 * fixture's centerline (defaults to 15" per side, 30" total per IRC P2705.1).
 */
export function getFixtureSideClearanceBoxes(
  fixture: BathFixture,
  sideClearanceIn: number = 15,
): [ClearanceZone, ClearanceZone] {
  const widthEighths = inchesToEighths(fixture.widthIn);
  const halfWidthEighths = Math.round(widthEighths / 2);
  const depthEighths = inchesToEighths(fixture.depthIn);
  const sideEighths = inchesToEighths(sideClearanceIn);

  // When the fixture is wider than 2 * sideClearanceIn (e.g. > 30"), its own width
  // already satisfies the centerline side clearance without collapsing inside the fixture.
  if (halfWidthEighths > sideEighths) {
    const left = transformFixtureLocalBox(
      fixture.position,
      fixture.rotationDeg,
      0,
      0,
      0,
      depthEighths,
      `${fixture.type} left side clearance`,
    );
    const right = transformFixtureLocalBox(
      fixture.position,
      fixture.rotationDeg,
      widthEighths,
      0,
      0,
      depthEighths,
      `${fixture.type} right side clearance`,
    );
    return [left, right];
  }

  const left = transformFixtureLocalBox(
    fixture.position,
    fixture.rotationDeg,
    halfWidthEighths - sideEighths,
    0,
    sideEighths,
    depthEighths,
    `${fixture.type} left side clearance`,
  );

  const right = transformFixtureLocalBox(
    fixture.position,
    fixture.rotationDeg,
    halfWidthEighths,
    0,
    sideEighths,
    depthEighths,
    `${fixture.type} right side clearance`,
  );

  return [left, right];
}

/**
 * Computes the 2D bounding `ClearanceZone` of a `StructuralBeam` in `EighthInches`.
 */
export function getBeamBox(beam: StructuralBeam): ClearanceZone {
  return getLinearProjectionBox(beam.path, beam.widthIn, `Beam ${beam.id}`);
}

/**
 * Computes the 2D bounding `ClearanceZone` of an `HvacSoffit` in `EighthInches`.
 */
export function getSoffitBox(soffit: HvacSoffit): ClearanceZone {
  return getLinearProjectionBox(soffit.path, soffit.widthIn, `HVAC Soffit ${soffit.id}`);
}

/**
 * Precomputes spatial lookup maps for a `BasementProject` in a single pass
 * so rule evaluators remain pure, deterministic, and fast.
 */
export function buildSceneGraphAST(project: BasementProject): SceneGraphAST {
  const wallsById = new Map<string, FramedWall>();
  const wallLengthsIn = new Map<string, number>();
  for (const wall of project.proposedLayers.framedWalls) {
    wallsById.set(wall.id, wall);
    wallLengthsIn.set(wall.id, eighthsToInches(distanceEighths(wall.startPoint, wall.endPoint)));
  }

  const openingsByWallId = new Map<string, WallOpening[]>();
  for (const opening of project.proposedLayers.openings) {
    appendToMapArray(openingsByWallId, opening.wallId, opening);
  }

  const foundationWallsById = new Map<string, FoundationWall>();
  for (const fw of project.existingConditions.foundationWalls) {
    foundationWallsById.set(fw.id, fw);
  }

  const windowBucksByWallId = new Map<string, WindowBuck[]>();
  const buckMidpoints = new Map<
    string,
    {
      point: Point2D;
      normal: { x: number; y: number };
      thicknessIn: number;
      thresholdEighths: number;
    }
  >();
  for (const buck of project.existingConditions.windowBucks) {
    appendToMapArray(windowBucksByWallId, buck.wallId, buck);
    const fw = foundationWallsById.get(buck.wallId);
    if (fw) {
      const centerEighths = inchesToEighths(buck.offsetAlongWallIn + buck.widthIn / 2);
      const midInfo = getPolylinePointAndNormalAtDistance(fw.path, centerEighths);
      if (midInfo) {
        buckMidpoints.set(buck.id, {
          point: midInfo.point,
          normal: midInfo.normal,
          thicknessIn: fw.thicknessIn,
          thresholdEighths: inchesToEighths(fw.thicknessIn + WINDOW_BUCK_PROXIMITY_MARGIN_IN),
        });
      }
    }
  }

  const fixturesByRoomId = new Map<string, BathFixture[]>();
  for (const fixture of project.proposedLayers.bathFixtures) {
    appendToMapArray(fixturesByRoomId, fixture.roomId, fixture);
  }

  const roomsById = new Map<string, Room>();
  const roomPolygons = new Map<string, readonly Point2D[]>();
  const openingsByRoomId = new Map<string, WallOpening[]>();
  const windowBucksByRoomId = new Map<string, WindowBuck[]>();
  const seenBuckIdsByRoom = new Map<string, Set<string>>();

  for (const room of project.proposedLayers.rooms) {
    roomsById.set(room.id, room);

    const hasPolygon = Boolean(room.polygon && room.polygon.length >= 3);
    if (hasPolygon && room.polygon) {
      roomPolygons.set(room.id, room.polygon);
    }

    const roomOpenings: WallOpening[] = [];
    const seenOpeningIds = new Set<string>();
    const roomBucks: WindowBuck[] = [];
    const seenBuckIds = new Set<string>();
    seenBuckIdsByRoom.set(room.id, seenBuckIds);

    for (const wallId of room.boundaryWallIds) {
      const wallOpenings = openingsByWallId.get(wallId);
      if (wallOpenings) {
        for (const opening of wallOpenings) {
          if (!seenOpeningIds.has(opening.id)) {
            seenOpeningIds.add(opening.id);
            roomOpenings.push(opening);
          }
        }
      }

      const wallBucks = windowBucksByWallId.get(wallId);
      if (wallBucks) {
        for (const buck of wallBucks) {
          if (!seenBuckIds.has(buck.id)) {
            seenBuckIds.add(buck.id);
            roomBucks.push(buck);
          }
        }
      }
    }

    if (roomOpenings.length > 0) {
      openingsByRoomId.set(room.id, roomOpenings);
    }
    if (roomBucks.length > 0) {
      windowBucksByRoomId.set(room.id, roomBucks);
    }
  }

  // Associate foundation-wall WindowBucks with rooms, preferring strict pointInPolygon /
  // perpendicular inward-offset checks so bucks near interior partition walls do not cross-assign.
  for (const buck of project.existingConditions.windowBucks) {
    const meta = buckMidpoints.get(buck.id);
    if (!meta) continue;

    const probeDistances = [
      inchesToEighths(meta.thicknessIn / 2 + 6),
      inchesToEighths(meta.thicknessIn + 6),
    ];
    const probePoints: Point2D[] = [meta.point];
    if (meta.normal.x !== 0 || meta.normal.y !== 0) {
      for (const dist of probeDistances) {
        probePoints.push(
          {
            x: Math.round(meta.point.x + meta.normal.x * dist),
            y: Math.round(meta.point.y + meta.normal.y * dist),
          },
          {
            x: Math.round(meta.point.x - meta.normal.x * dist),
            y: Math.round(meta.point.y - meta.normal.y * dist),
          },
        );
      }
    }

    const polygonMatchedRooms: Room[] = [];
    for (const room of project.proposedLayers.rooms) {
      const poly = roomPolygons.get(room.id);
      if (!poly) continue;
      if (probePoints.some((pt) => isPointInPolygon(pt, poly))) {
        polygonMatchedRooms.push(room);
      }
    }

    if (polygonMatchedRooms.length > 0) {
      for (const room of polygonMatchedRooms) {
        const seen = seenBuckIdsByRoom.get(room.id)!;
        if (!seen.has(buck.id)) {
          seen.add(buck.id);
          appendToMapArray(windowBucksByRoomId, room.id, buck);
        }
      }
      continue;
    }

    // Fallback for rooms without polygons or outside probe range: pick the single nearest room.
    let bestRoom: Room | null = null;
    let bestDist = Infinity;
    for (const room of project.proposedLayers.rooms) {
      const poly = roomPolygons.get(room.id);
      let roomDist = Infinity;
      if (poly) {
        if (isPointNearPolygon(meta.point, poly, meta.thresholdEighths)) {
          for (let i = 0; i < poly.length; i += 1) {
            const d = pointToSegmentDistanceEighths(
              meta.point,
              poly[i]!,
              poly[(i + 1) % poly.length]!,
            );
            if (d < roomDist) roomDist = d;
          }
        }
      } else {
        for (const wallId of room.boundaryWallIds) {
          const wall = wallsById.get(wallId);
          if (!wall) continue;
          const d = pointToSegmentDistanceEighths(meta.point, wall.startPoint, wall.endPoint);
          if (d <= meta.thresholdEighths && d < roomDist) {
            roomDist = d;
          }
        }
      }
      if (roomDist < bestDist) {
        bestDist = roomDist;
        bestRoom = room;
      }
    }

    if (bestRoom) {
      const seen = seenBuckIdsByRoom.get(bestRoom.id)!;
      if (!seen.has(buck.id)) {
        seen.add(buck.id);
        appendToMapArray(windowBucksByRoomId, bestRoom.id, buck);
      }
    }
  }

  const panel = project.existingConditions.utilities.mainElectricalPanel;
  let panelClearanceBox: ClearanceZone | null = null;
  if (panel) {
    const effectiveWidthIn = Math.max(MIN_PANEL_CLEARANCE_WIDTH_IN, panel.widthIn);
    const horizontalOffsetEighths = Math.round(
      inchesToEighths(effectiveWidthIn - panel.widthIn) / 2,
    );
    panelClearanceBox = {
      x: Math.round(panel.position.x) - horizontalOffsetEighths,
      y: Math.round(panel.position.y),
      width: inchesToEighths(effectiveWidthIn),
      height: inchesToEighths(Math.max(MIN_PANEL_CLEARANCE_DEPTH_IN, panel.requiredClearanceDepthIn)),
      label: "Electrical Panel Working Space",
    };
  }

  return {
    project,
    roomsById,
    roomPolygons,
    wallsById,
    wallLengthsIn,
    openingsByWallId,
    openingsByRoomId,
    windowBucksByWallId,
    windowBucksByRoomId,
    fixturesByRoomId,
    panelClearanceBox,
  };
}

export function evaluateRules(
  project: BasementProject,
  rules: readonly RuleDefinition[],
): ComplianceSummary {
  const start = nowMs();
  const ast = buildSceneGraphAST(project);
  const findings: RuleFinding[] = [];

  for (const rule of rules) {
    findings.push(...rule.evaluate(ast));
  }

  const durationMs = nowMs() - start;
  const errorCount = findings.filter((f) => f.severity === "error").length;
  const warningCount = findings.filter((f) => f.severity === "warning").length;
  const infoCount = findings.filter((f) => f.severity === "info").length;

  return {
    jurisdiction: project.metadata.jurisdiction,
    evaluatedAtIso: new Date().toISOString(),
    durationMs,
    errorCount,
    warningCount,
    infoCount,
    passed: errorCount === 0,
    findings,
  };
}
