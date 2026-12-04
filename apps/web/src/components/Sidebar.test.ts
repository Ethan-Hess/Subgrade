import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { ComplianceSummary } from "@subgrade/rule-engine";
import { UTAH_PRICE_BOOK, pack1DLumber, pack2DDrywallSheets } from "@subgrade/takeoff";
import { SAMPLE_UTAH_PROJECT } from "../sampleProject.js";
import { Sidebar } from "./Sidebar.js";

describe("Sidebar compliance accessibility & source links", () => {
  it("renders ARIA status, non-color-only severity tags, aria-labels, and external sourceUrl links", () => {
    const compliance: ComplianceSummary = {
      jurisdiction: "US-UT",
      evaluatedAtIso: "2026-12-03T00:00:00.000Z",
      durationMs: 1.25,
      errorCount: 1,
      warningCount: 1,
      infoCount: 1,
      passed: false,
      findings: [
        {
          ruleId: "utah-irc-r305-1-ceiling-height",
          codeReference: "2021 IRC R305.1",
          sourceUrl: "https://codes.iccsafe.org/content/IRC2021P2/chapter-3-building-planning#IRC2021P2_Pt03_Ch03_SecR305.1",
          severity: "error",
          message: "Ceiling height 82\" is below 84\" minimum.",
          entityIds: ["room_living"],
        },
        {
          ruleId: "utah-irc-r302-11-fireblocking",
          codeReference: "2021 IRC R302.11",
          sourceUrl: "https://codes.iccsafe.org/content/IRC2021P2/chapter-3-building-planning#IRC2021P2_Pt03_Ch03_SecR302.11",
          severity: "warning",
          message: "Wall run exceeds 10 ft without fireblocking.",
          entityIds: ["pw1"],
        },
        {
          ruleId: "utah-nec-210-52-receptacles",
          codeReference: "2020 NEC 210.52",
          severity: "info",
          message: "Provide receptacles within 6 ft of any wall point.",
          entityIds: ["pw2"],
        },
      ],
    };

    const html = renderToStaticMarkup(
      createElement(Sidebar, {
        project: SAMPLE_UTAH_PROJECT,
        selectedEntity: null,
        dispatch: vi.fn(),
        compliance,
        lumberPack: pack1DLumber([{ id: "s1", label: "Stud", lengthIn: 92.625 }], 120),
        drywallPack: pack2DDrywallSheets([
          { id: "d1", label: "Sheet", widthIn: 96, heightIn: 48, moistureResistant: false },
        ]),
        priceBook: UTAH_PRICE_BOOK,
        onSelectFinding: vi.fn(),
        onHoverFinding: vi.fn(),
      }),
    );

    expect(html).toContain('role="status"');
    expect(html).toContain('id="sidebar-tab-inspector"');
    expect(html).toContain('aria-controls="sidebar-panel-inspector"');
    expect(html).toContain('id="sidebar-tab-compliance"');
    expect(html).toContain('aria-controls="sidebar-panel-compliance"');
    expect(html).toContain('role="tabpanel"');
    expect(html).toContain('aria-labelledby="sidebar-tab-compliance"');
    expect(html).toContain('id="sidebar-tab-takeoff"');
    expect(html).toContain("1 ERROR");
    expect(html).toContain("sg-badge--error");
    expect(html).toContain("sg-badge--warning");
    expect(html).toContain("sg-badge--info");
    expect(html).toContain('aria-label="Error 2021 IRC R305.1: Ceiling height 82&quot; is below 84&quot; minimum."');
    expect(html).toContain('target="_blank"');
    expect(html).toContain('rel="noopener noreferrer"');
    expect(html).toContain("Code Reference ↗");
    expect(html).toContain("https://codes.iccsafe.org/content/IRC2021P2/chapter-3-building-planning#IRC2021P2_Pt03_Ch03_SecR305.1");
  });

  it("pluralizes ERRORS badge and rejects non-http(s) sourceUrl schemes", () => {
    const compliance: ComplianceSummary = {
      jurisdiction: "US-UT",
      evaluatedAtIso: "2026-12-03T00:00:00.000Z",
      durationMs: 0.8,
      errorCount: 2,
      warningCount: 0,
      infoCount: 0,
      passed: false,
      findings: [
        {
          ruleId: "unsafe-url-finding",
          codeReference: "2021 IRC R305.1",
          sourceUrl: "javascript:alert(1)",
          severity: "error",
          message: "Unsafe URL should not render link.",
          entityIds: ["room_living"],
        },
        {
          ruleId: "safe-http-finding",
          codeReference: "2021 IRC R310.1",
          sourceUrl: "http://example.com/irc-r310",
          severity: "error",
          message: "Safe HTTP URL should render link.",
          entityIds: ["op1"],
        },
      ],
    };

    const html = renderToStaticMarkup(
      createElement(Sidebar, {
        project: SAMPLE_UTAH_PROJECT,
        selectedEntity: null,
        dispatch: vi.fn(),
        compliance,
        lumberPack: pack1DLumber([{ id: "s1", label: "Stud", lengthIn: 92.625 }], 120),
        drywallPack: pack2DDrywallSheets([
          { id: "d1", label: "Sheet", widthIn: 96, heightIn: 48, moistureResistant: false },
        ]),
        priceBook: UTAH_PRICE_BOOK,
        onSelectFinding: vi.fn(),
        onHoverFinding: vi.fn(),
      }),
    );

    expect(html).toContain("2 ERRORS");
    expect(html).not.toContain("javascript:alert(1)");
    expect(html).toContain("http://example.com/irc-r310");
  });
});
