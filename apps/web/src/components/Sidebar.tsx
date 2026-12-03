import { useEffect, useRef, useState } from "react";
import type { BasementProject } from "@subgrade/geometry";
import type { ComplianceSummary, RuleFinding } from "@subgrade/rule-engine";
import type { BinPack1DResult, BinPack2DResult, PriceBook } from "@subgrade/takeoff";
import type { EditorAction, SelectedEntityRef } from "../state/editorReducer.js";
import { PropertyInspector } from "./PropertyInspector.js";

type SidebarTab = "inspector" | "compliance";

interface SidebarProps {
  project: BasementProject;
  selectedEntity: SelectedEntityRef;
  dispatch: (action: EditorAction) => void;
  compliance: ComplianceSummary;
  lumberPack: BinPack1DResult;
  drywallPack: BinPack2DResult;
  priceBook: PriceBook;
  onSelectFinding: (finding: RuleFinding) => void;
}

function severityTag(severity: RuleFinding["severity"]): string {
  if (severity === "error") return "[ERROR]";
  if (severity === "warning") return "[WARN]";
  return "[INFO]";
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
}: SidebarProps) {
  const [activeTab, setActiveTab] = useState<SidebarTab>("compliance");
  const prevSelectionRef = useRef<SelectedEntityRef>(null);

  useEffect(() => {
    if (selectedEntity && !prevSelectionRef.current) {
      setActiveTab("inspector");
    }
    prevSelectionRef.current = selectedEntity;
  }, [selectedEntity]);

  return (
    <aside className="sidebar">
      <div className="sidebar-tabs" role="tablist" aria-label="Sidebar Panels">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "inspector"}
          className={`sidebar-tab ${activeTab === "inspector" ? "active" : ""}`}
          onClick={() => setActiveTab("inspector")}
        >
          Inspector
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "compliance"}
          className={`sidebar-tab ${activeTab === "compliance" ? "active" : ""}`}
          onClick={() => setActiveTab("compliance")}
        >
          Compliance ({compliance.errorCount + compliance.warningCount})
        </button>
      </div>

      {activeTab === "inspector" ? (
        <PropertyInspector
          project={project}
          selectedEntity={selectedEntity}
          dispatch={dispatch}
        />
      ) : (
        <>
          <section className="panel">
            <div className="panel-header">
              <h2>Utah 2021 IRC Compliance</h2>
              <span className={`badge ${compliance.passed ? "badge-ok" : "badge-err"}`}>
                {compliance.passed ? "PASSED" : `${compliance.errorCount} ERROR`}
              </span>
            </div>
            <p className="muted">
              Checked in {compliance.durationMs.toFixed(2)} ms · {compliance.warningCount} warning(s)
            </p>
            <ul className="findings-list">
              {compliance.findings.map((finding, idx) => (
                <li
                  key={`${finding.ruleId}-${idx}`}
                  className={`finding finding-${finding.severity}`}
                >
                  <button
                    type="button"
                    className="finding-btn"
                    onClick={() => onSelectFinding(finding)}
                  >
                    <div className="finding-title">
                      <strong>{severityTag(finding.severity)}</strong> · {finding.codeReference}
                    </div>
                    <p>{finding.message}</p>
                  </button>
                </li>
              ))}
            </ul>
          </section>

          <section className="panel">
            <h2>Takeoff &amp; Nesting Preview</h2>
            <div className="stat-grid">
              <div className="stat-card">
                <span className="stat-label">1D Lumber (10&apos; SPF)</span>
                <strong>{lumberPack.totalBoards} boards</strong>
                <span className="muted">{lumberPack.wastePercent.toFixed(1)}% waste</span>
              </div>
              <div className="stat-card">
                <span className="stat-label">2D Drywall (4x8)</span>
                <strong>{drywallPack.totalSheets} sheets</strong>
                <span className="muted">
                  {drywallPack.scrapEfficiencyPercent.toFixed(1)}% utilization
                </span>
              </div>
            </div>
          </section>

          <section className="panel">
            <h2>Utah Price Book ({priceBook.region})</h2>
            <ul className="price-list">
              {priceBook.items.slice(0, 5).map((item) => (
                <li key={item.sku}>
                  <span>{item.name}</span>
                  <strong>
                    ${item.unitPrice.toFixed(2)}/{item.unit}
                  </strong>
                </li>
              ))}
            </ul>
          </section>
        </>
      )}
    </aside>
  );
}
