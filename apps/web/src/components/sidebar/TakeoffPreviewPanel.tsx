import type { BinPack1DResult, BinPack2DResult, PriceBook } from "@subgrade/takeoff";
import { PanelSection } from "../../ui/index.js";

interface TakeoffPreviewPanelProps {
  lumberPack: BinPack1DResult;
  drywallPack: BinPack2DResult;
  priceBook: PriceBook;
}

export function TakeoffPreviewPanel({
  lumberPack,
  drywallPack,
  priceBook,
}: TakeoffPreviewPanelProps) {
  return (
    <div className="takeoff-panel-stack" data-sg-component="takeoff-preview-panel">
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
  );
}
