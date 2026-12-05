import type { ReactNode } from "react";
import type { BasementProject } from "@subgrade/geometry";
import type { ComplianceSummary, RuleFinding } from "@subgrade/rule-engine";
import type { BinPack1DResult, BinPack2DResult, PriceBook } from "@subgrade/takeoff";
import type { EditorAction, SelectedEntityRef } from "../../state/editorReducer.js";
import { PropertyInspector } from "../PropertyInspector.js";
import { CompliancePanel } from "./CompliancePanel.js";
import { TakeoffPreviewPanel } from "./TakeoffPreviewPanel.js";

export type SidebarTabId = "inspector" | "compliance" | "takeoff";

export interface SidebarPanelContext {
  project: BasementProject;
  selectedEntity: SelectedEntityRef;
  dispatch: (action: EditorAction) => void;
  compliance: ComplianceSummary;
  lumberPack: BinPack1DResult;
  drywallPack: BinPack2DResult;
  priceBook: PriceBook;
  onSelectFinding: (finding: RuleFinding) => void;
  onHoverFinding?: (finding: RuleFinding | null) => void;
  setActiveTab: (tab: SidebarTabId) => void;
}

export interface SidebarPanelDescriptor {
  id: SidebarTabId;
  getLabel: (ctx: SidebarPanelContext) => string;
  render: (ctx: SidebarPanelContext) => ReactNode;
}

/**
 * Slot-based registry for right-hand sidebar panels.
 * Future milestones (M3 Takeoff, M4 PDF) can extend or replace panels without editing Sidebar.tsx.
 */
export const SIDEBAR_PANEL_REGISTRY: readonly SidebarPanelDescriptor[] = [
  {
    id: "inspector",
    getLabel: () => "Inspector",
    render: (ctx) => (
      <PropertyInspector
        project={ctx.project}
        selectedEntity={ctx.selectedEntity}
        findings={ctx.compliance.findings}
        dispatch={ctx.dispatch}
      />
    ),
  },
  {
    id: "compliance",
    getLabel: (ctx) =>
      `Compliance (${ctx.compliance.errorCount + ctx.compliance.warningCount})`,
    render: (ctx) => (
      <CompliancePanel
        compliance={ctx.compliance}
        onSelectFinding={ctx.onSelectFinding}
        onHoverFinding={ctx.onHoverFinding}
        onFocusInspector={() => ctx.setActiveTab("inspector")}
      />
    ),
  },
  {
    id: "takeoff",
    getLabel: () => "Takeoff",
    render: (ctx) => (
      <TakeoffPreviewPanel
        lumberPack={ctx.lumberPack}
        drywallPack={ctx.drywallPack}
        priceBook={ctx.priceBook}
      />
    ),
  },
];
