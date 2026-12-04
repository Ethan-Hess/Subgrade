import {
  distanceEighths,
  eighthsToInches,
  inchesToEighths,
  type BasementProject,
  type BathFixture,
  type Point2D,
} from "@subgrade/geometry";
import {
  boxesIntersect,
  getBeamBox,
  getFixtureFrontClearanceBox,
  getFixtureSideClearanceBoxes,
  getFramedWallThicknessIn,
  getSoffitBox,
  pointToSegmentDistanceEighths,
  polylineIntersectsBoxWithThickness,
  segmentIntersectsBoxWithThickness,
  transformFixtureLocalBox,
} from "../engine.js";
import type { ClearanceZone, RuleDefinition, RuleFinding } from "../types.js";

export const UTAH_IRC_2021_THRESHOLDS = {
  habitableMinCeilingIn: 84.0, // 7'-0"
  bathroomLaundryMinCeilingIn: 80.0, // 6'-8"
  projectionMinClearanceIn: 76.0, // 6'-4"
  showerMinHeadroomBoxIn: 30,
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
  bathMinOperableWindowSqFt: 3.0,
  toiletMinSideCenterlineIn: 15,
  fixtureMinFrontClearanceIn: 21,
  panelMinWidthIn: 30,
  panelMinDepthIn: 36,
} as const;

const IRC_R305_URL =
  "https://codes.iccsafe.org/s/UTRC2021P1/chapter-3-building-planning/UTRC2021P1-Ch03-SecR305.1";
const IRC_R310_URL =
  "https://codes.iccsafe.org/s/UTRC2021P1/chapter-3-building-planning/UTRC2021P1-Ch03-SecR310.1";
const IRC_R302_11_URL =
  "https://codes.iccsafe.org/s/UTRC2021P1/chapter-3-building-planning/UTRC2021P1-Ch03-SecR302.11";
const IRC_R314_URL =
  "https://codes.iccsafe.org/s/UTRC2021P1/chapter-3-building-planning/UTRC2021P1-Ch03-SecR314.1";
const NEC_110_26_URL =
  "https://codes.iccsafe.org/s/UTRC2021P1/chapter-34-general-requirements/UTRC2021P1-Ch34-SecE3405.2";
const IRC_M1505_4_URL =
  "https://codes.iccsafe.org/s/UTRC2021P1/chapter-15-exhaust-systems/UTRC2021P1-Ch15-SecM1505.4";
const IRC_P2705_1_URL =
  "https://codes.iccsafe.org/s/UTRC2021P1/chapter-27-plumbing-fixtures/UTRC2021P1-Ch27-SecP2705.1";

function getFixtureBox(fixture: BathFixture): ClearanceZone {
  const widthEighths = inchesToEighths(fixture.widthIn);
  const depthEighths = inchesToEighths(fixture.depthIn);
  const px = Math.round(fixture.position.x);
  const py = Math.round(fixture.position.y);

  switch (fixture.rotationDeg) {
    case 0:
      return { x: px, y: py, width: widthEighths, height: depthEighths };
    case 90:
      return { x: px - depthEighths, y: py, width: depthEighths, height: widthEighths };
    case 180:
      return { x: px - widthEighths, y: py - depthEighths, width: widthEighths, height: depthEighths };
    case 270:
      return { x: px, y: py - widthEighths, width: depthEighths, height: widthEighths };
  }
}

function getNearestSlabToJoistHeightIn(project: BasementProject, point: Point2D): number {
  const walls = project.existingConditions.foundationWalls;
  if (walls.length === 0) {
    return project.metadata.defaultCeilingHeightIn;
  }

  let bestHeight = walls[0]!.slabToJoistHeightIn;
  let bestDist = Infinity;

  for (const fw of walls) {
    if (fw.path.length === 1) {
      const d = distanceEighths(point, fw.path[0]!);
      if (d < bestDist) {
        bestDist = d;
        bestHeight = fw.slabToJoistHeightIn;
      }
      continue;
    }
    for (let i = 0; i < fw.path.length - 1; i += 1) {
      const d = pointToSegmentDistanceEighths(point, fw.path[i]!, fw.path[i + 1]!);
      if (d < bestDist) {
        bestDist = d;
        bestHeight = fw.slabToJoistHeightIn;
      }
    }
  }

  return bestHeight;
}

export const utahCeilingHeightRule: RuleDefinition = {
  id: "utah-irc-r305-1-ceiling-height",
  jurisdiction: "US-UT",
  title: "Minimum Ceiling Height",
  codeReference: "2021 Utah IRC R305.1",
  sourceUrl: IRC_R305_URL,
  evaluate(ast) {
    const { project } = ast;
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
            message: `Bathroom/laundry ceiling height in ${room.name} is ${room.finishedCeilingHeightIn}". Minimum required is 6'-8" (80") with 30"x30" showerhead clearance.`,
            entityIds: [room.id],
          });
        }
      }
    }

    for (const beam of project.existingConditions.structuralBeams) {
      const mid = {
        x: Math.round((beam.path[0].x + beam.path[1].x) / 2),
        y: Math.round((beam.path[0].y + beam.path[1].y) / 2),
      };
      const clearance = getNearestSlabToJoistHeightIn(project, mid) - beam.dropDepthIn;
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
      const mid = {
        x: Math.round((soffit.path[0].x + soffit.path[1].x) / 2),
        y: Math.round((soffit.path[0].y + soffit.path[1].y) / 2),
      };
      const clearance = getNearestSlabToJoistHeightIn(project, mid) - soffit.dropDepthIn;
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

    const showerBoxSize = inchesToEighths(UTAH_IRC_2021_THRESHOLDS.showerMinHeadroomBoxIn);
    for (const fixture of project.proposedLayers.bathFixtures) {
      if (fixture.type !== "shower" && fixture.type !== "tub_shower") {
        continue;
      }

      const widthEighths = inchesToEighths(fixture.widthIn);
      const depthEighths = inchesToEighths(fixture.depthIn);
      // For tub_shower, position 30"x30" headroom box at the showerhead end (lx = 0) rather than center.
      const lx =
        fixture.type === "tub_shower" ? 0 : Math.round((widthEighths - showerBoxSize) / 2);
      const ly = Math.round((depthEighths - showerBoxSize) / 2);
      const showerHeadroomBox = transformFixtureLocalBox(
        fixture.position,
        fixture.rotationDeg,
        lx,
        ly,
        showerBoxSize,
        showerBoxSize,
        `Shower 30"x30" headroom`,
      );
      const showerCenter = {
        x: Math.round(showerHeadroomBox.x + showerHeadroomBox.width / 2),
        y: Math.round(showerHeadroomBox.y + showerHeadroomBox.height / 2),
      };
      const showerSlabToJoistIn = getNearestSlabToJoistHeightIn(project, showerCenter);

      for (const beam of project.existingConditions.structuralBeams) {
        const beamBox = getBeamBox(beam);
        if (!boxesIntersect(showerHeadroomBox, beamBox)) continue;
        const clearance = showerSlabToJoistIn - beam.dropDepthIn;
        if (clearance < UTAH_IRC_2021_THRESHOLDS.bathroomLaundryMinCeilingIn) {
          findings.push({
            ruleId: this.id,
            codeReference: this.codeReference,
            sourceUrl: this.sourceUrl,
            severity: "error",
            message: `Structural beam ${beam.id} intrudes into 30"x30" headroom over ${fixture.type} ${fixture.id}, leaving ${clearance}" clearance (minimum 6'-8" / 80").`,
            entityIds: [fixture.id, beam.id],
            clearanceZone: showerHeadroomBox,
          });
        }
      }

      for (const soffit of project.existingConditions.hvacSoffits) {
        const soffitBox = getSoffitBox(soffit);
        if (!boxesIntersect(showerHeadroomBox, soffitBox)) continue;
        const clearance = showerSlabToJoistIn - soffit.dropDepthIn;
        if (clearance < UTAH_IRC_2021_THRESHOLDS.bathroomLaundryMinCeilingIn) {
          findings.push({
            ruleId: this.id,
            codeReference: this.codeReference,
            sourceUrl: this.sourceUrl,
            severity: "error",
            message: `HVAC soffit ${soffit.id} intrudes into 30"x30" headroom over ${fixture.type} ${fixture.id}, leaving ${clearance}" clearance (minimum 6'-8" / 80").`,
            entityIds: [fixture.id, soffit.id],
            clearanceZone: showerHeadroomBox,
          });
        }
      }
    }

    return findings;
  },
};

export const utahEgressWindowRule: RuleDefinition = {
  id: "utah-irc-r310-egress-window",
  jurisdiction: "US-UT",
  title: "Bedroom Emergency Escape and Rescue Opening",
  codeReference: "2021 Utah IRC R310",
  sourceUrl: IRC_R310_URL,
  evaluate(ast) {
    const findings: RuleFinding[] = [];

    for (const room of ast.project.proposedLayers.rooms) {
      if (room.targetUse !== "bedroom") continue;

      const egressOpenings = (ast.openingsByRoomId.get(room.id) ?? []).filter(
        (opening) => opening.isEgress === true || opening.kind === "egress_window",
      );
      const egressBucks = (ast.windowBucksByRoomId.get(room.id) ?? []).filter(
        (buck) => buck.isEgress === true,
      );

      if (egressOpenings.length === 0 && egressBucks.length === 0) {
        findings.push({
          ruleId: this.id,
          codeReference: this.codeReference,
          sourceUrl: this.sourceUrl,
          severity: "error",
          message: `Bedroom ${room.name} has no emergency escape and rescue opening (egress window required per IRC R310.1).`,
          entityIds: [room.id],
        });
        continue;
      }

      for (const opening of egressOpenings) {
        const areaSqIn = opening.widthIn * opening.heightIn;
        const issues: string[] = [];
        if (areaSqIn < UTAH_IRC_2021_THRESHOLDS.egressMinAreaSqIn) {
          issues.push(`net clear area ${areaSqIn.toFixed(1)} sq in < 820.8 sq in (5.7 sq ft)`);
        }
        if (opening.widthIn < UTAH_IRC_2021_THRESHOLDS.egressMinWidthIn) {
          issues.push(`width ${opening.widthIn}" < 20"`);
        }
        if (opening.heightIn < UTAH_IRC_2021_THRESHOLDS.egressMinHeightIn) {
          issues.push(`height ${opening.heightIn}" < 24"`);
        }
        if (
          opening.sillHeightIn !== undefined &&
          opening.sillHeightIn > UTAH_IRC_2021_THRESHOLDS.egressMaxSillIn
        ) {
          issues.push(`sill height ${opening.sillHeightIn}" > 44"`);
        }
        if (issues.length > 0) {
          findings.push({
            ruleId: this.id,
            codeReference: this.codeReference,
            sourceUrl: this.sourceUrl,
            severity: "error",
            message: `Egress window ${opening.id} in ${room.name} fails IRC R310 requirements: ${issues.join("; ")}.`,
            entityIds: [opening.id, room.id],
          });
        }
      }

      for (const buck of egressBucks) {
        const areaSqIn = buck.widthIn * buck.heightIn;
        const issues: string[] = [];
        if (areaSqIn < UTAH_IRC_2021_THRESHOLDS.egressMinAreaSqIn) {
          issues.push(`net clear area ${areaSqIn.toFixed(1)} sq in < 820.8 sq in (5.7 sq ft)`);
        }
        if (buck.widthIn < UTAH_IRC_2021_THRESHOLDS.egressMinWidthIn) {
          issues.push(`width ${buck.widthIn}" < 20"`);
        }
        if (buck.heightIn < UTAH_IRC_2021_THRESHOLDS.egressMinHeightIn) {
          issues.push(`height ${buck.heightIn}" < 24"`);
        }
        if (buck.sillHeightAboveSlabIn > UTAH_IRC_2021_THRESHOLDS.egressMaxSillIn) {
          issues.push(`sill height ${buck.sillHeightAboveSlabIn}" > 44"`);
        }
        const hasWindowWell = buck.windowWellDepthIn !== undefined && buck.windowWellDepthIn > 0;
        if (hasWindowWell) {
          if (buck.windowWellProjectionIn === undefined) {
            issues.push(`window well projection is missing (minimum 36")`);
          } else if (
            buck.windowWellProjectionIn < UTAH_IRC_2021_THRESHOLDS.windowWellMinProjectionIn
          ) {
            issues.push(`window well projection ${buck.windowWellProjectionIn}" < 36"`);
          }
        } else if (
          buck.windowWellProjectionIn !== undefined &&
          buck.windowWellProjectionIn < UTAH_IRC_2021_THRESHOLDS.windowWellMinProjectionIn
        ) {
          issues.push(`window well projection ${buck.windowWellProjectionIn}" < 36"`);
        }
        if (issues.length > 0) {
          findings.push({
            ruleId: this.id,
            codeReference: this.codeReference,
            sourceUrl: this.sourceUrl,
            severity: "error",
            message: `Egress window buck ${buck.id} in ${room.name} fails IRC R310 requirements: ${issues.join("; ")}.`,
            entityIds: [buck.id, room.id],
          });
        }

        if (
          buck.windowWellDepthIn !== undefined &&
          buck.windowWellDepthIn > UTAH_IRC_2021_THRESHOLDS.windowWellLadderThresholdDepthIn
        ) {
          findings.push({
            ruleId: this.id,
            codeReference: this.codeReference,
            sourceUrl: this.sourceUrl,
            severity: "warning",
            message: `Window well for ${buck.id} in ${room.name} is ${buck.windowWellDepthIn}" deep (> 44"); a permanent ladder or steps are required per IRC R310.4.2.`,
            entityIds: [buck.id, room.id],
          });
        }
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
  sourceUrl: IRC_R302_11_URL,
  evaluate(ast) {
    const findings: RuleFinding[] = [];
    for (const wall of ast.project.proposedLayers.framedWalls) {
      const lengthIn =
        ast.wallLengthsIn.get(wall.id) ??
        eighthsToInches(distanceEighths(wall.startPoint, wall.endPoint));
      const lengthFt = lengthIn / 12;

      if (lengthFt > UTAH_IRC_2021_THRESHOLDS.fireblockMaxRunFt) {
        findings.push({
          ruleId: this.id,
          codeReference: this.codeReference,
          sourceUrl: this.sourceUrl,
          severity: "warning",
          message: `Fireblocking required every 10 linear feet along continuous wall ${wall.id} (${lengthFt.toFixed(1)} ft) and at wall-to-joist framing connections.`,
          entityIds: [wall.id],
        });
      }

      if (wall.isFurringWall) {
        findings.push({
          ruleId: this.id,
          codeReference: this.codeReference,
          sourceUrl: this.sourceUrl,
          severity: "warning",
          message: `Furring wall ${wall.id} creates a concealed space against the foundation; fireblocking is required at all concealed space transitions and top/bottom plates per R302.11.`,
          entityIds: [wall.id],
        });
      }
    }
    return findings;
  },
};

export const utahSmokeCoAlarmRule: RuleDefinition = {
  id: "utah-irc-r314-r315-smoke-co-alarms",
  jurisdiction: "US-UT",
  title: "Smoke and Carbon Monoxide Alarms",
  codeReference: "2021 Utah IRC R314 / R315",
  sourceUrl: IRC_R314_URL,
  evaluate(ast) {
    const findings: RuleFinding[] = [];
    const rooms = ast.project.proposedLayers.rooms;
    const bedrooms = rooms.filter((room) => room.targetUse === "bedroom");

    for (const bedroom of bedrooms) {
      if (!bedroom.hasSmokeAlarm) {
        findings.push({
          ruleId: this.id,
          codeReference: this.codeReference,
          sourceUrl: this.sourceUrl,
          severity: "error",
          message: `Bedroom ${bedroom.name} lacks a required smoke alarm (IRC R314.3).`,
          entityIds: [bedroom.id],
        });
      }
    }

    if (bedrooms.length > 0) {
      const commonRooms = rooms.filter(
        (room) => room.targetUse === "hallway" || room.targetUse === "habitable",
      );
      const hasCommonSmoke = commonRooms.some((room) => Boolean(room.hasSmokeAlarm));
      const hasCommonCo = commonRooms.some((room) => Boolean(room.hasCoAlarm));

      if (!hasCommonSmoke || !hasCommonCo) {
        findings.push({
          ruleId: this.id,
          codeReference: this.codeReference,
          sourceUrl: this.sourceUrl,
          severity: "error",
          message:
            "Basement has bedrooms but lacks required interconnected smoke and CO alarms in hallway or habitable spaces (IRC R314.3 / R315.3).",
          entityIds: bedrooms.map((b) => b.id),
        });
      }
    } else if (rooms.length > 0) {
      const hasBasementSmoke = rooms.some((room) => Boolean(room.hasSmokeAlarm));
      if (!hasBasementSmoke) {
        findings.push({
          ruleId: this.id,
          codeReference: this.codeReference,
          sourceUrl: this.sourceUrl,
          severity: "error",
          message: "Basement level lacks a required smoke alarm (IRC R314.3(3)).",
          entityIds: rooms.map((r) => r.id),
        });
      }
    }

    return findings;
  },
};

export const utahElectricalRule: RuleDefinition = {
  id: "utah-nec-electrical-clearance-circuits",
  jurisdiction: "US-UT",
  title: "Electrical Panel Clearance, Receptacle Spacing & GFCI/AFCI",
  codeReference: "2021 Utah IRC / NEC 110.26, 210.52, 210.8, 210.12",
  sourceUrl: NEC_110_26_URL,
  evaluate(ast) {
    const { project } = ast;
    const findings: RuleFinding[] = [];
    const panel = project.existingConditions.utilities.mainElectricalPanel;

    if (panel && ast.panelClearanceBox) {
      const requiredClearanceZone: ClearanceZone = {
        ...ast.panelClearanceBox,
        label: 'Electrical Panel 30"x36" Working Space',
      };

      if (panel.requiredClearanceDepthIn < UTAH_IRC_2021_THRESHOLDS.panelMinDepthIn) {
        findings.push({
          ruleId: this.id,
          codeReference: this.codeReference,
          sourceUrl: this.sourceUrl,
          severity: "error",
          message: `Electrical panel ${panel.id} working clearance depth is ${panel.requiredClearanceDepthIn}". Minimum required is 36" depth x 30" width (NEC 110.26).`,
          entityIds: [panel.id],
          clearanceZone: requiredClearanceZone,
        });
      }

      for (const wall of project.proposedLayers.framedWalls) {
        if (
          segmentIntersectsBoxWithThickness(
            wall.startPoint,
            wall.endPoint,
            requiredClearanceZone,
            getFramedWallThicknessIn(wall),
          )
        ) {
          findings.push({
            ruleId: this.id,
            codeReference: this.codeReference,
            sourceUrl: this.sourceUrl,
            severity: "error",
            message: `Framed wall ${wall.id} obstructs 30"x36" working clearance in front of electrical panel ${panel.id} (NEC 110.26).`,
            entityIds: [panel.id, wall.id],
            clearanceZone: requiredClearanceZone,
          });
        }
      }

      for (const fw of project.existingConditions.foundationWalls) {
        if (polylineIntersectsBoxWithThickness(fw.path, requiredClearanceZone, fw.thicknessIn)) {
          findings.push({
            ruleId: this.id,
            codeReference: this.codeReference,
            sourceUrl: this.sourceUrl,
            severity: "error",
            message: `Foundation wall ${fw.id} obstructs 30"x36" working clearance in front of electrical panel ${panel.id} (NEC 110.26).`,
            entityIds: [panel.id, fw.id],
            clearanceZone: requiredClearanceZone,
          });
        }
      }

      for (const post of project.existingConditions.structuralPosts) {
        const radiusEighths = Math.round(inchesToEighths(post.diameterIn) / 2);
        const postBox: ClearanceZone = {
          x: Math.round(post.position.x) - radiusEighths,
          y: Math.round(post.position.y) - radiusEighths,
          width: radiusEighths * 2,
          height: radiusEighths * 2,
        };
        if (boxesIntersect(requiredClearanceZone, postBox)) {
          findings.push({
            ruleId: this.id,
            codeReference: this.codeReference,
            sourceUrl: this.sourceUrl,
            severity: "error",
            message: `Structural post ${post.id} obstructs 30"x36" working clearance in front of electrical panel ${panel.id} (NEC 110.26).`,
            entityIds: [panel.id, post.id],
            clearanceZone: requiredClearanceZone,
          });
        }
      }

      for (const fixture of project.proposedLayers.bathFixtures) {
        const fixtureBox = getFixtureBox(fixture);
        if (boxesIntersect(requiredClearanceZone, fixtureBox)) {
          findings.push({
            ruleId: this.id,
            codeReference: this.codeReference,
            sourceUrl: this.sourceUrl,
            severity: "error",
            message: `${fixture.type} ${fixture.id} obstructs 30"x36" working clearance in front of electrical panel ${panel.id} (NEC 110.26).`,
            entityIds: [panel.id, fixture.id],
            clearanceZone: requiredClearanceZone,
          });
        }
      }
    }

    const habitableWallIds = new Set<string>();
    for (const room of project.proposedLayers.rooms) {
      if (room.targetUse === "habitable" || room.targetUse === "bedroom") {
        for (const wallId of room.boundaryWallIds) {
          habitableWallIds.add(wallId);
        }
      }

      if (
        room.targetUse === "bathroom" ||
        room.targetUse === "laundry" ||
        room.targetUse === "utility"
      ) {
        findings.push({
          ruleId: this.id,
          codeReference: this.codeReference,
          sourceUrl: this.sourceUrl,
          severity: "info",
          message: `${room.name} (${room.targetUse}) requires GFCI protection on receptacles per NEC 210.8.`,
          entityIds: [room.id],
        });
      } else if (room.targetUse === "bedroom" || room.targetUse === "habitable") {
        findings.push({
          ruleId: this.id,
          codeReference: this.codeReference,
          sourceUrl: this.sourceUrl,
          severity: "info",
          message: `${room.name} (${room.targetUse}) requires AFCI protection on 120V 15A/20A branch circuits per NEC 210.12.`,
          entityIds: [room.id],
        });
      }
    }

    for (const wallId of habitableWallIds) {
      const wall = ast.wallsById.get(wallId);
      if (!wall) continue;
      const lengthFt = (ast.wallLengthsIn.get(wallId) ?? 0) / 12;
      if (lengthFt >= UTAH_IRC_2021_THRESHOLDS.receptacleMinWallSegmentFt) {
        findings.push({
          ruleId: this.id,
          codeReference: this.codeReference,
          sourceUrl: this.sourceUrl,
          severity: "info",
          message: `Habitable/bedroom wall ${wall.id} (${lengthFt.toFixed(1)} ft >= 2 ft) requires receptacles spaced <= ${UTAH_IRC_2021_THRESHOLDS.receptacleMaxSpacingFt} ft apart per NEC 210.52.`,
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
  sourceUrl: IRC_M1505_4_URL,
  evaluate(ast) {
    const findings: RuleFinding[] = [];
    for (const room of ast.project.proposedLayers.rooms) {
      if (room.targetUse !== "bathroom") continue;

      const roomBucks = ast.windowBucksByRoomId.get(room.id) ?? [];
      const roomWindowOpenings = (ast.openingsByRoomId.get(room.id) ?? []).filter(
        (opening) => opening.kind === "egress_window" || opening.isEgress === true,
      );

      const hasQualifyingWindow =
        Boolean(room.hasOperableWindow) &&
        (roomBucks.some(
          (b) => (b.widthIn * b.heightIn) / 144 >= UTAH_IRC_2021_THRESHOLDS.bathMinOperableWindowSqFt,
        ) ||
          roomWindowOpenings.some(
            (o) => (o.widthIn * o.heightIn) / 144 >= UTAH_IRC_2021_THRESHOLDS.bathMinOperableWindowSqFt,
          ));

      const fanCfm = room.hasExhaustFanCfm ?? 0;
      if (!hasQualifyingWindow && fanCfm < UTAH_IRC_2021_THRESHOLDS.bathMinExhaustCfm) {
        findings.push({
          ruleId: this.id,
          codeReference: this.codeReference,
          sourceUrl: this.sourceUrl,
          severity: "error",
          message: `${room.name} lacks an operable window >= 3.0 sq ft. A mechanical exhaust fan rated for at least 50 CFM vented to the exterior is required.`,
          entityIds: [room.id],
        });
      }
    }
    return findings;
  },
};

export const utahBathroomClearanceRule: RuleDefinition = {
  id: "utah-ipc-bathroom-clearances",
  jurisdiction: "US-UT",
  title: "Bathroom Fixture Clearances",
  codeReference: "2021 Utah IPC 405.3.1 / IRC P2705.1",
  sourceUrl: IRC_P2705_1_URL,
  evaluate(ast) {
    const { project } = ast;
    const findings: RuleFinding[] = [];
    const fixtures = project.proposedLayers.bathFixtures;

    const checkZoneObstructions = (
      fixture: BathFixture,
      zone: ClearanceZone,
      description: string,
    ): void => {
      for (const wall of project.proposedLayers.framedWalls) {
        if (
          segmentIntersectsBoxWithThickness(
            wall.startPoint,
            wall.endPoint,
            zone,
            getFramedWallThicknessIn(wall),
          )
        ) {
          findings.push({
            ruleId: this.id,
            codeReference: this.codeReference,
            sourceUrl: this.sourceUrl,
            severity: "error",
            message: `${fixture.type} ${fixture.id} ${description} is obstructed by framed wall ${wall.id}.`,
            entityIds: [fixture.id, wall.id],
            clearanceZone: zone,
          });
        }
      }

      for (const fw of project.existingConditions.foundationWalls) {
        if (polylineIntersectsBoxWithThickness(fw.path, zone, fw.thicknessIn)) {
          findings.push({
            ruleId: this.id,
            codeReference: this.codeReference,
            sourceUrl: this.sourceUrl,
            severity: "error",
            message: `${fixture.type} ${fixture.id} ${description} is obstructed by foundation wall ${fw.id}.`,
            entityIds: [fixture.id, fw.id],
            clearanceZone: zone,
          });
        }
      }

      for (const post of project.existingConditions.structuralPosts) {
        const radiusEighths = Math.round(inchesToEighths(post.diameterIn) / 2);
        const postBox: ClearanceZone = {
          x: Math.round(post.position.x) - radiusEighths,
          y: Math.round(post.position.y) - radiusEighths,
          width: radiusEighths * 2,
          height: radiusEighths * 2,
        };
        if (boxesIntersect(zone, postBox)) {
          findings.push({
            ruleId: this.id,
            codeReference: this.codeReference,
            sourceUrl: this.sourceUrl,
            severity: "error",
            message: `${fixture.type} ${fixture.id} ${description} is obstructed by structural post ${post.id}.`,
            entityIds: [fixture.id, post.id],
            clearanceZone: zone,
          });
        }
      }

      for (const other of fixtures) {
        if (other.id === fixture.id) continue;
        const otherBox = getFixtureBox(other);
        if (boxesIntersect(zone, otherBox)) {
          findings.push({
            ruleId: this.id,
            codeReference: this.codeReference,
            sourceUrl: this.sourceUrl,
            severity: "error",
            message: `${fixture.type} ${fixture.id} ${description} overlaps ${other.type} ${other.id}.`,
            entityIds: [fixture.id, other.id],
            clearanceZone: zone,
          });
        }
      }
    };

    for (const fixture of fixtures) {
      const frontBox = getFixtureFrontClearanceBox(
        fixture,
        UTAH_IRC_2021_THRESHOLDS.fixtureMinFrontClearanceIn,
      );
      checkZoneObstructions(fixture, frontBox, '21" front clearance');

      if (fixture.type === "toilet") {
        const [leftBox, rightBox] = getFixtureSideClearanceBoxes(
          fixture,
          UTAH_IRC_2021_THRESHOLDS.toiletMinSideCenterlineIn,
        );
        checkZoneObstructions(fixture, leftBox, '15" left centerline side clearance');
        checkZoneObstructions(fixture, rightBox, '15" right centerline side clearance');
      }
    }

    return findings;
  },
};

export const UTAH_2021_RULES: readonly RuleDefinition[] = [
  utahCeilingHeightRule,
  utahEgressWindowRule,
  utahFireblockingRule,
  utahSmokeCoAlarmRule,
  utahElectricalRule,
  utahBathroomVentilationRule,
  utahBathroomClearanceRule,
];
