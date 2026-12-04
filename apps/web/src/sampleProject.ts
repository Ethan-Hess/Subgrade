import { inchesToEighths, type BasementProject } from "@subgrade/geometry";

export const SAMPLE_UTAH_PROJECT: BasementProject = {
  id: "proj_utah_basement_001",
  metadata: {
    name: "Single Family Basement Finish",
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
    structuralPosts: [
      {
        id: "p1",
        position: { x: inchesToEighths(240), y: inchesToEighths(180) },
        type: "steel_telepost",
        diameterIn: 4,
      },
    ],
    structuralBeams: [
      {
        id: "b1",
        path: [
          { x: 0, y: inchesToEighths(180) },
          { x: inchesToEighths(480), y: inchesToEighths(180) },
        ],
        dropDepthIn: 10,
        widthIn: 7.5,
      },
    ],
    hvacSoffits: [
      {
        id: "soff1",
        path: [
          { x: inchesToEighths(120), y: 0 },
          { x: inchesToEighths(120), y: inchesToEighths(360) },
        ],
        dropDepthIn: 12,
        widthIn: 24,
      },
    ],
    utilities: {
      mainElectricalPanel: {
        id: "ep1",
        position: { x: inchesToEighths(24), y: inchesToEighths(8) },
        widthIn: 14.5,
        requiredClearanceDepthIn: 36,
      },
      plumbingStubOuts: [
        {
          id: "ps_toilet",
          type: "toilet_rough",
          position: { x: inchesToEighths(400), y: inchesToEighths(300) },
        },
        {
          id: "ps_sink",
          type: "sink_drain",
          position: { x: inchesToEighths(440), y: inchesToEighths(300) },
        },
      ],
    },
    windowBucks: [
      {
        id: "wb1",
        wallId: "fw1",
        offsetAlongWallIn: 120,
        widthIn: 36,
        heightIn: 36,
        sillHeightAboveSlabIn: 42,
        isEgress: true,
        windowWellProjectionIn: 36,
        windowWellDepthIn: 40,
      },
    ],
  },
  proposedLayers: {
    framedWalls: [
      {
        id: "pw1",
        startPoint: { x: inchesToEighths(8), y: inchesToEighths(8.5) },
        endPoint: { x: inchesToEighths(472), y: inchesToEighths(8.5) },
        studSize: "2x4",
        studSpacingIn: 16,
        isFurringWall: true,
        gapToFoundationIn: 0.5,
        phase: "Framed",
      },
      {
        id: "pw2",
        startPoint: { x: inchesToEighths(340), y: inchesToEighths(180) },
        endPoint: { x: inchesToEighths(340), y: inchesToEighths(352) },
        studSize: "2x4",
        studSpacingIn: 16,
        isFurringWall: false,
        gapToFoundationIn: 0,
        phase: "Framed",
      },
      {
        id: "pw3",
        startPoint: { x: inchesToEighths(340), y: inchesToEighths(180) },
        endPoint: { x: inchesToEighths(472), y: inchesToEighths(180) },
        studSize: "2x4",
        studSpacingIn: 16,
        isFurringWall: false,
        gapToFoundationIn: 0,
        phase: "Framed",
      },
    ],
    openings: [],
    rooms: [
      {
        id: "room_living",
        name: "Main Living / Rec",
        boundaryWallIds: ["pw1"],
        targetUse: "habitable",
        finishedCeilingHeightIn: 94,
        moistureProtectionRequired: false,
        phase: "Framed",
      },
      {
        id: "room_bath",
        name: "Basement Bathroom",
        boundaryWallIds: ["pw2", "pw3"],
        targetUse: "bathroom",
        finishedCeilingHeightIn: 84,
        moistureProtectionRequired: true,
        phase: "Rough-In",
        hasExhaustFanCfm: 80,
      },
    ],
    bathFixtures: [],
  },
};
