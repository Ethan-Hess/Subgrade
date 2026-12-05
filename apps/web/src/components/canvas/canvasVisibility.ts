export interface CanvasVisibility {
  existingConditions: boolean;
  proposedFraming: boolean;
  roomFills: boolean;
  dimensions: boolean;
  complianceZones: boolean;
}

export const DEFAULT_CANVAS_VISIBILITY: CanvasVisibility = {
  existingConditions: true,
  proposedFraming: true,
  roomFills: true,
  dimensions: true,
  complianceZones: true,
};
