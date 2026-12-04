import { describe, expect, it } from "vitest";
import { inchesToEighths, type BasementProject } from "@subgrade/geometry";
import {
  UTAH_2021_RULES,
  evaluateRules,
  utahBathroomClearanceRule,
  utahBathroomVentilationRule,
  utahCeilingHeightRule,
  utahElectricalRule,
  utahEgressWindowRule,
  utahFireblockingRule,
  utahSmokeCoAlarmRule,
} from "./index.js";

function createCompliantBaseProject(): BasementProject {
  return {
    id: "proj_utah_compliant",
    metadata: {
      name: "Compliant Basement",
      address: "123 Alpine Way, South Jordan, UT",
      jurisdiction: "US-UT-SouthJordan",
      defaultCeilingHeightIn: 96,
    },
    existingConditions: {
      foundationWalls: [
        {
          id: "fw1",
          path: [
            { x: 0, y: 0 },
            { x: inchesToEighths(480), y: 0 },
            { x: inchesToEighths(480), y: inchesToEighths(360) },
            { x: 0, y: inchesToEighths(360) },
          ],
          thicknessIn: 8,
          material: "cast_concrete",
          slabToJoistHeightIn: 96,
        },
      ],
      structuralPosts: [],
      structuralBeams: [
        {
          id: "b1",
          path: [
            { x: 0, y: inchesToEighths(180) },
            { x: inchesToEighths(480), y: inchesToEighths(180) },
          ],
          dropDepthIn: 12, // 96 - 12 = 84" >= 76"
          widthIn: 7.5,
        },
      ],
      hvacSoffits: [],
      utilities: {
        mainElectricalPanel: {
          id: "panel_main",
          position: { x: inchesToEighths(300), y: inchesToEighths(24) },
          widthIn: 20,
          requiredClearanceDepthIn: 36,
        },
        plumbingStubOuts: [],
      },
      windowBucks: [
        {
          id: "wb1",
          wallId: "fw1",
          offsetAlongWallIn: 48,
          widthIn: 36,
          heightIn: 30, // 1080 sq in >= 820.8 sq in
          sillHeightAboveSlabIn: 40, // <= 44"
          isEgress: true,
          windowWellProjectionIn: 36,
          windowWellDepthIn: 40,
        },
      ],
    },
    proposedLayers: {
      framedWalls: [
        {
          id: "w_bed_1",
          startPoint: { x: inchesToEighths(12), y: inchesToEighths(12) },
          endPoint: { x: inchesToEighths(120), y: inchesToEighths(12) }, // 9 ft <= 10 ft
          studSize: "2x4",
          studSpacingIn: 16,
          isFurringWall: false,
          gapToFoundationIn: 0.5,
          phase: "Framed",
        },
      ],
      openings: [],
      rooms: [
        {
          id: "room_bed",
          name: "Bedroom 1",
          boundaryWallIds: ["w_bed_1"],
          targetUse: "bedroom",
          finishedCeilingHeightIn: 84,
          moistureProtectionRequired: false,
          phase: "Framed",
          hasSmokeAlarm: true,
        },
        {
          id: "room_hall",
          name: "Hallway",
          boundaryWallIds: [],
          targetUse: "hallway",
          finishedCeilingHeightIn: 84,
          moistureProtectionRequired: false,
          phase: "Framed",
          hasSmokeAlarm: true,
          hasCoAlarm: true,
        },
        {
          id: "room_bath",
          name: "Basement Bathroom",
          boundaryWallIds: [],
          targetUse: "bathroom",
          finishedCeilingHeightIn: 80,
          moistureProtectionRequired: true,
          phase: "Framed",
          hasExhaustFanCfm: 50,
        },
      ],
      bathFixtures: [
        {
          id: "fix_toilet",
          roomId: "room_bath",
          type: "toilet",
          position: { x: inchesToEighths(30), y: inchesToEighths(100) },
          widthIn: 20,
          depthIn: 28,
          rotationDeg: 0,
        },
        {
          id: "fix_shower",
          roomId: "room_bath",
          type: "shower",
          position: { x: inchesToEighths(120), y: inchesToEighths(100) },
          widthIn: 36,
          depthIn: 36,
          rotationDeg: 0,
        },
      ],
    },
  };
}

describe("@subgrade/rule-engine Utah 2021 IRC", () => {
  it("exports all 7 rules in UTAH_2021_RULES and passes a compliant project", () => {
    expect(UTAH_2021_RULES).toHaveLength(7);
    const summary = evaluateRules(createCompliantBaseProject(), UTAH_2021_RULES);
    expect(summary.passed).toBe(true);
    expect(summary.errorCount).toBe(0);
    expect(summary.warningCount).toBe(0);
    expect(summary.infoCount).toBeGreaterThan(0);
  });

  describe("utahCeilingHeightRule (R305.1)", () => {
    it("passes when rooms, beams, soffits, and shower headroom meet minimums", () => {
      const summary = evaluateRules(createCompliantBaseProject(), [utahCeilingHeightRule]);
      expect(summary.errorCount).toBe(0);
    });

    it("flags low room ceilings, low beams/soffits, and obstructed 30x30 shower headroom", () => {
      const project = createCompliantBaseProject();
      project.proposedLayers.rooms[0]!.finishedCeilingHeightIn = 82; // bedroom < 84"
      project.proposedLayers.rooms[2]!.finishedCeilingHeightIn = 78; // bath < 80"
      project.existingConditions.structuralBeams[0]!.dropDepthIn = 22; // 96 - 22 = 74" < 76"
      project.existingConditions.hvacSoffits.push({
        id: "soffit_shower",
        path: [
          { x: inchesToEighths(120), y: inchesToEighths(118) },
          { x: inchesToEighths(160), y: inchesToEighths(118) },
        ],
        dropDepthIn: 18, // 96 - 18 = 78" < 80" over shower
        widthIn: 12,
      });

      const summary = evaluateRules(project, [utahCeilingHeightRule]);
      expect(summary.passed).toBe(false);
      expect(summary.findings.some((f) => f.entityIds.includes("room_bed"))).toBe(true);
      expect(summary.findings.some((f) => f.entityIds.includes("room_bath"))).toBe(true);
      expect(summary.findings.some((f) => f.entityIds.includes("b1"))).toBe(true);
      const showerFinding = summary.findings.find(
        (f) => f.entityIds.includes("fix_shower") && f.entityIds.includes("soffit_shower"),
      );
      expect(showerFinding).toBeDefined();
      expect(showerFinding?.clearanceZone).toBeDefined();
      expect(showerFinding?.clearanceZone?.width).toBe(inchesToEighths(30));
      expect(showerFinding?.clearanceZone?.height).toBe(inchesToEighths(30));

      // Low bath ceiling should be reported once for room_bath, not double-reported on fix_shower
      const bathCeilingFindings = summary.findings.filter((f) => f.entityIds.includes("room_bath"));
      expect(bathCeilingFindings).toHaveLength(1);
    });

    it("places 30x30 headroom box at showerhead end of tub_shower and uses nearest foundationWall height", () => {
      const project = createCompliantBaseProject();
      project.proposedLayers.bathFixtures.push({
        id: "fix_tub",
        roomId: "room_bath",
        type: "tub_shower",
        position: { x: inchesToEighths(200), y: inchesToEighths(100) },
        widthIn: 60,
        depthIn: 30,
        rotationDeg: 0,
      });
      // Soffit at showerhead end (x=200..230), not center (x=215..245)
      project.existingConditions.hvacSoffits.push({
        id: "soffit_head",
        path: [
          { x: inchesToEighths(205), y: inchesToEighths(100) },
          { x: inchesToEighths(205), y: inchesToEighths(130) },
        ],
        dropDepthIn: 18,
        widthIn: 6,
      });
      // Nearest foundation wall with 90" slab-to-joist height
      project.existingConditions.foundationWalls.push({
        id: "fw_stepped",
        path: [
          { x: inchesToEighths(200), y: inchesToEighths(95) },
          { x: inchesToEighths(260), y: inchesToEighths(95) },
        ],
        thicknessIn: 8,
        material: "cast_concrete",
        slabToJoistHeightIn: 90,
      });

      const summary = evaluateRules(project, [utahCeilingHeightRule]);
      const tubFinding = summary.findings.find(
        (f) => f.entityIds.includes("fix_tub") && f.entityIds.includes("soffit_head"),
      );
      expect(tubFinding).toBeDefined();
      expect(tubFinding?.clearanceZone?.x).toBe(inchesToEighths(200));
      expect(tubFinding?.message).toContain('72"'); // 90 - 18 = 72"
    });
  });

  describe("utahEgressWindowRule (R310)", () => {
    it("passes with a compliant WindowBuck or WallOpening egress window", () => {
      const project = createCompliantBaseProject();
      const summary = evaluateRules(project, [utahEgressWindowRule]);
      expect(summary.errorCount).toBe(0);
      expect(summary.warningCount).toBe(0);

      // Also passes via WallOpening kind="egress_window"
      project.existingConditions.windowBucks = [];
      project.proposedLayers.openings.push({
        id: "op_egress",
        wallId: "w_bed_1",
        kind: "egress_window",
        offsetAlongWallEighths: inchesToEighths(24),
        widthIn: 24,
        heightIn: 36, // 864 sq in >= 820.8
        sillHeightIn: 42,
      });
      const openingSummary = evaluateRules(project, [utahEgressWindowRule]);
      expect(openingSummary.errorCount).toBe(0);
    });

    it("flags missing egress, undersized dimensions, shallow well, and deep well ladder warning", () => {
      const missingProject = createCompliantBaseProject();
      missingProject.existingConditions.windowBucks = [];
      const missingSummary = evaluateRules(missingProject, [utahEgressWindowRule]);
      expect(missingSummary.errorCount).toBe(1);
      expect(missingSummary.findings[0]?.entityIds).toContain("room_bed");

      const badBuckProject = createCompliantBaseProject();
      badBuckProject.existingConditions.windowBucks[0] = {
        id: "wb_bad",
        wallId: "fw1",
        offsetAlongWallIn: 48,
        widthIn: 18, // < 20
        heightIn: 22, // < 24 and 396 < 820.8
        sillHeightAboveSlabIn: 46, // > 44
        isEgress: true,
        windowWellProjectionIn: 30, // < 36
        windowWellDepthIn: 48, // > 44 -> warning
      };
      const badSummary = evaluateRules(badBuckProject, [utahEgressWindowRule]);
      expect(badSummary.errorCount).toBe(1);
      expect(badSummary.warningCount).toBe(1);
      expect(badSummary.findings.some((f) => f.severity === "error" && f.entityIds.includes("wb_bad"))).toBe(true);
      expect(badSummary.findings.some((f) => f.severity === "warning" && f.entityIds.includes("wb_bad"))).toBe(true);
    });

    it("ignores non-egress windows when an egress window exists, and requires windowWellProjectionIn >= 36 when depth > 0", () => {
      const project = createCompliantBaseProject();
      project.existingConditions.windowBucks.push({
        id: "wb_small_decorative",
        wallId: "fw1",
        offsetAlongWallIn: 96,
        widthIn: 16,
        heightIn: 16,
        sillHeightAboveSlabIn: 50,
      });
      const summary = evaluateRules(project, [utahEgressWindowRule]);
      expect(summary.errorCount).toBe(0);

      // Missing windowWellProjectionIn when windowWellDepthIn > 0
      project.existingConditions.windowBucks[0]!.windowWellProjectionIn = undefined;
      project.existingConditions.windowBucks[0]!.windowWellDepthIn = 30;
      const missingProjSummary = evaluateRules(project, [utahEgressWindowRule]);
      expect(missingProjSummary.errorCount).toBe(1);
      expect(missingProjSummary.findings[0]?.message).toContain("window well projection");
    });
  });

  describe("utahFireblockingRule (R302.11)", () => {
    it("passes for non-furring walls <= 10 ft", () => {
      const summary = evaluateRules(createCompliantBaseProject(), [utahFireblockingRule]);
      expect(summary.warningCount).toBe(0);
    });

    it("warns on > 10 ft runs and isFurringWall concealed spaces with sourceUrl", () => {
      const project = createCompliantBaseProject();
      project.proposedLayers.framedWalls.push({
        id: "w_furring_long",
        startPoint: { x: 0, y: inchesToEighths(4) },
        endPoint: { x: inchesToEighths(180), y: inchesToEighths(4) }, // 15 ft
        studSize: "2x4",
        studSpacingIn: 16,
        isFurringWall: true,
        gapToFoundationIn: 0.5,
        phase: "Framed",
      });
      const summary = evaluateRules(project, [utahFireblockingRule]);
      expect(summary.warningCount).toBe(2);
      expect(summary.findings.every((f) => Boolean(f.sourceUrl))).toBe(true);
      expect(summary.findings.every((f) => f.entityIds.includes("w_furring_long"))).toBe(true);
    });
  });

  describe("utahSmokeCoAlarmRule (R314/R315)", () => {
    it("passes when bedrooms have smoke alarms and hallway/habitable has combo alarm", () => {
      const summary = evaluateRules(createCompliantBaseProject(), [utahSmokeCoAlarmRule]);
      expect(summary.errorCount).toBe(0);
    });

    it("errors when bedroom lacks smoke alarm or no hallway/habitable has smoke+CO alarm", () => {
      const project = createCompliantBaseProject();
      project.proposedLayers.rooms[0]!.hasSmokeAlarm = false;
      project.proposedLayers.rooms[1]!.hasCoAlarm = false;

      const summary = evaluateRules(project, [utahSmokeCoAlarmRule]);
      expect(summary.errorCount).toBe(2);
      expect(summary.findings.every((f) => f.entityIds.includes("room_bed"))).toBe(true);
    });

    it("requires basement-level smoke alarm when no bedrooms exist, and allows separate smoke + CO alarms", () => {
      const noBedProject = createCompliantBaseProject();
      noBedProject.proposedLayers.rooms = [
        {
          id: "room_rec",
          name: "Rec Room",
          boundaryWallIds: [],
          targetUse: "habitable",
          finishedCeilingHeightIn: 84,
          moistureProtectionRequired: false,
          phase: "Framed",
          hasSmokeAlarm: false,
        },
      ];
      const noBedSummary = evaluateRules(noBedProject, [utahSmokeCoAlarmRule]);
      expect(noBedSummary.errorCount).toBe(1);
      expect(noBedSummary.findings[0]?.entityIds).toContain("room_rec");

      const splitAlarmProject = createCompliantBaseProject();
      splitAlarmProject.proposedLayers.rooms[1]!.hasCoAlarm = false; // hallway has smoke only
      splitAlarmProject.proposedLayers.rooms.push({
        id: "room_hab",
        name: "Living Area",
        boundaryWallIds: [],
        targetUse: "habitable",
        finishedCeilingHeightIn: 84,
        moistureProtectionRequired: false,
        phase: "Framed",
        hasCoAlarm: true, // habitable has CO only
      });
      const splitSummary = evaluateRules(splitAlarmProject, [utahSmokeCoAlarmRule]);
      expect(splitSummary.errorCount).toBe(0);
    });
  });

  describe("utahElectricalRule (NEC 110.26/210.52/210.8/210.12)", () => {
    it("passes clear 30x36 panel space and emits GFCI, AFCI, and receptacle spacing advisories", () => {
      const summary = evaluateRules(createCompliantBaseProject(), [utahElectricalRule]);
      expect(summary.errorCount).toBe(0);
      expect(summary.infoCount).toBe(3); // bedroom AFCI, bathroom GFCI, w_bed_1 >= 2 ft receptacle spacing
    });

    it("errors with clearanceZone on shallow panel depth and wall/post/fixture obstructions", () => {
      const project = createCompliantBaseProject();
      project.existingConditions.utilities.mainElectricalPanel!.requiredClearanceDepthIn = 30;
      project.existingConditions.structuralPosts.push({
        id: "post_panel",
        position: { x: inchesToEighths(312), y: inchesToEighths(40) },
        type: "steel_telepost",
        diameterIn: 4,
      });

      const summary = evaluateRules(project, [utahElectricalRule]);
      expect(summary.errorCount).toBe(2);
      for (const err of summary.findings.filter((f) => f.severity === "error")) {
        expect(err.clearanceZone).toBeDefined();
        expect(err.entityIds).toContain("panel_main");
      }
    });
  });

  describe("utahBathroomVentilationRule (M1505.4/R303.3)", () => {
    it("passes with >= 50 CFM fan or operable >= 3 sq ft window", () => {
      const fanSummary = evaluateRules(createCompliantBaseProject(), [utahBathroomVentilationRule]);
      expect(fanSummary.errorCount).toBe(0);

      const winProject = createCompliantBaseProject();
      winProject.proposedLayers.rooms[2]!.hasExhaustFanCfm = 0;
      winProject.proposedLayers.rooms[2]!.hasOperableWindow = true;
      winProject.proposedLayers.rooms[2]!.polygon = [
        { x: inchesToEighths(200), y: inchesToEighths(8.5) },
        { x: inchesToEighths(300), y: inchesToEighths(8.5) },
        { x: inchesToEighths(300), y: inchesToEighths(100) },
        { x: inchesToEighths(200), y: inchesToEighths(100) },
      ];
      winProject.existingConditions.windowBucks.push({
        id: "wb_bath",
        wallId: "fw1",
        offsetAlongWallIn: 220,
        widthIn: 24,
        heightIn: 24, // 4 sq ft >= 3 sq ft
        sillHeightAboveSlabIn: 48,
      });
      const winSummary = evaluateRules(winProject, [utahBathroomVentilationRule]);
      expect(winSummary.errorCount).toBe(0);
    });

    it("errors when hasOperableWindow is true but no >= 3 sq ft window record is matched", () => {
      const project = createCompliantBaseProject();
      project.proposedLayers.rooms[2]!.hasExhaustFanCfm = 0;
      project.proposedLayers.rooms[2]!.hasOperableWindow = true;
      const summary = evaluateRules(project, [utahBathroomVentilationRule]);
      expect(summary.errorCount).toBe(1);
      expect(summary.findings[0]?.entityIds).toContain("room_bath");
    });

    it("errors with sourceUrl when fan < 50 CFM and no >= 3 sq ft operable window", () => {
      const project = createCompliantBaseProject();
      project.proposedLayers.rooms[2]!.hasExhaustFanCfm = 0;
      project.proposedLayers.rooms[2]!.hasOperableWindow = false;
      const summary = evaluateRules(project, [utahBathroomVentilationRule]);
      expect(summary.errorCount).toBe(1);
      expect(summary.findings[0]?.sourceUrl).toBeDefined();
      expect(summary.findings[0]?.entityIds).toContain("room_bath");
    });
  });

  describe("utahBathroomClearanceRule (IPC 405.3.1/P2705.1)", () => {
    it("passes when toilet side/front and shower/vanity front clearances are unobstructed", () => {
      const summary = evaluateRules(createCompliantBaseProject(), [utahBathroomClearanceRule]);
      expect(summary.errorCount).toBe(0);
    });

    it("flags toilet 15-inch side centerline and 21-inch front clearance obstructions", () => {
      const project = createCompliantBaseProject();
      // Place vanity within 15" of toilet centerline and another wall in front of toilet
      project.proposedLayers.bathFixtures.push({
        id: "fix_vanity_close",
        roomId: "room_bath",
        type: "vanity",
        position: { x: inchesToEighths(50), y: inchesToEighths(100) }, // 20" wide toilet ends at x=50, centerline=40, right side clearance goes to x=55 -> overlaps vanity!
        widthIn: 24,
        depthIn: 21,
        rotationDeg: 0,
      });
      project.proposedLayers.framedWalls.push({
        id: "w_front_block",
        startPoint: { x: inchesToEighths(20), y: inchesToEighths(140) },
        endPoint: { x: inchesToEighths(80), y: inchesToEighths(140) }, // cuts through 21" front clearance of toilet (y=128..149)
        studSize: "2x4",
        studSpacingIn: 16,
        isFurringWall: false,
        gapToFoundationIn: 0.5,
        phase: "Framed",
      });

      const summary = evaluateRules(project, [utahBathroomClearanceRule]);
      expect(summary.errorCount).toBeGreaterThanOrEqual(2);
      expect(
        summary.findings.some(
          (f) => f.entityIds.includes("fix_toilet") && f.entityIds.includes("fix_vanity_close"),
        ),
      ).toBe(true);
      expect(
        summary.findings.some(
          (f) => f.entityIds.includes("fix_toilet") && f.entityIds.includes("w_front_block"),
        ),
      ).toBe(true);
      expect(summary.findings.every((f) => Boolean(f.clearanceZone))).toBe(true);
    });

    it("flags wall-thickness intrusions and structuralPost obstructions in bathroom clearances", () => {
      const project = createCompliantBaseProject();
      // 2x4 wall (half thickness = 1.75") at y=150 is 1" past front clearance (y=128..149) -> intrudes!
      project.proposedLayers.framedWalls.push({
        id: "w_thickness_intrude",
        startPoint: { x: inchesToEighths(20), y: inchesToEighths(150) },
        endPoint: { x: inchesToEighths(80), y: inchesToEighths(150) },
        studSize: "2x4",
        studSpacingIn: 16,
        isFurringWall: false,
        gapToFoundationIn: 0.5,
        phase: "Framed",
      });
      project.existingConditions.structuralPosts.push({
        id: "post_bath",
        position: { x: inchesToEighths(40), y: inchesToEighths(135) },
        type: "steel_telepost",
        diameterIn: 4,
      });

      const summary = evaluateRules(project, [utahBathroomClearanceRule]);
      expect(
        summary.findings.some(
          (f) => f.entityIds.includes("fix_toilet") && f.entityIds.includes("w_thickness_intrude"),
        ),
      ).toBe(true);
      expect(
        summary.findings.some(
          (f) => f.entityIds.includes("fix_toilet") && f.entityIds.includes("post_bath"),
        ),
      ).toBe(true);
    });
  });
});
