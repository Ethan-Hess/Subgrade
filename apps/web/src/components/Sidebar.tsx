import { useEffect, useRef, useState } from "react";
import type { BasementProject } from "@subgrade/geometry";
import type { ComplianceSummary, RuleFinding } from "@subgrade/rule-engine";
import type { BinPack1DResult, BinPack2DResult, PriceBook } from "@subgrade/takeoff";
import type { EditorAction, SelectedEntityRef } from "../state/editorReducer.js";
import { Badge, PanelSection, type BadgeTone } from "../ui/index.js";
import { PropertyInspector } from "./PropertyInspector.js";

type SidebarTab = "inspector" | "compliance" | "takeoff";

const TAB_ORDER: readonly SidebarTab[] = ["inspector", "compliance", "takeoff"];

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

function severityLabel(severity: RuleFinding["severity"]): string {
  if (severity === "error") return "Error";
  if (severity === "warning") return "Warn";
  return "Info";
}

function severityTone(severity: RuleFinding["severity"]): BadgeTone {
  if (severity === "error") return "error";
  if (severity === "warning") return "warning";
  return "info";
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
  const tabRefs = useRef<Record<SidebarTab, HTMLButtonElement | null>>({
    inspector: null,
    compliance: null,
    takeoff: null,
  });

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
      const idx = TAB_ORDER.indexOf(activeTab);
      const delta = e.key === "ArrowRight" ? 1 : -1;
      const nextTab = TAB_ORDER[(idx + delta + TAB_ORDER.length) % TAB_ORDER.length]!;
      setActiveTab(nextTab);
      tabRefs.current[nextTab]?.focus();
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
          ref={(el) => {
            tabRefs.current.inspector = el;
          }}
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
          ref={(el) => {
            tabRefs.current.compliance = el;
          }}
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
        <button
          ref={(el) => {
            tabRefs.current.takeoff = el;
          }}
          id="sidebar-tab-takeoff"
          type="button"
          role="tab"
          aria-controls="sidebar-panel-takeoff"
          aria-selected={activeTab === "takeoff"}
          tabIndex={activeTab === "takeoff" ? 0 : -1}
          className={`sidebar-tab ${activeTab === "takeoff" ? "active" : ""}`}
          onClick={() => setActiveTab("takeoff")}
        >
          Takeoff
        </button>
      </div>

      {activeTab === "inspector" && (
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
      )}

      {activeTab === "compliance" && (
        <div
          id="sidebar-panel-compliance"
          role="tabpanel"
          aria-labelledby="sidebar-tab-compliance"
        >
          <section className="panel">
            <div className="panel-header">
              <h2>Utah 2021 IRC Compliance</h2>
              <Badge
                role="status"
                aria-live="polite"
                tone={compliance.passed ? "pass" : "error"}
              >
                {compliance.passed
                  ? "PASSED"
                  : `${compliance.errorCount} ${compliance.errorCount === 1 ? "ERROR" : "ERRORS"}`}
              </Badge>
            </div>
            <p className="muted tabular-nums" role="status">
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
                    aria-label={`${severityLabel(finding.severity)} ${finding.codeReference}: ${finding.message}`}
                    onClick={() => {
                      onSelectFinding(finding);
                      if (finding.entityIds.length > 0) {
                        setActiveTab("inspector");
                      }
                    }}
                  >
                    <div className="finding-title">
                      <Badge tone={severityTone(finding.severity)}>
                        {severityLabel(finding.severity)}
                      </Badge>
                      <span className="finding-code-ref">{finding.codeReference}</span>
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
        </div>
      )}

      {activeTab === "takeoff" && (
        <div
          id="sidebar-panel-takeoff"
          role="tabpanel"
          aria-labelledby="sidebar-tab-takeoff"
          className="takeoff-panel-stack"
        >
          <PanelSection title="Takeoff & Nesting Preview">
            <div className="stat-grid">
              <div className="stat-card">
                <span className="stat-label">1D Lumber (10&apos; SPF)</span>
                <strong className="tabular-nums">{lumberPack.totalBoards} boards</strong>
                <span className="muted tabular-nums">
                  {lumberPack.wastePercent.toFixed(1)}% waste
                </span>
              </div>
              <div className="stat-card">
                <span className="stat-label">2D Drywall (4x8)</span>
                <strong className="tabular-nums">{drywallPack.totalSheets} sheets</strong>
                <span className="muted tabular-nums">
                  {drywallPack.scrapEfficiencyPercent.toFixed(1)}% utilization
                </span>
              </div>
            </div>
          </PanelSection>

          <PanelSection title={`Utah Price Book (${priceBook.region})`}>
            <ul className="price-list">
              {priceBook.items.slice(0, 5).map((item) => (
                <li key={item.sku}>
                  <span>{item.name}</span>
                  <strong className="tabular-nums">
                    ${item.unitPrice.toFixed(2)}/{item.unit}
                  </strong>
                </li>
              ))}
            </ul>
          </PanelSection>
        </div>
      )}
    </aside>
  );
}
