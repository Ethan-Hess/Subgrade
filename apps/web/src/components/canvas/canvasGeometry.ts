import {
  eighthsToInches,
  inchesToEighths,
  projectOpeningOnWall,
  projectPointOntoSegment,
  segmentLengthEighths,
  type BathFixture,
  type EighthInches,
  type FoundationWall,
  type FramedWall,
  type Point2D,
} from "@subgrade/geometry";
import type { OpeningPreset } from "../../presets/cadPresets.js";
import type { CadTool } from "../../state/editorReducer.js";
import { resolveWallOffset } from "./canvasUnits.js";

export function getFixtureCenterEighths(
  position: Point2D,
  widthIn: number,
  depthIn: number,
  rotationDeg: BathFixture["rotationDeg"],
): Point2D {
  const hw = Math.round(inchesToEighths(widthIn) / 2);
  const hd = Math.round(inchesToEighths(depthIn) / 2);
  switch (rotationDeg) {
    case 0:
      return { x: position.x + hw, y: position.y + hd };
    case 90:
      return { x: position.x - hd, y: position.y + hw };
    case 180:
      return { x: position.x - hw, y: position.y - hd };
    case 270:
      return { x: position.x + hd, y: position.y - hw };
  }
}

export function createEntityId(prefix: string): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `${prefix}_${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}

export function isTwoPointTool(tool: CadTool): boolean {
  return (
    tool === "framed_wall" ||
    tool === "beam" ||
    tool === "soffit" ||
    tool === "measure"
  );
}

export function isInputElement(target: EventTarget | null): boolean {
  if (!target || !(target instanceof HTMLElement)) {
    return false;
  }
  if (target.isContentEditable) {
    return true;
  }
  const tag = target.tagName.toUpperCase();
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT";
}

export function resolveWindowBuckPosition(
  buckWallId: string,
  offsetAlongWallIn: number,
  foundationWalls: readonly FoundationWall[],
): { x: number; y: number; angleDeg: number } | null {
  const resolved = resolveWallOffset(
    buckWallId,
    inchesToEighths(offsetAlongWallIn),
    foundationWalls,
  );
  return resolved
    ? { x: resolved.xPx, y: resolved.yPx, angleDeg: resolved.angleDeg }
    : null;
}

export function findOpeningHostTarget(
  cursor: Point2D,
  preset: OpeningPreset,
  framedWalls: readonly FramedWall[],
  foundationWalls: readonly FoundationWall[],
): { wallId: string; offsetAlongWallEighths: EighthInches } | null {
  let bestWallId: string | null = null;
  let bestOffsetEighths = 0;
  let bestDist = Infinity;

  for (const wall of framedWalls) {
    const proj = projectPointOntoSegment(cursor, wall.startPoint, wall.endPoint);
    if (proj.distanceEighths < bestDist) {
      bestDist = proj.distanceEighths;
      bestWallId = wall.id;
      bestOffsetEighths = projectOpeningOnWall(
        wall.startPoint,
        wall.endPoint,
        cursor,
        preset.widthIn,
      );
    }
  }

  if (preset.kind === "egress_window") {
    for (const fw of foundationWalls) {
      if (fw.path.length < 2) continue;
      let baseOffset = 0;
      const segCount = fw.path.length - 1;
      for (let i = 0; i < segCount; i += 1) {
        const a = fw.path[i]!;
        const b = fw.path[i + 1]!;
        const segLen = segmentLengthEighths(a, b);
        const proj = projectPointOntoSegment(cursor, a, b);
        if (proj.distanceEighths < bestDist) {
          bestDist = proj.distanceEighths;
          bestWallId = fw.id;
          bestOffsetEighths =
            baseOffset + projectOpeningOnWall(a, b, cursor, preset.widthIn);
        }
        baseOffset += segLen;
      }
    }
  }

  const maxDist = preset.kind === "egress_window" ? 36 : 24;
  if (!bestWallId || bestDist > maxDist) {
    return null;
  }

  return {
    wallId: bestWallId,
    offsetAlongWallEighths: bestOffsetEighths,
  };
}

export function findNearestFoundationBuckTarget(
  cursor: Point2D,
  foundationWalls: readonly FoundationWall[],
): { wallId: string; offsetIn: number } | null {
  let bestWallId: string | null = null;
  let bestOffsetIn = 0;
  let bestDist = Infinity;

  for (const fw of foundationWalls) {
    if (fw.path.length < 2) continue;
    let accumIn = 0;
    const segCount = fw.path.length - 1;
    for (let i = 0; i < segCount; i += 1) {
      const a = fw.path[i]!;
      const b = fw.path[i + 1]!;
      const segLen = segmentLengthEighths(a, b);
      const proj = projectPointOntoSegment(cursor, a, b);
      if (proj.distanceEighths < bestDist) {
        bestDist = proj.distanceEighths;
        bestWallId = fw.id;
        bestOffsetIn = Math.round(accumIn + eighthsToInches(proj.t * segLen));
      }
      accumIn += eighthsToInches(segLen);
    }
  }

  if (!bestWallId || bestDist > 64) {
    return null;
  }
  return { wallId: bestWallId, offsetIn: bestOffsetIn };
}
