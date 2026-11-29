import { distanceEighths, eighthsToInches } from "@subgrade/geometry";
import type { RuleDefinition, RuleFinding } from "../types.js";

export const UTAH_IRC_2021_THRESHOLDS = {
  habitableMinCeilingIn: 84.0, // 7'-0"
  bathroomLaundryMinCeilingIn: 80.0, // 6'-8"
  projectionMinClearanceIn: 76.0, // 6'-4"
  egressMinAreaSqIn: 820.8, // 5.7 sq ft
  egressMinHeightIn: 24.0,
  egressMinWidthIn: 20.0,
  egressMaxSillIn: 44.0,
  windowWellMinProjectionIn: 36.0,
  windowWellLadderThresholdDepthIn: 44.0,
  fireblockMaxRunFt: 10.0,
  receptacleMaxSpacingFt: 12.0,
  receptacleMinWallSegmentFt: 2.0,
  bathMinExhaustCfm: 50,
} as const;

const IRC_R305_URL =
  "https://codes.iccsafe.org/s/UTRC2021P1/chapter-3-building-planning/UTRC2021P1-Ch03-SecR305.1";

export const utahCeilingHeightRule: RuleDefinition = {
  id: "utah-irc-r305-1-ceiling-height",
  jurisdiction: "US-UT",
  title: "Minimum Ceiling Height",
  codeReference: "2021 Utah IRC R305.1",
  sourceUrl: IRC_R305_URL,
  evaluate({ project }) {
    const findings: RuleFinding[] = [];

    for (const room of project.proposedLayers.rooms) {
      if (
        room.targetUse === "habitable" ||
        room.targetUse === "bedroom" ||
        room.targetUse === "hallway"
      ) {
        if (room.finishedCeilingHeightIn < UTAH_IRC_2021_THRESHOLDS.habitableMinCeilingIn) {
          findings.push({
            ruleId: this.id,
            codeReference: this.codeReference,
            sourceUrl: this.sourceUrl,
            severity: "error",
            message: `Ceiling height in ${room.name} is ${room.finishedCeilingHeightIn}". Minimum required finished ceiling height is 7'-0" (84").`,
            entityIds: [room.id],
          });
        }
      } else if (room.targetUse === "bathroom" || room.targetUse === "laundry") {
        if (room.finishedCeilingHeightIn < UTAH_IRC_2021_THRESHOLDS.bathroomLaundryMinCeilingIn) {
          findings.push({
            ruleId: this.id,
            codeReference: this.codeReference,
            sourceUrl: this.sourceUrl,
            severity: "error",
            message: `Bathroom/laundry ceiling height in ${room.name} is ${room.finishedCeilingHeightIn}". Minimum required is 6'-8" (80") with 30x30" showerhead clearance.`,
            entityIds: [room.id],
          });
        }
      }
    }

    const slabToJoistIn =
      project.existingConditions.foundationWalls[0]?.slabToJoistHeightIn ??
      project.metadata.defaultCeilingHeightIn;

    for (const beam of project.existingConditions.structuralBeams) {
      const clearance = slabToJoistIn - beam.dropDepthIn;
      if (clearance < UTAH_IRC_2021_THRESHOLDS.projectionMinClearanceIn) {
        findings.push({
          ruleId: this.id,
          codeReference: this.codeReference,
          sourceUrl: this.sourceUrl,
          severity: "error",
          message: `Ceiling projection (structural beam ${beam.id}) leaves only ${clearance}" clearance. Minimum beam/duct clearance is 6'-4" (76").`,
          entityIds: [beam.id],
        });
      }
    }

    for (const soffit of project.existingConditions.hvacSoffits) {
      const clearance = slabToJoistIn - soffit.dropDepthIn;
      if (clearance < UTAH_IRC_2021_THRESHOLDS.projectionMinClearanceIn) {
        findings.push({
          ruleId: this.id,
          codeReference: this.codeReference,
          sourceUrl: this.sourceUrl,
          severity: "error",
          message: `Ceiling projection (HVAC soffit ${soffit.id}) leaves only ${clearance}" clearance. Minimum beam/duct clearance is 6'-4" (76").`,
          entityIds: [soffit.id],
        });
      }
    }

    return findings;
  },
};

export const utahFireblockingRule: RuleDefinition = {
  id: "utah-irc-r302-11-fireblocking",
  jurisdiction: "US-UT",
  title: "Concealed Space Fireblocking",
  codeReference: "2021 Utah IRC R302.11",
  evaluate({ project }) {
    const findings: RuleFinding[] = [];
    for (const wall of project.proposedLayers.framedWalls) {
      const lengthFt = eighthsToInches(distanceEighths(wall.startPoint, wall.endPoint)) / 12;
      if (lengthFt > UTAH_IRC_2021_THRESHOLDS.fireblockMaxRunFt) {
        findings.push({
          ruleId: this.id,
          codeReference: this.codeReference,
          severity: "warning",
          message: `Fireblocking required every 10 linear feet along continuous wall ${wall.id} (${lengthFt.toFixed(1)} ft) and at wall-to-joist framing connections.`,
          entityIds: [wall.id],
        });
      }
    }
    return findings;
  },
};

export const utahBathroomVentilationRule: RuleDefinition = {
  id: "utah-irc-bath-ventilation",
  jurisdiction: "US-UT",
  title: "Bathroom Mechanical Ventilation",
  codeReference: "2021 Utah IRC M1505.4 / R303.3",
  evaluate({ project }) {
    const findings: RuleFinding[] = [];
    for (const room of project.proposedLayers.rooms) {
      if (room.targetUse !== "bathroom") continue;
      const fanCfm = room.hasExhaustFanCfm ?? 0;
      if (!room.hasOperableWindow && fanCfm < UTAH_IRC_2021_THRESHOLDS.bathMinExhaustCfm) {
        findings.push({
          ruleId: this.id,
          codeReference: this.codeReference,
          severity: "error",
          message: `${room.name} lacks an operable exterior window. A mechanical exhaust fan rated for at least 50 CFM vented to the exterior is required.`,
          entityIds: [room.id],
        });
      }
    }
    return findings;
  },
};

export const UTAH_2021_RULES: readonly RuleDefinition[] = [
  utahCeilingHeightRule,
  utahFireblockingRule,
  utahBathroomVentilationRule,
];
