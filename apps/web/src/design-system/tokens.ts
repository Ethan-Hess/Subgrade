import type { RoomUse } from "@subgrade/geometry";

export type ThemeMode = "light" | "dark";

export interface CanvasTheme {
  mode: ThemeMode;
  background: string;
  gridMinor: string;
  gridMajor: string;
  selection: string;
  selectionSoft: string;
  foundationStroke: string;
  foundationFill: string;
  proposedWallStroke: string;
  postFill: string;
  postStroke: string;
  beamStroke: string;
  soffitStroke: string;
  panelFill: string;
  panelStroke: string;
  stubFill: string;
  stubStroke: string;
  buckFill: string;
  buckStroke: string;
  openingFill: string;
  openingStroke: string;
  openingDoorLeaf: string;
  openingWindowFill: string;
  openingWindowStroke: string;
  openingWindowDetail: string;
  openingSwingStroke: string;
  openingSwingFill: string;
  fixtureStroke: string;
  fixtureStrokeMuted: string;
  fixtureFill: string;
  fixtureFillSoft: string;
  fixtureClearanceFill: string;
  fixtureClearanceStroke: string;
  roomLabelText: string;
  roomFills: Record<RoomUse, string>;
  handleFill: string;
  handleStroke: string;
  measureFill: string;
  measureStroke: string;
  measureText: string;
  violationStroke: string;
  violationFill: string;
  violationFillHover: string;
  warningStroke: string;
  warningFill: string;
  warningFillHover: string;
  infoFill: string;
  infoFillHover: string;
  snapEndpoint: string;
  snapMidpoint: string;
  snapFace: string;
  snapCrosshair: string;
}

const LIGHT_CANVAS_THEME: CanvasTheme = {
  mode: "light",
  background: "#fafaf9",
  gridMinor: "#ecece8",
  gridMajor: "#d4d4d0",
  selection: "#2563eb",
  selectionSoft: "rgba(37, 99, 235, 0.45)",
  foundationStroke: "#3f3f46",
  foundationFill: "#ffffff",
  proposedWallStroke: "#18181b",
  postFill: "#475569",
  postStroke: "#0f172a",
  beamStroke: "#92400e",
  soffitStroke: "rgba(59, 130, 246, 0.25)",
  panelFill: "#eab308",
  panelStroke: "#854d0e",
  stubFill: "#0284c7",
  stubStroke: "#0369a1",
  buckFill: "#bae6fd",
  buckStroke: "#0284c7",
  openingFill: "#f8fafc",
  openingStroke: "#0f172a",
  openingDoorLeaf: "#64748b",
  openingWindowFill: "#e0f2fe",
  openingWindowStroke: "#0284c7",
  openingWindowDetail: "#0369a1",
  openingSwingStroke: "#0284c7",
  openingSwingFill: "rgba(14, 165, 233, 0.08)",
  fixtureStroke: "#0f766e",
  fixtureStrokeMuted: "#99f6e4",
  fixtureFill: "#ffffff",
  fixtureFillSoft: "#f0fdfa",
  fixtureClearanceFill: "rgba(20, 184, 166, 0.12)",
  fixtureClearanceStroke: "#0d9488",
  roomLabelText: "#1e293b",
  roomFills: {
    habitable: "rgba(59, 130, 246, 0.08)",
    bedroom: "rgba(99, 102, 241, 0.10)",
    bathroom: "rgba(20, 184, 166, 0.12)",
    laundry: "rgba(14, 165, 233, 0.10)",
    hallway: "rgba(148, 163, 184, 0.10)",
    utility: "rgba(245, 158, 11, 0.10)",
    storage: "rgba(100, 116, 139, 0.10)",
  },
  handleFill: "#ffffff",
  handleStroke: "#2563eb",
  measureFill: "rgba(234, 179, 8, 0.10)",
  measureStroke: "#ca8a04",
  measureText: "#854d0e",
  violationStroke: "#dc2626",
  violationFill: "rgba(220, 38, 38, 0.14)",
  violationFillHover: "rgba(220, 38, 38, 0.28)",
  warningStroke: "#d97706",
  warningFill: "rgba(217, 119, 6, 0.14)",
  warningFillHover: "rgba(217, 119, 6, 0.26)",
  infoFill: "rgba(37, 99, 235, 0.12)",
  infoFillHover: "rgba(37, 99, 235, 0.24)",
  snapEndpoint: "#16a34a",
  snapMidpoint: "#0284c7",
  snapFace: "#9333ea",
  snapCrosshair: "#64748b",
};

const DARK_CANVAS_THEME: CanvasTheme = {
  mode: "dark",
  background: "#141417",
  gridMinor: "#1f1f24",
  gridMajor: "#2e2e36",
  selection: "#60a5fa",
  selectionSoft: "rgba(96, 165, 250, 0.55)",
  foundationStroke: "#a1a1aa",
  foundationFill: "#1e1e22",
  proposedWallStroke: "#f4f4f5",
  postFill: "#64748b",
  postStroke: "#e2e8f0",
  beamStroke: "#fbbf24",
  soffitStroke: "rgba(96, 165, 250, 0.35)",
  panelFill: "#eab308",
  panelStroke: "#fef08a",
  stubFill: "#38bdf8",
  stubStroke: "#7dd3fc",
  buckFill: "rgba(56, 189, 248, 0.25)",
  buckStroke: "#38bdf8",
  openingFill: "#0f172a",
  openingStroke: "#e2e8f0",
  openingDoorLeaf: "#94a3b8",
  openingWindowFill: "rgba(56, 189, 248, 0.2)",
  openingWindowStroke: "#38bdf8",
  openingWindowDetail: "#7dd3fc",
  openingSwingStroke: "#38bdf8",
  openingSwingFill: "rgba(56, 189, 248, 0.12)",
  fixtureStroke: "#2dd4bf",
  fixtureStrokeMuted: "#115e59",
  fixtureFill: "#1e293b",
  fixtureFillSoft: "#134e4a",
  fixtureClearanceFill: "rgba(45, 212, 191, 0.14)",
  fixtureClearanceStroke: "#2dd4bf",
  roomLabelText: "#e2e8f0",
  roomFills: {
    habitable: "rgba(59, 130, 246, 0.14)",
    bedroom: "rgba(99, 102, 241, 0.16)",
    bathroom: "rgba(20, 184, 166, 0.16)",
    laundry: "rgba(14, 165, 233, 0.15)",
    hallway: "rgba(148, 163, 184, 0.12)",
    utility: "rgba(245, 158, 11, 0.14)",
    storage: "rgba(100, 116, 139, 0.15)",
  },
  handleFill: "#0f172a",
  handleStroke: "#60a5fa",
  measureFill: "rgba(250, 204, 21, 0.14)",
  measureStroke: "#facc15",
  measureText: "#fde047",
  violationStroke: "#f87171",
  violationFill: "rgba(248, 113, 113, 0.16)",
  violationFillHover: "rgba(248, 113, 113, 0.30)",
  warningStroke: "#fbbf24",
  warningFill: "rgba(251, 191, 36, 0.15)",
  warningFillHover: "rgba(251, 191, 36, 0.28)",
  infoFill: "rgba(96, 165, 250, 0.16)",
  infoFillHover: "rgba(96, 165, 250, 0.28)",
  snapEndpoint: "#4ade80",
  snapMidpoint: "#38bdf8",
  snapFace: "#c084fc",
  snapCrosshair: "#94a3b8",
};

export function getCanvasTheme(mode: ThemeMode): CanvasTheme {
  return mode === "dark" ? DARK_CANVAS_THEME : LIGHT_CANVAS_THEME;
}
