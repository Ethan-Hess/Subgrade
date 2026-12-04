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
  onHoverFinding?: (finding: RuleFinding | null) => void;
}

function severityTag(severity: RuleFinding["severity"]): string {
  if (severity === "error") return "[ERROR]";
  if (severity === "warning") return "[WARN]";
  return "[INFO]";
}

function isSafeHttpUrl(url: string | undefined): url is string {
  if (!url) return false;
  return /^https?:\/\//i.test(url.trim());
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
  const [activeTab, setActiveTab] = useState<SidebarTab>("compliance");
  const prevSelectionRef = useRef<SelectedEntityRef>(null);
  const inspectorTabRef = useRef<HTMLButtonElement>(null);
  const complianceTabRef = useRef<HTMLButtonElement>(null);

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

  const handleTabKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
      e.preventDefault();
      const nextTab: SidebarTab =
        activeTab === "inspector" ? "compliance" : "inspector";
      setActiveTab(nextTab);
      if (nextTab === "inspector") {
        inspectorTabRef.current?.focus();
      } else {
        complianceTabRef.current?.focus();
      }
    }
  };

  return (
    <aside className="sidebar">
      <div
        className="sidebar-tabs"
        role="tablist"
        aria-label="Sidebar Panels"
        onKeyDown={handleTabKeyDown}
      >
        <button
          ref={inspectorTabRef}
          id="sidebar-tab-inspector"
          type="button"
          role="tab"
          aria-controls="sidebar-panel-inspector"
          aria-selected={activeTab === "inspector"}
          tabIndex={activeTab === "inspector" ? 0 : -1}
          className={`sidebar-tab ${activeTab === "inspector" ? "active" : ""}`}
          onClick={() => setActiveTab("inspector")}
        >
          Inspector
        </button>
        <button
          ref={complianceTabRef}
          id="sidebar-tab-compliance"
          type="button"
          role="tab"
          aria-controls="sidebar-panel-compliance"
          aria-selected={activeTab === "compliance"}
          tabIndex={activeTab === "compliance" ? 0 : -1}
          className={`sidebar-tab ${activeTab === "compliance" ? "active" : ""}`}
          onClick={() => setActiveTab("compliance")}
        >
          Compliance ({compliance.errorCount + compliance.warningCount})
        </button>
      </div>

      {activeTab === "inspector" ? (
        <div
          id="sidebar-panel-inspector"
          role="tabpanel"
          aria-labelledby="sidebar-tab-inspector"
        >
          <PropertyInspector
            project={project}
            selectedEntity={selectedEntity}
            dispatch={dispatch}
          />
        </div>
      ) : (
        <div
          id="sidebar-panel-compliance"
          role="tabpanel"
          aria-labelledby="sidebar-tab-compliance"
        >
          <section className="panel">
            <div className="panel-header">
              <h2>Utah 2021 IRC Compliance</h2>
              <span
                role="status"
                aria-live="polite"
                className={`badge ${compliance.passed ? "badge-ok" : "badge-err"}`}
              >
                {compliance.passed
                  ? "PASSED"
                  : `${compliance.errorCount} ${compliance.errorCount === 1 ? "ERROR" : "ERRORS"}`}
              </span>
            </div>
            <p className="muted" role="status">
              Checked in {compliance.durationMs.toFixed(2)} ms · {compliance.warningCount} warning(s)
            </p>
            <ul className="findings-list" aria-label="Compliance findings">
              {compliance.findings.map((finding, idx) => (
                <li
                  key={`${finding.ruleId}-${idx}`}
                  className={`finding finding-${finding.severity}`}
                  onMouseEnter={() => onHoverFinding?.(finding)}
                  onMouseLeave={() => onHoverFinding?.(null)}
                  onFocusCapture={() => onHoverFinding?.(finding)}
                  onBlur={(e) => {
                    if (!e.currentTarget.contains(e.relatedTarget)) {
                      onHoverFinding?.(null);
                    }
                  }}
                >
                  <button
                    type="button"
                    className="finding-btn"
                    aria-label={`${severityTag(finding.severity)} ${finding.codeReference}: ${finding.message}`}
                    onClick={() => {
                      onSelectFinding(finding);
                      if (finding.entityIds.length > 0) {
                        setActiveTab("inspector");
                      }
                    }}
                  >
                    <div className="finding-title">
                      <strong>{severityTag(finding.severity)}</strong> · {finding.codeReference}
                    </div>
                    <p>{finding.message}</p>
                  </button>
                  {isSafeHttpUrl(finding.sourceUrl) && (
                    <div className="finding-actions">
                      <a
                        href={finding.sourceUrl.trim()}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="finding-source-link"
                        aria-label={`View code reference for ${finding.codeReference} (opens in new tab)`}
                        onClick={(e) => e.stopPropagation()}
                      >
                        Code Reference ↗
                      </a>
                    </div>
                  )}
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
        </div>
      )}
    </aside>
  );
}
