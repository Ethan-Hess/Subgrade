import { describe, expect, it } from "vitest";
import { UTAH_PRICE_BOOK, pack1DLumber, pack2DDrywallSheets } from "./index.js";

describe("@subgrade/takeoff optimization & pricing", () => {
  it("packs 1D lumber cuts using FFD with kerf compensation", () => {
    const result = pack1DLumber(
      [
        { id: "c1", label: "Stud 1", lengthIn: 92.625 },
        { id: "c2", label: "Block 1", lengthIn: 14.5 },
        { id: "c3", label: "Block 2", lengthIn: 14.5 },
      ],
      120,
    );
    expect(result.totalBoards).toBe(2);
    expect(result.wastePercent).toBeGreaterThan(0);
  });

  it("nests 2D drywall cuts separating standard and moisture-resistant sheets", () => {
    const result = pack2DDrywallSheets([
      { id: "p1", label: "Bed Wall", widthIn: 72, heightIn: 48, moistureResistant: false },
      { id: "p2", label: "Soffit", widthIn: 24, heightIn: 48, moistureResistant: false },
      { id: "p3", label: "Bath Wall", widthIn: 48, heightIn: 48, moistureResistant: true },
    ]);
    expect(result.totalSheets).toBe(2);
    expect(result.sheets[0]?.cuts).toHaveLength(2);
    expect(result.sheets[1]?.moistureResistant).toBe(true);
  });

  it("loads Utah starter price book", () => {
    expect(UTAH_PRICE_BOOK.region).toBe("US-UT-SaltLake");
    expect(UTAH_PRICE_BOOK.items.length).toBeGreaterThan(0);
  });
});
