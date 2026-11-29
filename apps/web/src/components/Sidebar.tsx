import type { ComplianceSummary } from "@subgrade/rule-engine";
import type { BinPack1DResult, BinPack2DResult, PriceBook } from "@subgrade/takeoff";

interface SidebarProps {
  compliance: ComplianceSummary;
  lumberPack: BinPack1DResult;
  drywallPack: BinPack2DResult;
  priceBook: PriceBook;
}

export function Sidebar({ compliance, lumberPack, drywallPack, priceBook }: SidebarProps) {
  return (
    <aside className="sidebar">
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
            <li key={`${finding.ruleId}-${idx}`} className={`finding finding-${finding.severity}`}>
              <div className="finding-title">
                <strong>{finding.severity.toUpperCase()}</strong> · {finding.codeReference}
              </div>
              <p>{finding.message}</p>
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
    </aside>
  );
}
