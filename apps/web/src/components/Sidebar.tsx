import { useEffect, useRef, useState } from "react";
import type { BasementProject } from "@subgrade/geometry";
import type { ComplianceSummary, RuleFinding } from "@subgrade/rule-engine";
import type { BinPack1DResult, BinPack2DResult, PriceBook } from "@subgrade/takeoff";
import type { EditorAction, SelectedEntityRef } from "../state/editorReducer.js";
import { Tabs } from "../ui/index.js";
import {
  SIDEBAR_PANEL_REGISTRY,
  type SidebarPanelContext,
  type SidebarTabId,
} from "./sidebar/panelRegistry.js";

interface SidebarProps {
  project: BasementProject;
  selectedEntity: SelectedEntityRef;
  dispatch: (action: EditorAction) => void;
  compliance: ComplianceSummary;
  lumberPack: BinPack1DResult;
  drywallPack: BinPack2DResult;
  priceBook: PriceBook;
  onSelectFinding: (finding: RuleFinding) => void;
  onHoverFinding?: (finding: RuleFinding | null) => void;
}

export function Sidebar({
  project,
  selectedEntity,
  dispatch,
  compliance,
  lumberPack,
  drywallPack,
  priceBook,
  onSelectFinding,
  onHoverFinding,
}: SidebarProps) {
  const [activeTab, setActiveTab] = useState<SidebarTabId>("compliance");
  const prevSelectionRef = useRef<SelectedEntityRef>(null);

  useEffect(() => {
    const prev = prevSelectionRef.current;
    if (
      selectedEntity &&
      (!prev || prev.kind !== selectedEntity.kind || prev.id !== selectedEntity.id)
    ) {
      setActiveTab("inspector");
    }
    prevSelectionRef.current = selectedEntity;
  }, [selectedEntity]);

  const panelCtx: SidebarPanelContext = {
    project,
    selectedEntity,
    dispatch,
    compliance,
    lumberPack,
    drywallPack,
    priceBook,
    onSelectFinding,
    onHoverFinding,
    setActiveTab,
  };

  const activeDescriptor =
    SIDEBAR_PANEL_REGISTRY.find((p) => p.id === activeTab) ?? SIDEBAR_PANEL_REGISTRY[0]!;

  return (
    <aside className="sidebar" data-sg-component="sidebar">
      <Tabs
        ariaLabel="Sidebar Panels"
        activeId={activeTab}
        onChange={setActiveTab}
        tabs={SIDEBAR_PANEL_REGISTRY.map((panel) => ({
          id: panel.id,
          label: panel.getLabel(panelCtx),
          tabId: `sidebar-tab-${panel.id}`,
          panelId: `sidebar-panel-${panel.id}`,
        }))}
      >
        <div
          id={`sidebar-panel-${activeDescriptor.id}`}
          role="tabpanel"
          aria-labelledby={`sidebar-tab-${activeDescriptor.id}`}
        >
          {activeDescriptor.render(panelCtx)}
        </div>
      </Tabs>
    </aside>
  );
}
