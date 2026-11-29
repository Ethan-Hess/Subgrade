import { useMemo, useState } from "react";
import {
  COARSE_SNAP_EIGHTHS,
  CONSTRUCTION_PHASES,
  FINE_SNAP_EIGHTHS,
  formatArchitectural,
  type ConstructionPhase,
  type EighthInches,
  type Point2D,
} from "@subgrade/geometry";
import { UTAH_2021_RULES, evaluateRules } from "@subgrade/rule-engine";
import { UTAH_PRICE_BOOK, pack1DLumber, pack2DDrywallSheets } from "@subgrade/takeoff";
import { BasementCanvas } from "./components/BasementCanvas.js";
import { Sidebar } from "./components/Sidebar.js";
import { SAMPLE_UTAH_PROJECT } from "./sampleProject.js";

export function App() {
  const [activePhase, setActivePhase] = useState<ConstructionPhase>("Framed");
  const [snapStep, setSnapStep] = useState<EighthInches>(COARSE_SNAP_EIGHTHS);
  const [cursor, setCursor] = useState<Point2D>({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);

  const compliance = useMemo(
    () => evaluateRules(SAMPLE_UTAH_PROJECT, UTAH_2021_RULES),
    [],
  );

  const lumberPack = useMemo(
    () =>
      pack1DLumber(
        [
          { id: "s1", label: "Stud 1", lengthIn: 92.625 },
          { id: "s2", label: "Stud 2", lengthIn: 92.625 },
          { id: "s3", label: "Fireblock", lengthIn: 14.5 },
          { id: "s4", label: "Header", lengthIn: 38.5 },
        ],
        120,
      ),
    [],
  );

  const drywallPack = useMemo(
    () =>
      pack2DDrywallSheets([
        { id: "d1", label: "Living North Upper", widthIn: 96, heightIn: 48, moistureResistant: false },
        { id: "d2", label: "Living North Lower", widthIn: 72, heightIn: 48, moistureResistant: false },
        { id: "d3", label: "Bath Wet Wall", widthIn: 60, heightIn: 48, moistureResistant: true },
      ]),
    [],
  );

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="brand">
          <strong>Subgrade</strong>
          <span className="muted">{SAMPLE_UTAH_PROJECT.metadata.address}</span>
        </div>

        <div className="controls">
          <label className="control-group">
            <span>Phase</span>
            <select
              value={activePhase}
              onChange={(e) => setActivePhase(e.target.value as ConstructionPhase)}
            >
              {CONSTRUCTION_PHASES.map((phase) => (
                <option key={phase} value={phase}>
                  {phase}
                </option>
              ))}
            </select>
          </label>

          <div className="snap-toggle" role="group" aria-label="Grid Snap">
            <button
              type="button"
              className={snapStep === COARSE_SNAP_EIGHTHS ? "active" : ""}
              onClick={() => setSnapStep(COARSE_SNAP_EIGHTHS)}
            >
              Snap 1&quot;
            </button>
            <button
              type="button"
              className={snapStep === FINE_SNAP_EIGHTHS ? "active" : ""}
              onClick={() => setSnapStep(FINE_SNAP_EIGHTHS)}
            >
              Snap 1/4&quot;
            </button>
          </div>

          <div className="readout">
            <span>
              X: {formatArchitectural(cursor.x)} · Y: {formatArchitectural(cursor.y)}
            </span>
            <span>{Math.round(zoom * 100)}%</span>
          </div>
        </div>
      </header>

      <main className="workspace">
        <BasementCanvas
          project={SAMPLE_UTAH_PROJECT}
          snapStepEighths={snapStep}
          onCursorMove={setCursor}
          onZoomChange={setZoom}
        />
        <Sidebar
          compliance={compliance}
          lumberPack={lumberPack}
          drywallPack={drywallPack}
          priceBook={UTAH_PRICE_BOOK}
        />
      </main>
    </div>
  );
}
