import type { CadTool } from "../state/editorReducer.js";

export interface ToolGuidanceInfo {
  title: string;
  hint: string;
}

export function getToolGuidance(
  tool: CadTool,
  isDrafting = false,
): ToolGuidanceInfo {
  switch (tool) {
    case "select":
      return {
        title: "Select & Edit",
        hint: "Click an item to inspect · Drag endpoints to resize · Scroll to pan, Shift+Scroll or Pinch to zoom",
      };
    case "framed_wall":
      return isDrafting
        ? {
            title: "Drawing Framed Wall",
            hint: "Click end point, or type exact length (e.g. 12'6\") + Enter · Hold Shift for 45°/90° · Esc to cancel",
          }
        : {
            title: "Framed Wall",
            hint: "Click start point on canvas · Type exact length anytime · Hold Shift for 45°/90° lock",
          };
    case "foundation":
      return isDrafting
        ? {
            title: "Tracing Foundation",
            hint: "Click next corner · Double-click or click first point to close perimeter · Esc to cancel",
          }
        : {
            title: "Foundation Wall",
            hint: "Click corners to trace existing concrete foundation perimeter",
          };
    case "opening":
      return {
        title: "Door / Window Opening",
        hint: "Choose preset above · Hover over any wall to preview · Click to place",
      };
    case "bath_fixture":
      return {
        title: "Bathroom Fixture",
        hint: "Choose preset above · Click to place · Select and rotate 90° in Inspector",
      };
    case "measure":
      return isDrafting
        ? {
            title: "Measuring",
            hint: "Click second point to finish measurement · Esc to cancel",
          }
        : {
            title: "Measure Distance",
            hint: "Click two points anywhere on the plan to measure in ft-in",
          };
    case "pan":
      return {
        title: "Pan Canvas",
        hint: "Drag anywhere to pan · Or use 2-finger trackpad scroll from any tool",
      };
    case "post":
      return {
        title: "Existing Structural Post",
        hint: "Click to place an existing column/lally post on the plan",
      };
    case "beam":
      return {
        title: "Existing Structural Beam",
        hint: "Click start and end points to mark an overhead flush/drop beam",
      };
    case "soffit":
      return {
        title: "Existing HVAC Soffit",
        hint: "Click start and end points to mark low-clearance ductwork",
      };
    case "electrical_panel":
      return {
        title: "Existing Electrical Panel",
        hint: "Click to place main breaker panel (auto-checks NEC 30\"×36\" clearance)",
      };
    case "plumbing_stub":
      return {
        title: "Existing Plumbing Stub-Out",
        hint: "Click to mark rough-in floor drains or water lines",
      };
    case "window_buck":
      return {
        title: "Existing Window Buck",
        hint: "Click along a foundation wall to place an existing basement window",
      };
  }
}
