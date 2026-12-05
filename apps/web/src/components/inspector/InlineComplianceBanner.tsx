import type { RuleFinding } from "@subgrade/rule-engine";
import { Badge, type BadgeTone } from "../../ui/index.js";

interface InlineComplianceBannerProps {
  findings: readonly RuleFinding[];
  entityId: string;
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

export function InlineComplianceBanner({
  findings,
  entityId,
}: InlineComplianceBannerProps) {
  const matching = findings.filter((f) => f.entityIds.includes(entityId));
  if (matching.length === 0) return null;

  return (
    <div
      className="inline-compliance-banner"
      data-sg-component="inline-compliance-banner"
      role="region"
      aria-label="Compliance issues for selected item"
    >
      {matching.map((finding, idx) => (
        <div
          key={`${finding.ruleId}-${idx}`}
          className={`inline-compliance-item inline-compliance-item--${finding.severity}`}
        >
          <div className="finding-title">
            <Badge tone={severityTone(finding.severity)}>
              {severityLabel(finding.severity)}
            </Badge>
            <span className="finding-code-ref">{finding.codeReference}</span>
          </div>
          <p>{finding.message}</p>
          {isSafeHttpUrl(finding.sourceUrl) && (
            <a
              href={finding.sourceUrl.trim()}
              target="_blank"
              rel="noopener noreferrer"
              className="finding-source-link"
            >
              Code Reference ↗
            </a>
          )}
        </div>
      ))}
    </div>
  );
}
