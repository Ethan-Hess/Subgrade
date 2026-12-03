import { describe, expect, it } from "vitest";
import { parseArchitecturalLength } from "./architecturalInput.js";

describe("parseArchitecturalLength", () => {
  it("parses feet, feet-inches, fractions, decimal feet, and bare inches into exact EighthInches", () => {
    expect(parseArchitecturalLength("12'")).toBe(1152);
    expect(parseArchitecturalLength("12'6")).toBe(1200);
    expect(parseArchitecturalLength(`12'-6"`)).toBe(1200);
    expect(parseArchitecturalLength(`12' 6"`)).toBe(1200);
    expect(parseArchitecturalLength(`14'-6 3/8"`)).toBe(1395);
    expect(parseArchitecturalLength(`14' 6-3/8`)).toBe(1395);
    expect(parseArchitecturalLength("96")).toBe(768);
    expect(parseArchitecturalLength(`96"`)).toBe(768);
    expect(parseArchitecturalLength("10.5'")).toBe(1008);
    expect(parseArchitecturalLength(`6 3/8"`)).toBe(51);
    expect(parseArchitecturalLength(`3/8"`)).toBe(3);
    expect(parseArchitecturalLength(`8'-0"`)).toBe(768);
  });

  it("rejects empty, zero, negative, and malformed strings", () => {
    expect(parseArchitecturalLength("")).toBeNull();
    expect(parseArchitecturalLength("   ")).toBeNull();
    expect(parseArchitecturalLength("0")).toBeNull();
    expect(parseArchitecturalLength("0'")).toBeNull();
    expect(parseArchitecturalLength(`0'-0"`)).toBeNull();
    expect(parseArchitecturalLength("-5'")).toBeNull();
    expect(parseArchitecturalLength("-12")).toBeNull();
    expect(parseArchitecturalLength("12' -3")).toBeNull();
    expect(parseArchitecturalLength("12' 1/0\"")).toBeNull();
    expect(parseArchitecturalLength("10.5' 6\"")).toBeNull();
    expect(parseArchitecturalLength("12' 3'")).toBeNull();
    expect(parseArchitecturalLength("abc")).toBeNull();
  });
});
