import type { ComplianceSummary, RuleFinding } from "@subgrade/rule-engine";
import { Badge, ListRowButton, type BadgeTone } from "../../ui/index.js";

interface CompliancePanelProps {
  compliance: ComplianceSummary;
  onSelectFinding: (finding: RuleFinding) => void;
  onHoverFinding?: (finding: RuleFinding | null) => void;
  onFocusInspector?: () => void;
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

export function CompliancePanel({
  compliance,
  onSelectFinding,
  onHoverFinding,
  onFocusInspector,
}: CompliancePanelProps) {
  return (
    <section className="panel" data-sg-component="compliance-panel">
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
            <ListRowButton
              className="finding-btn"
              aria-label={`${severityLabel(finding.severity)} ${finding.codeReference}: ${finding.message}`}
              onClick={() => {
                onSelectFinding(finding);
                if (finding.entityIds.length > 0) {
                  onFocusInspector?.();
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
            </ListRowButton>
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
  );
}
