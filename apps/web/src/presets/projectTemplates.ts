import {
  inchesToEighths,
  reconcileRooms,
  type BasementProject,
} from "@subgrade/geometry";
import { createBlankProject } from "../persistence/projectStorage.js";
import { SAMPLE_UTAH_PROJECT } from "../sampleProject.js";

export interface RectangularBasementOptions {
  name?: string;
  widthFt: number;
  lengthFt: number;
  ceilingHeightIn: number;
  includeInteriorPerimeterFraming?: boolean;
}

/**
 * Generates a closed rectangular foundation perimeter (plus optional interior framed room)
 * in exact `EighthInches` coordinates so users can start modeling in seconds.
 */
export function buildRectangularBasementProject({
  name = "Rectangular Basement",
  widthFt,
  lengthFt,
  ceilingHeightIn,
  includeInteriorPerimeterFraming = true,
}: RectangularBasementOptions): BasementProject {
  const safeWidthFt = Math.max(8, Math.min(120, widthFt));
  const safeLengthFt = Math.max(8, Math.min(120, lengthFt));
  const safeCeilingIn = Math.max(72, Math.min(144, Math.round(ceilingHeightIn)));

  const wEighths = inchesToEighths(safeWidthFt * 12);
  const hEighths = inchesToEighths(safeLengthFt * 12);
  const blank = createBlankProject();

  const framedWalls = includeInteriorPerimeterFraming
    ? [
        {
          id: "pw_north",
          startPoint: { x: 0, y: 0 },
          endPoint: { x: wEighths, y: 0 },
          studSize: "2x4" as const,
          studSpacingIn: 16 as const,
          isFurringWall: true,
          gapToFoundationIn: 1,
          phase: "Framed" as const,
        },
        {
          id: "pw_east",
          startPoint: { x: wEighths, y: 0 },
          endPoint: { x: wEighths, y: hEighths },
          studSize: "2x4" as const,
          studSpacingIn: 16 as const,
          isFurringWall: true,
          gapToFoundationIn: 1,
          phase: "Framed" as const,
        },
        {
          id: "pw_south",
          startPoint: { x: wEighths, y: hEighths },
          endPoint: { x: 0, y: hEighths },
          studSize: "2x4" as const,
          studSpacingIn: 16 as const,
          isFurringWall: true,
          gapToFoundationIn: 1,
          phase: "Framed" as const,
        },
        {
          id: "pw_west",
          startPoint: { x: 0, y: hEighths },
          endPoint: { x: 0, y: 0 },
          studSize: "2x4" as const,
          studSpacingIn: 16 as const,
          isFurringWall: true,
          gapToFoundationIn: 1,
          phase: "Framed" as const,
        },
      ]
    : [];

  const project: BasementProject = {
    ...blank,
    metadata: {
      ...blank.metadata,
      name: name.trim() || "Rectangular Basement",
      defaultCeilingHeightIn: safeCeilingIn,
    },
    existingConditions: {
      ...blank.existingConditions,
      foundationWalls: [
        {
          id: "fw_perim",
          path: [
            { x: 0, y: 0 },
            { x: wEighths, y: 0 },
            { x: wEighths, y: hEighths },
            { x: 0, y: hEighths },
            { x: 0, y: 0 },
          ],
          thicknessIn: 8,
          material: "cast_concrete",
          slabToJoistHeightIn: safeCeilingIn,
        },
      ],
    },
    proposedLayers: {
      ...blank.proposedLayers,
      framedWalls,
    },
  };

  return {
    ...project,
    proposedLayers: {
      ...project.proposedLayers,
      rooms: reconcileRooms(project),
    },
  };
}

export function buildSampleUtahProject(): BasementProject {
  return {
    ...SAMPLE_UTAH_PROJECT,
    proposedLayers: {
      ...SAMPLE_UTAH_PROJECT.proposedLayers,
      rooms: reconcileRooms(SAMPLE_UTAH_PROJECT),
    },
  };
}
