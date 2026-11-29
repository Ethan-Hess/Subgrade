import { describe, expect, it } from "vitest";
import {
  COARSE_SNAP_EIGHTHS,
  FINE_SNAP_EIGHTHS,
  feetInchesToEighths,
  formatArchitectural,
  inchesToEighths,
  polygonAreaSqIn,
  snapPointToGrid,
  snapPointWithAnchors,
} from "./index.js";

describe("@subgrade/geometry units & math", () => {
  it("converts feet and inches to integer eighth-inches and formats architecturally", () => {
    const eighths = feetInchesToEighths(14, 6.375);
    expect(eighths).toBe(14 * 96 + 51);
    expect(formatArchitectural(eighths)).toBe(`14'-6 3/8"`);
    expect(formatArchitectural(inchesToEighths(96))).toBe(`8'-0"`);
  });

  it("snaps points to 1-inch and 1/4-inch grid increments and nearby anchors", () => {
    expect(snapPointToGrid({ x: 13, y: 19 }, COARSE_SNAP_EIGHTHS)).toEqual({ x: 16, y: 16 });
    expect(snapPointToGrid({ x: 13, y: 19 }, FINE_SNAP_EIGHTHS)).toEqual({ x: 14, y: 20 });

    const snapped = snapPointWithAnchors(
      { x: 101, y: 199 },
      [{ x: 96, y: 196 }],
      COARSE_SNAP_EIGHTHS,
      8,
    );
    expect(snapped).toEqual({ x: 96, y: 196 });
  });

  it("computes polygon area in square inches", () => {
    const rect = [
      { x: 0, y: 0 },
      { x: inchesToEighths(120), y: 0 },
      { x: inchesToEighths(120), y: inchesToEighths(144) },
      { x: 0, y: inchesToEighths(144) },
    ];
    expect(polygonAreaSqIn(rect)).toBe(120 * 144);
  });
});
