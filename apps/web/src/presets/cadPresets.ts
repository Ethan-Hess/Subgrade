import type { BathFixtureType, WallOpeningKind } from "@subgrade/geometry";

export interface OpeningPreset {
  id: string;
  label: string;
  kind: WallOpeningKind;
  widthIn: number;
  heightIn: number;
  sillHeightIn?: number;
  hingeSide?: "left" | "right";
  swingDirection?: "inward" | "outward";
  isEgress?: boolean;
}

export interface BathFixturePreset {
  id: string;
  label: string;
  type: BathFixtureType;
  widthIn: number;
  depthIn: number;
  frontClearanceIn: number;
  sideCenterlineIn?: number;
}

export const OPENING_PRESETS: readonly OpeningPreset[] = [
  {
    id: "door_28",
    label: `28"x80" Interior Door`,
    kind: "interior_door",
    widthIn: 28,
    heightIn: 80,
    hingeSide: "left",
    swingDirection: "inward",
  },
  {
    id: "door_30",
    label: `30"x80" Interior Door`,
    kind: "interior_door",
    widthIn: 30,
    heightIn: 80,
    hingeSide: "left",
    swingDirection: "inward",
  },
  {
    id: "door_32",
    label: `32"x80" Interior Door`,
    kind: "interior_door",
    widthIn: 32,
    heightIn: 80,
    hingeSide: "left",
    swingDirection: "inward",
  },
  {
    id: "door_36",
    label: `36"x80" Interior Door`,
    kind: "interior_door",
    widthIn: 36,
    heightIn: 80,
    hingeSide: "left",
    swingDirection: "inward",
  },
  {
    id: "cased_36",
    label: `36"x80" Cased Opening`,
    kind: "cased_opening",
    widthIn: 36,
    heightIn: 80,
  },
  {
    id: "cased_48",
    label: `48"x80" Cased Opening`,
    kind: "cased_opening",
    widthIn: 48,
    heightIn: 80,
  },
  {
    id: "cased_60",
    label: `60"x80" Cased Opening`,
    kind: "cased_opening",
    widthIn: 60,
    heightIn: 80,
  },
  {
    id: "egress_36x36",
    label: `36"x36" Egress Window`,
    kind: "egress_window",
    widthIn: 36,
    heightIn: 36,
    sillHeightIn: 42,
    isEgress: true,
  },
  {
    id: "egress_30x42",
    label: `30"x42" Egress Window`,
    kind: "egress_window",
    widthIn: 30,
    heightIn: 42,
    sillHeightIn: 42,
    isEgress: true,
  },
];

export const BATH_FIXTURE_PRESETS: readonly BathFixturePreset[] = [
  {
    id: "toilet_30x30",
    label: `Toilet (30"x30")`,
    type: "toilet",
    widthIn: 30,
    depthIn: 30,
    frontClearanceIn: 21,
    sideCenterlineIn: 15,
  },
  {
    id: "vanity_30x21",
    label: `Vanity 30"x21"`,
    type: "vanity",
    widthIn: 30,
    depthIn: 21,
    frontClearanceIn: 21,
  },
  {
    id: "vanity_36x21",
    label: `Vanity 36"x21"`,
    type: "vanity",
    widthIn: 36,
    depthIn: 21,
    frontClearanceIn: 21,
  },
  {
    id: "vanity_48x21",
    label: `Vanity 48"x21"`,
    type: "vanity",
    widthIn: 48,
    depthIn: 21,
    frontClearanceIn: 21,
  },
  {
    id: "vanity_60x21",
    label: `Vanity 60"x21"`,
    type: "vanity",
    widthIn: 60,
    depthIn: 21,
    frontClearanceIn: 21,
  },
  {
    id: "shower_32x32",
    label: `Shower 32"x32" (Min)`,
    type: "shower",
    widthIn: 32,
    depthIn: 32,
    frontClearanceIn: 21,
  },
  {
    id: "shower_36x36",
    label: `Shower 36"x36" (Std)`,
    type: "shower",
    widthIn: 36,
    depthIn: 36,
    frontClearanceIn: 21,
  },
  {
    id: "tub_shower_60x30",
    label: `Tub/Shower 60"x30"`,
    type: "tub_shower",
    widthIn: 60,
    depthIn: 30,
    frontClearanceIn: 21,
  },
];

export const DEFAULT_OPENING_PRESET_ID = "door_32";
export const DEFAULT_FIXTURE_PRESET_ID = "toilet_30x30";

export function getOpeningPreset(id: string): OpeningPreset {
  return (
    OPENING_PRESETS.find((preset) => preset.id === id) ??
    OPENING_PRESETS.find((preset) => preset.id === DEFAULT_OPENING_PRESET_ID)!
  );
}

export function getBathFixturePreset(id: string): BathFixturePreset {
  return (
    BATH_FIXTURE_PRESETS.find((preset) => preset.id === id) ??
    BATH_FIXTURE_PRESETS.find((preset) => preset.id === DEFAULT_FIXTURE_PRESET_ID)!
  );
}
