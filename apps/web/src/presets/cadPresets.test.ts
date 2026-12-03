import { describe, expect, it } from "vitest";
import {
  BATH_FIXTURE_PRESETS,
  DEFAULT_FIXTURE_PRESET_ID,
  DEFAULT_OPENING_PRESET_ID,
  OPENING_PRESETS,
  getBathFixturePreset,
  getOpeningPreset,
} from "./cadPresets.js";

describe("@subgrade/web cadPresets", () => {
  it("provides door, cased opening, and egress window presets with valid positive dimensions", () => {
    expect(OPENING_PRESETS.some((p) => p.kind === "interior_door" && p.widthIn === 32)).toBe(true);
    expect(OPENING_PRESETS.some((p) => p.kind === "cased_opening" && p.widthIn === 48)).toBe(true);
    expect(
      OPENING_PRESETS.some(
        (p) => p.kind === "egress_window" && p.isEgress && p.sillHeightIn === 42,
      ),
    ).toBe(true);

    for (const preset of OPENING_PRESETS) {
      expect(preset.widthIn).toBeGreaterThan(0);
      expect(preset.heightIn).toBeGreaterThan(0);
    }

    expect(getOpeningPreset("missing").id).toBe(DEFAULT_OPENING_PRESET_ID);
  });

  it("provides toilet, vanity, shower, and tub/shower presets with 21-inch clearances", () => {
    expect(BATH_FIXTURE_PRESETS.some((p) => p.type === "toilet" && p.sideCenterlineIn === 15)).toBe(true);
    expect(BATH_FIXTURE_PRESETS.some((p) => p.type === "vanity" && p.depthIn === 21)).toBe(true);
    expect(BATH_FIXTURE_PRESETS.some((p) => p.type === "shower" && p.widthIn === 32)).toBe(true);
    expect(BATH_FIXTURE_PRESETS.some((p) => p.type === "tub_shower" && p.widthIn === 60 && p.depthIn === 30)).toBe(true);

    for (const preset of BATH_FIXTURE_PRESETS) {
      expect(preset.widthIn).toBeGreaterThan(0);
      expect(preset.depthIn).toBeGreaterThan(0);
      expect(preset.frontClearanceIn).toBe(21);
    }

    expect(getBathFixturePreset("missing").id).toBe(DEFAULT_FIXTURE_PRESET_ID);
  });
});
