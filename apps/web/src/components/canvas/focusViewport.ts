import {
  eighthsToInches,
  inchesToEighths,
  type BasementProject,
  type FoundationWall,
  type Point2D,
  type WallOpening,
} from "@subgrade/geometry";
import type { ClearanceZone } from "@subgrade/rule-engine";
import { PX_PER_INCH, resolveWallOffset, toPx } from "./canvasUnits.js";

export const CANVAS_PX_PER_INCH = PX_PER_INCH;

export interface FocusRequest {
  entityIds: readonly string[];
  clearanceZone?: ClearanceZone;
  nonce: number;
}

function resolveWallPathOffsetPx(
  wallId: string,
  offsetAlongWallIn: number,
  foundationWalls: readonly FoundationWall[],
): { x: number; y: number } | null {
  const resolved = resolveWallOffset(
    wallId,
    inchesToEighths(offsetAlongWallIn),
    foundationWalls,
  );
  return resolved ? { x: resolved.xPx, y: resolved.yPx } : null;
}

export function resolveOpeningCenterPx(
  opening: WallOpening,
  project: BasementProject,
): { x: number; y: number } | null {
  const framedHost = project.proposedLayers.framedWalls.find(
    (w) => w.id === opening.wallId,
  );
  if (framedHost) {
    const dx = framedHost.endPoint.x - framedHost.startPoint.x;
    const dy = framedHost.endPoint.y - framedHost.startPoint.y;
    const len = Math.hypot(dx, dy);
    if (len <= 0) return null;
    const t = Math.max(0, Math.min(1, opening.offsetAlongWallEighths / len));
    return {
      x: toPx(framedHost.startPoint.x + t * dx),
      y: toPx(framedHost.startPoint.y + t * dy),
    };
  }
  return resolveWallPathOffsetPx(
    opening.wallId,
    eighthsToInches(opening.offsetAlongWallEighths),
    project.existingConditions.foundationWalls,
  );
}

export function computeFocusBoundsPx(
  project: BasementProject,
  focusRequest: Pick<FocusRequest, "entityIds" | "clearanceZone">,
): { minX: number; minY: number; maxX: number; maxY: number } | null {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  const expandPx = (x: number, y: number) => {
    if (x < minX) minX = x;
    if (y < minY) minY = y;
    if (x > maxX) maxX = x;
    if (y > maxY) maxY = y;
  };

  const expandPoint = (pt: Point2D) => expandPx(toPx(pt.x), toPx(pt.y));

  if (focusRequest.clearanceZone) {
    const z = focusRequest.clearanceZone;
    const ox = toPx(z.x);
    const oy = toPx(z.y);
    const w = toPx(z.width);
    const h = toPx(z.height);
    const rad = ((z.rotationDeg ?? 0) * Math.PI) / 180;
    const cos = Math.cos(rad);
    const sin = Math.sin(rad);
    for (const [lx, ly] of [
      [0, 0],
      [w, 0],
      [w, h],
      [0, h],
    ] as const) {
      expandPx(ox + lx * cos - ly * sin, oy + lx * sin + ly * cos);
    }
  }

  const targetIds = new Set(focusRequest.entityIds);
  if (targetIds.size > 0) {
    for (const room of project.proposedLayers.rooms) {
      if (targetIds.has(room.id) && room.polygon) {
        for (const pt of room.polygon) expandPoint(pt);
      }
    }
    for (const wall of project.proposedLayers.framedWalls) {
      if (targetIds.has(wall.id)) {
        expandPoint(wall.startPoint);
        expandPoint(wall.endPoint);
      }
    }
    for (const fw of project.existingConditions.foundationWalls) {
      if (targetIds.has(fw.id)) {
        for (const pt of fw.path) expandPoint(pt);
      }
    }
    for (const beam of project.existingConditions.structuralBeams) {
      if (targetIds.has(beam.id)) {
        for (const pt of beam.path) expandPoint(pt);
      }
    }
    for (const soffit of project.existingConditions.hvacSoffits) {
      if (targetIds.has(soffit.id)) {
        for (const pt of soffit.path) expandPoint(pt);
      }
    }
    for (const post of project.existingConditions.structuralPosts) {
      if (targetIds.has(post.id)) {
        const half = Math.max(12, (post.diameterIn * CANVAS_PX_PER_INCH) / 2);
        const cx = toPx(post.position.x);
        const cy = toPx(post.position.y);
        expandPx(cx - half, cy - half);
        expandPx(cx + half, cy + half);
      }
    }
    for (const fixture of project.proposedLayers.bathFixtures) {
      if (targetIds.has(fixture.id)) {
        const fx = toPx(fixture.position.x);
        const fy = toPx(fixture.position.y);
        const r = Math.max(fixture.widthIn, fixture.depthIn) * CANVAS_PX_PER_INCH;
        expandPx(fx - r, fy - r);
        expandPx(fx + r, fy + r);
      }
    }
    for (const opening of project.proposedLayers.openings) {
      if (targetIds.has(opening.id)) {
        const pos = resolveOpeningCenterPx(opening, project);
        if (pos) {
          const half = (opening.widthIn * CANVAS_PX_PER_INCH) / 2;
          expandPx(pos.x - half, pos.y - half);
          expandPx(pos.x + half, pos.y + half);
        }
      }
    }
    for (const buck of project.existingConditions.windowBucks) {
      if (targetIds.has(buck.id)) {
        const pos = resolveWallPathOffsetPx(
          buck.wallId,
          buck.offsetAlongWallIn,
          project.existingConditions.foundationWalls,
        );
        if (pos) {
          const half = (buck.widthIn * CANVAS_PX_PER_INCH) / 2;
          expandPx(pos.x - half, pos.y - half);
          expandPx(pos.x + half, pos.y + half);
        }
      }
    }
    const panel = project.existingConditions.utilities.mainElectricalPanel;
    if (panel && targetIds.has(panel.id)) {
      const px = toPx(panel.position.x);
      const py = toPx(panel.position.y);
      const clearanceWidthIn = Math.max(30, panel.widthIn);
      const clearanceX = px - ((clearanceWidthIn - panel.widthIn) / 2) * PX_PER_INCH;
      const clearanceY = py + 10;
      expandPx(px, py);
      expandPx(px + panel.widthIn * PX_PER_INCH, py + 10);
      expandPx(clearanceX, clearanceY);
      expandPx(
        clearanceX + clearanceWidthIn * PX_PER_INCH,
        clearanceY + panel.requiredClearanceDepthIn * PX_PER_INCH,
      );
    }
    for (const stub of project.existingConditions.utilities.plumbingStubOuts) {
      if (targetIds.has(stub.id)) {
        const sx = toPx(stub.position.x);
        const sy = toPx(stub.position.y);
        expandPx(sx - 24, sy - 24);
        expandPx(sx + 24, sy + 24);
      }
    }
  }

  if (!Number.isFinite(minX) || !Number.isFinite(minY)) {
    return null;
  }
  return { minX, minY, maxX, maxY };
}

export function computeFocusViewport(
  project: BasementProject,
  focusRequest: Pick<FocusRequest, "entityIds" | "clearanceZone">,
  viewportSize: { width: number; height: number },
): { x: number; y: number; scale: number } | null {
  const bounds = computeFocusBoundsPx(project, focusRequest);
  if (!bounds) return null;

  const boxWidth = Math.max(80, bounds.maxX - bounds.minX);
  const boxHeight = Math.max(80, bounds.maxY - bounds.minY);
  const pad = 96;
  const availW = Math.max(120, viewportSize.width - pad);
  const availH = Math.max(120, viewportSize.height - pad);
  const targetScale = Math.min(2.2, Math.max(0.45, Math.min(availW / boxWidth, availH / boxHeight)));

  const centerX = (bounds.minX + bounds.maxX) / 2;
  const centerY = (bounds.minY + bounds.maxY) / 2;

  return {
    scale: targetScale,
    x: viewportSize.width / 2 - centerX * targetScale,
    y: viewportSize.height / 2 - centerY * targetScale,
  };
}
