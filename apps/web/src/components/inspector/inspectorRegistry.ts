import { BathFixtureInspector } from "./BathFixtureInspector.js";
import {
  createBeamOrSoffitInspector,
  ElectricalPanelInspector,
  FoundationWallInspector,
  PlumbingStubInspector,
  PostInspector,
  WindowBuckInspector,
} from "./ExistingConditionsInspector.js";
import { FramedWallInspector } from "./FramedWallInspector.js";
import { OpeningInspector } from "./OpeningInspector.js";
import { RoomInspector } from "./RoomInspector.js";
import type { InspectorComponentMap } from "./types.js";

/**
 * Typed registry mapping every `SelectedEntityKind` to its isolated inspector module.
 */
export const INSPECTOR_REGISTRY: InspectorComponentMap = {
  framed_wall: FramedWallInspector,
  foundation_wall: FoundationWallInspector,
  room: RoomInspector,
  opening: OpeningInspector,
  bath_fixture: BathFixtureInspector,
  post: PostInspector,
  beam: createBeamOrSoffitInspector("beam"),
  soffit: createBeamOrSoffitInspector("soffit"),
  electrical_panel: ElectricalPanelInspector,
  plumbing_stub: PlumbingStubInspector,
  window_buck: WindowBuckInspector,
};
