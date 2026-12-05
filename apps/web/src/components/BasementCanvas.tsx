import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Circle, Group, Layer, Line, Rect, Stage, Text } from "react-konva";
import type Konva from "konva";
import {
  constrainSegmentAngle,
  eighthsToInches,
  formatArchitectural,
  inchesToEighths,
  isZeroLengthSegment,
  pointInPolygon,
  polygonCentroid,
  projectOpeningOnWall,
  projectPointOntoSegment,
  segmentLengthEighths,
  snapPointToGrid,
  snapPointWithAnchorsAndFaces,
  type BasementProject,
  type BathFixture,
  type ConstructionPhase,
  type EighthInches,
  type FoundationWall,
  type FramedWall,
  type Point2D,
  type RoomUse,
  type SnapKind,
  type WallOpening,
} from "@subgrade/geometry";
import type { RuleFinding } from "@subgrade/rule-engine";
import {
  computeFocusViewport,
  resolveOpeningCenterPx,
  type FocusRequest,
} from "./canvas/focusViewport.js";
export type { FocusRequest };
import {
  getBathFixturePreset,
  getOpeningPreset,
  type OpeningPreset,
} from "../presets/cadPresets.js";
import type {
  CadTool,
  EditorAction,
  SelectedEntityRef,
} from "../state/editorReducer.js";
import { parseArchitecturalLength } from "../utils/architecturalInput.js";
import { getCanvasTheme, type ThemeMode } from "../design-system/tokens.js";
import { FixtureShape } from "./canvas/FixtureShape.js";
import { OpeningShape } from "./canvas/OpeningShape.js";
import {
  isClosedPolyline,
  PX_PER_INCH,
  resolveWallOffset,
  toEighths,
  toPx,
} from "./canvas/canvasUnits.js";

export interface ZoomCommand {
  kind: "in" | "out" | "reset" | "fit";
  nonce: number;
}

interface BasementCanvasProps {
  project: BasementProject;
  theme?: ThemeMode;
  activeTool: CadTool;
  selectedEntity: SelectedEntityRef;
  activePhaseFilter: ConstructionPhase | "All";
  snapStepEighths: EighthInches;
  anchorSnapEnabled: boolean;
  openingPresetId: string;
  fixturePresetId: string;
  highlightedEntityIds?: readonly string[];
  findings?: readonly RuleFinding[];
  hoveredFinding?: RuleFinding | null;
  focusRequest?: FocusRequest | null;
  zoomCommand?: ZoomCommand | null;
  cancelDraftSignal?: number;
  dispatch: (action: EditorAction) => void;
  onCursorMove: (point: Point2D) => void;
  onZoomChange: (scale: number) => void;
  onDraftingChange?: (isDrafting: boolean) => void;
}

function getFixtureCenterEighths(
  position: Point2D,
  widthIn: number,
  depthIn: number,
  rotationDeg: BathFixture["rotationDeg"],
): Point2D {
  const hw = Math.round(inchesToEighths(widthIn) / 2);
  const hd = Math.round(inchesToEighths(depthIn) / 2);
  switch (rotationDeg) {
    case 0:
      return { x: position.x + hw, y: position.y + hd };
    case 90:
      return { x: position.x - hd, y: position.y + hw };
    case 180:
      return { x: position.x - hw, y: position.y - hd };
    case 270:
      return { x: position.x + hd, y: position.y - hw };
  }
}

function createEntityId(prefix: string): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `${prefix}_${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}

function isTwoPointTool(tool: CadTool): boolean {
  return (
    tool === "framed_wall" ||
    tool === "beam" ||
    tool === "soffit" ||
    tool === "measure"
  );
}

function isInputElement(target: EventTarget | null): boolean {
  if (!target || !(target instanceof HTMLElement)) {
    return false;
  }
  if (target.isContentEditable) {
    return true;
  }
  const tag = target.tagName.toUpperCase();
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT";
}

function resolveWindowBuckPosition(
  buckWallId: string,
  offsetAlongWallIn: number,
  foundationWalls: readonly FoundationWall[],
): { x: number; y: number; angleDeg: number } | null {
  const resolved = resolveWallOffset(
    buckWallId,
    inchesToEighths(offsetAlongWallIn),
    foundationWalls,
  );
  return resolved
    ? { x: resolved.xPx, y: resolved.yPx, angleDeg: resolved.angleDeg }
    : null;
}

function findOpeningHostTarget(
  cursor: Point2D,
  preset: OpeningPreset,
  framedWalls: readonly FramedWall[],
  foundationWalls: readonly FoundationWall[],
): { wallId: string; offsetAlongWallEighths: EighthInches } | null {
  let bestWallId: string | null = null;
  let bestOffsetEighths = 0;
  let bestDist = Infinity;

  for (const wall of framedWalls) {
    const proj = projectPointOntoSegment(cursor, wall.startPoint, wall.endPoint);
    if (proj.distanceEighths < bestDist) {
      bestDist = proj.distanceEighths;
      bestWallId = wall.id;
      bestOffsetEighths = projectOpeningOnWall(
        wall.startPoint,
        wall.endPoint,
        cursor,
        preset.widthIn,
      );
    }
  }

  if (preset.kind === "egress_window") {
    for (const fw of foundationWalls) {
      if (fw.path.length < 2) continue;
      let baseOffset = 0;
      const segCount = fw.path.length - 1;
      for (let i = 0; i < segCount; i += 1) {
        const a = fw.path[i]!;
        const b = fw.path[i + 1]!;
        const segLen = segmentLengthEighths(a, b);
        const proj = projectPointOntoSegment(cursor, a, b);
        if (proj.distanceEighths < bestDist) {
          bestDist = proj.distanceEighths;
          bestWallId = fw.id;
          bestOffsetEighths =
            baseOffset + projectOpeningOnWall(a, b, cursor, preset.widthIn);
        }
        baseOffset += segLen;
      }
    }
  }

  const maxDist = preset.kind === "egress_window" ? 36 : 24;
  if (!bestWallId || bestDist > maxDist) {
    return null;
  }

  return {
    wallId: bestWallId,
    offsetAlongWallEighths: bestOffsetEighths,
  };
}

export function BasementCanvas({
  project,
  theme = "light",
  activeTool,
  selectedEntity,
  activePhaseFilter,
  snapStepEighths,
  anchorSnapEnabled,
  openingPresetId,
  fixturePresetId,
  highlightedEntityIds = [],
  findings = [],
  hoveredFinding = null,
  focusRequest = null,
  zoomCommand = null,
  cancelDraftSignal = 0,
  dispatch,
  onCursorMove,
  onZoomChange,
  onDraftingChange,
}: BasementCanvasProps) {
  const canvasTheme = getCanvasTheme(theme);
  const containerRef = useRef<HTMLDivElement>(null);
  const numericInputRef = useRef<HTMLInputElement>(null);
  const lastRawWorldRef = useRef<Point2D | null>(null);

  const [size, setSize] = useState({ width: 900, height: 640 });
  const [stagePos, setStagePos] = useState({ x: 70, y: 70 });
  const [scale, setScale] = useState(1);
  const [isSpaceDown, setIsSpaceDown] = useState(false);
  const [isMiddlePanning, setIsMiddlePanning] = useState(false);

  // Active drafting states
  const [draftStart, setDraftStart] = useState<Point2D | null>(null);
  const [foundationDraft, setFoundationDraft] = useState<Point2D[]>([]);
  const [measuredSegment, setMeasuredSegment] = useState<{
    start: Point2D;
    end: Point2D;
  } | null>(null);
  const [cursorSnap, setCursorSnap] = useState<{
    point: Point2D;
    snapKind: SnapKind;
  }>({ point: { x: 0, y: 0 }, snapKind: "grid" });
  const [shiftHeld, setShiftHeld] = useState(false);

  // Floating numeric length HUD state
  const [numericOpen, setNumericOpen] = useState(false);
  const [numericValue, setNumericValue] = useState("");
  const [numericError, setNumericError] = useState<string | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const observer = new ResizeObserver((entries) => {
      const rect = entries[0]?.contentRect;
      if (rect) {
        setSize({
          width: Math.max(300, Math.floor(rect.width)),
          height: Math.max(300, Math.floor(rect.height)),
        });
      }
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const lastHandledFocusNonceRef = useRef<number | null>(null);

  useEffect(() => {
    if (!focusRequest || lastHandledFocusNonceRef.current === focusRequest.nonce) {
      return;
    }
    lastHandledFocusNonceRef.current = focusRequest.nonce;
    const viewport = computeFocusViewport(project, focusRequest, size);
    if (!viewport) return;
    setScale(viewport.scale);
    onZoomChange(viewport.scale);
    setStagePos({ x: viewport.x, y: viewport.y });
  }, [focusRequest, onZoomChange, project, size]);

  // Cancel active drafts when tool changes or Escape signal fires
  useEffect(() => {
    setDraftStart(null);
    setFoundationDraft([]);
    setNumericOpen(false);
    setNumericValue("");
    setNumericError(null);
    if (activeTool !== "measure") {
      setMeasuredSegment(null);
    }
  }, [activeTool, cancelDraftSignal]);

  // Track Shift & Space keys for angle locking and temporary pan
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Shift") {
        setShiftHeld(true);
      }
      if (e.code === "Space" && !isInputElement(e.target)) {
        e.preventDefault();
        setIsSpaceDown(true);
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === "Shift") {
        setShiftHeld(false);
      }
      if (e.code === "Space") {
        setIsSpaceDown(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
    };
  }, []);

  useEffect(() => {
    if (!isMiddlePanning) return;
    const handleWindowMouseUp = (e: MouseEvent) => {
      if (e.button === 1) {
        setIsMiddlePanning(false);
      }
    };
    const handleWindowBlur = () => {
      setIsMiddlePanning(false);
    };
    window.addEventListener("mouseup", handleWindowMouseUp);
    window.addEventListener("blur", handleWindowBlur);
    return () => {
      window.removeEventListener("mouseup", handleWindowMouseUp);
      window.removeEventListener("blur", handleWindowBlur);
    };
  }, [isMiddlePanning]);

  const currentAnchor: Point2D | null = useMemo(() => {
    if (isTwoPointTool(activeTool)) {
      return draftStart;
    }
    if (activeTool === "foundation" && foundationDraft.length > 0) {
      return foundationDraft[foundationDraft.length - 1]!;
    }
    return null;
  }, [activeTool, draftStart, foundationDraft]);

  const resolveSnap = useCallback(
    (rawWorldEighths: Point2D, applyShiftLock: boolean, anchor: Point2D | null) => {
      // Snap back to start vertex when closing a foundation loop
      if (activeTool === "foundation" && foundationDraft.length >= 3) {
        const first = foundationDraft[0]!;
        if (segmentLengthEighths(rawWorldEighths, first) <= 10) {
          return { point: first, snapKind: "endpoint" as const };
        }
      }

      const baseSnap = anchorSnapEnabled
        ? snapPointWithAnchorsAndFaces(rawWorldEighths, {
            framedWalls: project.proposedLayers.framedWalls,
            foundationWalls: project.existingConditions.foundationWalls,
            extraEndpoints: foundationDraft.map((pt) => ({ point: pt })),
            gridStep: snapStepEighths,
            thresholdEighths: 8,
          })
        : {
            point: snapPointToGrid(rawWorldEighths, snapStepEighths),
            snapKind: "grid" as const,
          };

      if (applyShiftLock && anchor) {
        return {
          point: constrainSegmentAngle(anchor, baseSnap.point, 45),
          snapKind: baseSnap.snapKind,
        };
      }

      return { point: baseSnap.point, snapKind: baseSnap.snapKind };
    },
    [
      activeTool,
      anchorSnapEnabled,
      foundationDraft,
      project.existingConditions.foundationWalls,
      project.proposedLayers.framedWalls,
      snapStepEighths,
    ],
  );

  // Recompute snap preview when Shift is toggled while cursor is stationary
  useEffect(() => {
    const raw = lastRawWorldRef.current;
    if (!raw) return;
    const snapped = resolveSnap(raw, shiftHeld, currentAnchor);
    setCursorSnap((prev) =>
      prev.point.x === snapped.point.x &&
      prev.point.y === snapped.point.y &&
      prev.snapKind === snapped.snapKind
        ? prev
        : snapped,
    );
    onCursorMove(snapped.point);
  }, [shiftHeld, currentAnchor, resolveSnap, onCursorMove]);

  const commitTwoPointSegment = useCallback(
    (start: Point2D, end: Point2D) => {
      if (isZeroLengthSegment(start, end)) {
        return;
      }

      if (activeTool === "framed_wall") {
        dispatch({
          type: "ADD_FRAMED_WALL",
          wall: {
            id: createEntityId("pw"),
            startPoint: start,
            endPoint: end,
            studSize: "2x4",
            studSpacingIn: 16,
            isFurringWall: false,
            gapToFoundationIn: 0,
            phase: activePhaseFilter === "All" ? "Framed" : activePhaseFilter,
          },
        });
      } else if (activeTool === "beam") {
        dispatch({
          type: "ADD_BEAM",
          beam: {
            id: createEntityId("b"),
            path: [start, end],
            dropDepthIn: 10,
            widthIn: 7.5,
          },
        });
      } else if (activeTool === "soffit") {
        dispatch({
          type: "ADD_SOFFIT",
          soffit: {
            id: createEntityId("soff"),
            path: [start, end],
            dropDepthIn: 12,
            widthIn: 24,
          },
        });
      } else if (activeTool === "measure") {
        setMeasuredSegment({ start, end });
      }
    },
    [activePhaseFilter, activeTool, dispatch],
  );

  const commitFoundationDraft = useCallback(
    (points: readonly Point2D[]) => {
      if (points.length < 2) {
        return;
      }
      dispatch({
        type: "ADD_FOUNDATION_WALL",
        wall: {
          id: createEntityId("fw"),
          path: points.map((p) => ({ ...p })),
          thicknessIn: 8,
          material: "cast_concrete",
          slabToJoistHeightIn: project.metadata.defaultCeilingHeightIn,
        },
      });
      setFoundationDraft([]);
    },
    [dispatch, project.metadata.defaultCeilingHeightIn],
  );

  // Open floating numeric length HUD when typing digits/'/" while an anchor is active
  useEffect(() => {
    if (!currentAnchor) {
      return;
    }

    const handleNumericTrigger = (e: KeyboardEvent) => {
      if (numericOpen || isInputElement(e.target)) {
        return;
      }
      if (e.ctrlKey || e.metaKey || e.altKey) {
        return;
      }
      if (/^[0-9'".\/]$/.test(e.key)) {
        e.preventDefault();
        setNumericOpen(true);
        setNumericValue(e.key);
        setNumericError(null);
      } else if (
        e.key === "Enter" &&
        activeTool === "foundation" &&
        foundationDraft.length >= 2
      ) {
        e.preventDefault();
        commitFoundationDraft(foundationDraft);
      }
    };

    window.addEventListener("keydown", handleNumericTrigger);
    return () => window.removeEventListener("keydown", handleNumericTrigger);
  }, [
    activeTool,
    commitFoundationDraft,
    currentAnchor,
    foundationDraft,
    numericOpen,
  ]);

  useEffect(() => {
    if (numericOpen) {
      numericInputRef.current?.focus();
    }
  }, [numericOpen]);

  const handleNumericSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentAnchor) return;

    const lengthEighths = parseArchitecturalLength(numericValue);
    if (lengthEighths === null) {
      setNumericError(`Invalid length (e.g. 12'6", 96")`);
      return;
    }

    const dx = cursorSnap.point.x - currentAnchor.x;
    const dy = cursorSnap.point.y - currentAnchor.y;
    const dist = Math.hypot(dx, dy);
    const ux = dist > 0 ? dx / dist : 1;
    const uy = dist > 0 ? dy / dist : 0;

    const exactEnd: Point2D = {
      x: Math.round(currentAnchor.x + ux * lengthEighths),
      y: Math.round(currentAnchor.y + uy * lengthEighths),
    };

    if (activeTool === "foundation") {
      setFoundationDraft((prev) => [...prev, exactEnd]);
    } else {
      commitTwoPointSegment(currentAnchor, exactEnd);
      setDraftStart(null);
    }

    setNumericOpen(false);
    setNumericValue("");
    setNumericError(null);
  };

  // Layer 1: Dynamic viewport-bounded grid lines (1' minor, 4' major)
  const gridLines = useMemo(() => {
    const minXIn = Math.floor(eighthsToInches(toEighths(-stagePos.x / scale)) / 12) * 12 - 24;
    const maxXIn =
      Math.ceil(eighthsToInches(toEighths((size.width - stagePos.x) / scale)) / 12) * 12 +
      24;
    const minYIn = Math.floor(eighthsToInches(toEighths(-stagePos.y / scale)) / 12) * 12 - 24;
    const maxYIn =
      Math.ceil(eighthsToInches(toEighths((size.height - stagePos.y) / scale)) / 12) * 12 +
      24;

    const lines: Array<{ key: string; points: number[]; major: boolean }> = [];
    for (let x = minXIn; x <= maxXIn; x += 12) {
      lines.push({
        key: `gx-${x}`,
        points: [x * PX_PER_INCH, minYIn * PX_PER_INCH, x * PX_PER_INCH, maxYIn * PX_PER_INCH],
        major: ((x % 48) + 48) % 48 === 0,
      });
    }
    for (let y = minYIn; y <= maxYIn; y += 12) {
      lines.push({
        key: `gy-${y}`,
        points: [minXIn * PX_PER_INCH, y * PX_PER_INCH, maxXIn * PX_PER_INCH, y * PX_PER_INCH],
        major: ((y % 48) + 48) % 48 === 0,
      });
    }
    return lines;
  }, [scale, size.height, size.width, stagePos.x, stagePos.y]);

  const highlightSet = useMemo(() => new Set(highlightedEntityIds), [highlightedEntityIds]);

  const getRawWorldPoint = (stage: Konva.Stage): Point2D | null => {
    const pointer = stage.getPointerPosition();
    if (!pointer) return null;
    const worldX = (pointer.x - stagePos.x) / scale;
    const worldY = (pointer.y - stagePos.y) / scale;
    return { x: toEighths(worldX), y: toEighths(worldY) };
  };

  const handleWheel = (e: Konva.KonvaEventObject<WheelEvent>) => {
    e.evt.preventDefault();
    const stage = e.target.getStage();
    if (!stage) return;

    const isZoomGesture = e.evt.ctrlKey || e.evt.metaKey || e.evt.shiftKey;
    if (!isZoomGesture) {
      // Industry-standard 2-finger trackpad scroll pans up/down/left/right
      setStagePos((prev) => ({
        x: prev.x - e.evt.deltaX,
        y: prev.y - e.evt.deltaY,
      }));
      return;
    }

    const pointer = stage.getPointerPosition();
    if (!pointer) return;

    // On macOS, Shift+Scroll often converts vertical deltaY into horizontal deltaX
    const rawDelta =
      Math.abs(e.evt.deltaY) >= Math.abs(e.evt.deltaX) ? e.evt.deltaY : e.evt.deltaX;
    const sensitivity = e.evt.ctrlKey ? 0.012 : 0.003;
    const oldScale = scale;
    const nextScale = oldScale * Math.exp(-rawDelta * sensitivity);
    const clampedScale = Math.min(6, Math.max(0.15, nextScale));

    const mousePointTo = {
      x: (pointer.x - stagePos.x) / oldScale,
      y: (pointer.y - stagePos.y) / oldScale,
    };

    setScale(clampedScale);
    onZoomChange(clampedScale);
    setStagePos({
      x: pointer.x - mousePointTo.x * clampedScale,
      y: pointer.y - mousePointTo.y * clampedScale,
    });
  };

  const handleMouseMove = (e: Konva.KonvaEventObject<MouseEvent>) => {
    const stage = e.target.getStage();
    if (!stage) return;
    const raw = getRawWorldPoint(stage);
    if (!raw) return;

    lastRawWorldRef.current = raw;
    const snapped = resolveSnap(raw, e.evt.shiftKey || shiftHeld, currentAnchor);
    setCursorSnap((prev) =>
      prev.point.x === snapped.point.x &&
      prev.point.y === snapped.point.y &&
      prev.snapKind === snapped.snapKind
        ? prev
        : snapped,
    );
    onCursorMove(snapped.point);
  };

  const handleStageMouseDown = (e: Konva.KonvaEventObject<MouseEvent>) => {
    if (e.evt.button === 1) {
      e.evt.preventDefault();
      setIsMiddlePanning(true);
      const stage = e.target.getStage();
      if (stage) {
        stage.draggable(true);
        stage.startDrag();
      }
      return;
    }

    if (e.evt.button !== 0) return;

    const stage = e.target.getStage();
    if (!stage) return;
    const raw = getRawWorldPoint(stage);
    if (!raw) return;

    if (activeTool === "pan" || isSpaceDown) {
      return;
    }

    if (activeTool === "select") {
      if (e.target === stage) {
        dispatch({ type: "SELECT_ENTITY", entity: null });
      }
      return;
    }

    const snapped = resolveSnap(raw, e.evt.shiftKey || shiftHeld, currentAnchor);
    const pt = snapped.point;

    if (isTwoPointTool(activeTool)) {
      if (!draftStart) {
        if (activeTool === "measure") {
          setMeasuredSegment(null);
        }
        setDraftStart(pt);
      } else if (!isZeroLengthSegment(draftStart, pt)) {
        commitTwoPointSegment(draftStart, pt);
        setDraftStart(null);
        setNumericOpen(false);
        setNumericValue("");
      }
      return;
    }

    if (activeTool === "foundation") {
      if (foundationDraft.length >= 3) {
        const first = foundationDraft[0]!;
        if (segmentLengthEighths(pt, first) <= 10) {
          commitFoundationDraft(foundationDraft);
          return;
        }
      }
      setFoundationDraft((prev) => {
        const last = prev[prev.length - 1];
        if (last && last.x === pt.x && last.y === pt.y) {
          return prev;
        }
        return [...prev, pt];
      });
      return;
    }

    if (activeTool === "post") {
      dispatch({
        type: "ADD_POST",
        post: {
          id: createEntityId("p"),
          position: pt,
          type: "steel_telepost",
          diameterIn: 4,
        },
      });
      return;
    }

    if (activeTool === "electrical_panel") {
      dispatch({
        type: "SET_ELECTRICAL_PANEL",
        panel: {
          id: project.existingConditions.utilities.mainElectricalPanel?.id ?? "ep1",
          position: pt,
          widthIn: 14.5,
          requiredClearanceDepthIn: 36,
        },
      });
      return;
    }

    if (activeTool === "plumbing_stub") {
      dispatch({
        type: "ADD_PLUMBING_STUB",
        stub: {
          id: createEntityId("ps"),
          type: "toilet_rough",
          position: pt,
        },
      });
      return;
    }

    if (activeTool === "window_buck") {
      let bestWallId: string | null = null;
      let bestOffsetIn = 0;
      let bestDist = Infinity;

      for (const fw of project.existingConditions.foundationWalls) {
        if (fw.path.length < 2) continue;
        let accumIn = 0;
        const segCount = fw.path.length - 1;
        for (let i = 0; i < segCount; i += 1) {
          const a = fw.path[i]!;
          const b = fw.path[i + 1]!;
          const segLen = segmentLengthEighths(a, b);
          const proj = projectPointOntoSegment(pt, a, b);
          if (proj.distanceEighths < bestDist) {
            bestDist = proj.distanceEighths;
            bestWallId = fw.id;
            bestOffsetIn = Math.round(accumIn + eighthsToInches(proj.t * segLen));
          }
          accumIn += eighthsToInches(segLen);
        }
      }

      if (bestWallId && bestDist <= 64) {
        dispatch({
          type: "ADD_WINDOW_BUCK",
          windowBuck: {
            id: createEntityId("wb"),
            wallId: bestWallId,
            offsetAlongWallIn: Math.max(0, bestOffsetIn - 18),
            widthIn: 36,
            heightIn: 36,
            sillHeightAboveSlabIn: 42,
            isEgress: true,
            windowWellProjectionIn: 36,
            windowWellDepthIn: 40,
          },
        });
      }
      return;
    }

    if (activeTool === "opening") {
      const preset = getOpeningPreset(openingPresetId);
      const target = findOpeningHostTarget(
        pt,
        preset,
        project.proposedLayers.framedWalls,
        project.existingConditions.foundationWalls,
      );
      if (target) {
        dispatch({
          type: "ADD_OPENING",
          opening: {
            id: createEntityId("op"),
            wallId: target.wallId,
            kind: preset.kind,
            offsetAlongWallEighths: target.offsetAlongWallEighths,
            widthIn: preset.widthIn,
            heightIn: preset.heightIn,
            ...(preset.sillHeightIn !== undefined
              ? { sillHeightIn: preset.sillHeightIn }
              : {}),
            ...(preset.hingeSide !== undefined ? { hingeSide: preset.hingeSide } : {}),
            ...(preset.swingDirection !== undefined
              ? { swingDirection: preset.swingDirection }
              : {}),
            ...(preset.isEgress !== undefined ? { isEgress: preset.isEgress } : {}),
          },
        });
      }
      return;
    }

    if (activeTool === "bath_fixture") {
      const preset = getBathFixturePreset(fixturePresetId);
      const centerPt = getFixtureCenterEighths(pt, preset.widthIn, preset.depthIn, 0);
      const hostRoom = project.proposedLayers.rooms.find(
        (r) => r.polygon && r.polygon.length >= 3 && pointInPolygon(centerPt, r.polygon),
      );
      dispatch({
        type: "ADD_BATH_FIXTURE",
        fixture: {
          id: createEntityId("bf"),
          roomId: hostRoom?.id ?? "",
          type: preset.type,
          position: pt,
          widthIn: preset.widthIn,
          depthIn: preset.depthIn,
          rotationDeg: 0,
        },
      });
    }
  };

  const handleStageMouseUp = () => {
    if (isMiddlePanning) {
      setIsMiddlePanning(false);
    }
  };

  const handleStageDblClick = () => {
    if (activeTool === "foundation" && foundationDraft.length >= 2) {
      commitFoundationDraft(foundationDraft);
    }
  };

  const handleSelectOpening = useCallback(
    (openingId: string) => {
      dispatch({
        type: "SELECT_ENTITY",
        entity: { kind: "opening", id: openingId },
      });
    },
    [dispatch],
  );

  const handleMoveOpeningOffset = useCallback(
    (openingId: string, nextOffsetEighths: EighthInches) => {
      dispatch({
        type: "UPDATE_OPENING",
        id: openingId,
        patch: { offsetAlongWallEighths: nextOffsetEighths },
      });
    },
    [dispatch],
  );

  const handleSelectFixture = useCallback(
    (fixtureId: string) => {
      dispatch({
        type: "SELECT_ENTITY",
        entity: { kind: "bath_fixture", id: fixtureId },
      });
    },
    [dispatch],
  );

  const handleMoveFixtureEnd = useCallback(
    (fixtureId: string, rawPoint: Point2D) => {
      const snapped = resolveSnap(rawPoint, false, null);
      const fixture = project.proposedLayers.bathFixtures.find((f) => f.id === fixtureId);
      const centerPt = fixture
        ? getFixtureCenterEighths(
            snapped.point,
            fixture.widthIn,
            fixture.depthIn,
            fixture.rotationDeg,
          )
        : snapped.point;
      const hostRoom = project.proposedLayers.rooms.find(
        (r) => r.polygon && r.polygon.length >= 3 && pointInPolygon(centerPt, r.polygon),
      );
      dispatch({
        type: "UPDATE_BATH_FIXTURE",
        id: fixtureId,
        patch: {
          position: snapped.point,
          roomId: hostRoom?.id ?? "",
        },
      });
    },
    [dispatch, project.proposedLayers.bathFixtures, project.proposedLayers.rooms, resolveSnap],
  );

  const isSelectMode = activeTool === "select";
  const stageDraggable = activeTool === "pan" || isSpaceDown || isMiddlePanning;

  const selectedFramedWall =
    selectedEntity?.kind === "framed_wall"
      ? project.proposedLayers.framedWalls.find((w) => w.id === selectedEntity.id)
      : undefined;

  const selectedFoundationWall =
    selectedEntity?.kind === "foundation_wall"
      ? project.existingConditions.foundationWalls.find((w) => w.id === selectedEntity.id)
      : undefined;

  const panel = project.existingConditions.utilities.mainElectricalPanel;

  const activeGhostSegment = useMemo(() => {
    if (draftStart && isTwoPointTool(activeTool)) {
      return { start: draftStart, end: cursorSnap.point };
    }
    if (activeTool === "foundation" && foundationDraft.length > 0) {
      return {
        start: foundationDraft[foundationDraft.length - 1]!,
        end: cursorSnap.point,
      };
    }
    return measuredSegment;
  }, [activeTool, cursorSnap.point, draftStart, foundationDraft, measuredSegment]);

  // Screen position for floating numeric HUD
  const numericHudStyle = useMemo(() => {
    const anchor = currentAnchor;
    if (!anchor) return undefined;
    const midX = (toPx(anchor.x) + toPx(cursorSnap.point.x)) / 2;
    const midY = (toPx(anchor.y) + toPx(cursorSnap.point.y)) / 2;
    const left = Math.min(Math.max(16, midX * scale + stagePos.x + 12), size.width - 230);
    const top = Math.min(Math.max(16, midY * scale + stagePos.y - 42), size.height - 70);
    return { left, top };
  }, [currentAnchor, cursorSnap.point, scale, size.height, size.width, stagePos.x, stagePos.y]);

  useEffect(() => {
    onDraftingChange?.(Boolean(draftStart) || foundationDraft.length > 0);
  }, [draftStart, foundationDraft.length, onDraftingChange]);

  useEffect(() => {
    if (!zoomCommand) return;
    const center = { x: size.width / 2, y: size.height / 2 };

    if (zoomCommand.kind === "fit") {
      const pts: Point2D[] = [];
      for (const fw of project.existingConditions.foundationWalls) {
        pts.push(...fw.path);
      }
      for (const wall of project.proposedLayers.framedWalls) {
        pts.push(wall.startPoint, wall.endPoint);
      }
      if (pts.length === 0) {
        setScale(1);
        onZoomChange(1);
        setStagePos({ x: 70, y: 70 });
        return;
      }
      let minX = Infinity;
      let minY = Infinity;
      let maxX = -Infinity;
      let maxY = -Infinity;
      for (const pt of pts) {
        const px = toPx(pt.x);
        const py = toPx(pt.y);
        if (px < minX) minX = px;
        if (py < minY) minY = py;
        if (px > maxX) maxX = px;
        if (py > maxY) maxY = py;
      }
      const boxW = Math.max(80, maxX - minX);
      const boxH = Math.max(80, maxY - minY);
      const padding = 80;
      const fitScale = Math.min(
        2.5,
        Math.max(0.2, Math.min((size.width - padding) / boxW, (size.height - padding) / boxH)),
      );
      const midX = (minX + maxX) / 2;
      const midY = (minY + maxY) / 2;
      setScale(fitScale);
      onZoomChange(fitScale);
      setStagePos({
        x: size.width / 2 - midX * fitScale,
        y: size.height / 2 - midY * fitScale,
      });
      return;
    }

    const nextScale =
      zoomCommand.kind === "reset"
        ? 1
        : zoomCommand.kind === "in"
          ? Math.min(6, scale * 1.25)
          : Math.max(0.15, scale / 1.25);

    const worldCenter = {
      x: (center.x - stagePos.x) / scale,
      y: (center.y - stagePos.y) / scale,
    };
    setScale(nextScale);
    onZoomChange(nextScale);
    setStagePos({
      x: center.x - worldCenter.x * nextScale,
      y: center.y - worldCenter.y * nextScale,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [zoomCommand?.nonce]);

  return (
    <div
      ref={containerRef}
      className={`canvas-container canvas-wrapper tool-${activeTool} ${stageDraggable ? "is-panning" : ""}`}
      data-cursor={
        isMiddlePanning
          ? "grabbing"
          : stageDraggable
            ? "grab"
            : activeTool === "select"
              ? "default"
              : "crosshair"
      }
    >
      <Stage
        width={size.width}
        height={size.height}
        x={stagePos.x}
        y={stagePos.y}
        scaleX={scale}
        scaleY={scale}
        draggable={stageDraggable}
        dragButtons={[0, 1]}
        onDragMove={(e) => {
          if (e.target === e.currentTarget) {
            setStagePos({ x: e.target.x(), y: e.target.y() });
          }
        }}
        onDragEnd={(e) => {
          if (e.target === e.currentTarget) {
            setStagePos({ x: e.target.x(), y: e.target.y() });
          }
        }}
        onWheel={handleWheel}
        onMouseMove={handleMouseMove}
        onMouseDown={handleStageMouseDown}
        onMouseUp={handleStageMouseUp}
        onDblClick={handleStageDblClick}
      >
        {/* Layer 1: Dynamic Drafting Grid (non-interactive for 60 fps) */}
        <Layer listening={false}>
          {gridLines.map((line) => (
            <Line
              key={line.key}
              points={line.points}
              stroke={line.major ? canvasTheme.gridMajor : canvasTheme.gridMinor}
              strokeWidth={line.major ? 1 : 0.5}
              perfectDrawEnabled={false}
            />
          ))}
        </Layer>

        {/* Layer 2: Existing Conditions */}
        <Layer>
          {project.existingConditions.foundationWalls.map((fw) => {
            const isSelected =
              selectedEntity?.kind === "foundation_wall" && selectedEntity.id === fw.id;
            const isClosed = isClosedPolyline(fw.path);
            return (
              <Line
                key={fw.id}
                points={fw.path.flatMap((pt) => [toPx(pt.x), toPx(pt.y)])}
                closed={isClosed}
                stroke={isSelected ? canvasTheme.selection : canvasTheme.foundationStroke}
                strokeWidth={fw.thicknessIn * PX_PER_INCH}
                fill={isClosed ? canvasTheme.foundationFill : undefined}
                onClick={(e) => {
                  if (!isSelectMode) return;
                  e.cancelBubble = true;
                  dispatch({
                    type: "SELECT_ENTITY",
                    entity: { kind: "foundation_wall", id: fw.id },
                  });
                }}
              />
            );
          })}

          {project.existingConditions.hvacSoffits.map((soffit) => {
            const isSelected =
              selectedEntity?.kind === "soffit" && selectedEntity.id === soffit.id;
            return (
              <Line
                key={soffit.id}
                points={soffit.path.flatMap((pt) => [toPx(pt.x), toPx(pt.y)])}
                stroke={isSelected ? canvasTheme.selectionSoft : canvasTheme.soffitStroke}
                strokeWidth={soffit.widthIn * PX_PER_INCH}
                dash={[8, 6]}
                onClick={(e) => {
                  if (!isSelectMode) return;
                  e.cancelBubble = true;
                  dispatch({
                    type: "SELECT_ENTITY",
                    entity: { kind: "soffit", id: soffit.id },
                  });
                }}
              />
            );
          })}

          {project.existingConditions.structuralBeams.map((beam) => {
            const isSelected =
              selectedEntity?.kind === "beam" && selectedEntity.id === beam.id;
            return (
              <Line
                key={beam.id}
                points={beam.path.flatMap((pt) => [toPx(pt.x), toPx(pt.y)])}
                stroke={isSelected ? canvasTheme.selection : canvasTheme.beamStroke}
                strokeWidth={beam.widthIn * PX_PER_INCH}
                opacity={0.55}
                onClick={(e) => {
                  if (!isSelectMode) return;
                  e.cancelBubble = true;
                  dispatch({
                    type: "SELECT_ENTITY",
                    entity: { kind: "beam", id: beam.id },
                  });
                }}
              />
            );
          })}

          {project.existingConditions.structuralPosts.map((post) => {
            const isSelected =
              selectedEntity?.kind === "post" && selectedEntity.id === post.id;
            return (
              <Circle
                key={post.id}
                x={toPx(post.position.x)}
                y={toPx(post.position.y)}
                radius={Math.max(4, (post.diameterIn / 2) * PX_PER_INCH * 2)}
                fill={canvasTheme.postFill}
                stroke={isSelected ? canvasTheme.selection : canvasTheme.postStroke}
                strokeWidth={isSelected ? 2.5 : 1.5}
                draggable={isSelectMode}
                onClick={(e) => {
                  if (!isSelectMode) return;
                  e.cancelBubble = true;
                  dispatch({
                    type: "SELECT_ENTITY",
                    entity: { kind: "post", id: post.id },
                  });
                }}
                onDragEnd={(e) => {
                  const snapped = resolveSnap(
                    { x: toEighths(e.target.x()), y: toEighths(e.target.y()) },
                    false,
                    null,
                  );
                  e.target.position({
                    x: toPx(snapped.point.x),
                    y: toPx(snapped.point.y),
                  });
                  dispatch({
                    type: "UPDATE_EXISTING_ENTITY",
                    kind: "post",
                    id: post.id,
                    patch: { position: snapped.point },
                  });
                }}
              />
            );
          })}

          {project.existingConditions.utilities.plumbingStubOuts.map((stub) => {
            const isSelected =
              selectedEntity?.kind === "plumbing_stub" && selectedEntity.id === stub.id;
            return (
              <Circle
                key={stub.id}
                x={toPx(stub.position.x)}
                y={toPx(stub.position.y)}
                radius={6}
                fill={canvasTheme.stubFill}
                stroke={isSelected ? canvasTheme.selection : canvasTheme.stubStroke}
                strokeWidth={isSelected ? 2.5 : 1.5}
                draggable={isSelectMode}
                onClick={(e) => {
                  if (!isSelectMode) return;
                  e.cancelBubble = true;
                  dispatch({
                    type: "SELECT_ENTITY",
                    entity: { kind: "plumbing_stub", id: stub.id },
                  });
                }}
                onDragEnd={(e) => {
                  const snapped = resolveSnap(
                    { x: toEighths(e.target.x()), y: toEighths(e.target.y()) },
                    false,
                    null,
                  );
                  e.target.position({
                    x: toPx(snapped.point.x),
                    y: toPx(snapped.point.y),
                  });
                  dispatch({
                    type: "UPDATE_EXISTING_ENTITY",
                    kind: "plumbing_stub",
                    id: stub.id,
                    patch: { position: snapped.point },
                  });
                }}
              />
            );
          })}

          {panel && (
            <Rect
              x={toPx(panel.position.x)}
              y={toPx(panel.position.y)}
              width={panel.widthIn * PX_PER_INCH}
              height={10}
              fill={canvasTheme.panelFill}
              stroke={
                selectedEntity?.kind === "electrical_panel" &&
                selectedEntity.id === panel.id
                  ? canvasTheme.selection
                  : canvasTheme.panelStroke
              }
              strokeWidth={
                selectedEntity?.kind === "electrical_panel" &&
                selectedEntity.id === panel.id
                  ? 2.5
                  : 1
              }
              draggable={isSelectMode}
              onClick={(e) => {
                if (!isSelectMode) return;
                e.cancelBubble = true;
                dispatch({
                  type: "SELECT_ENTITY",
                  entity: { kind: "electrical_panel", id: panel.id },
                });
              }}
              onDragEnd={(e) => {
                const snapped = resolveSnap(
                  { x: toEighths(e.target.x()), y: toEighths(e.target.y()) },
                  false,
                  null,
                );
                e.target.position({
                  x: toPx(snapped.point.x),
                  y: toPx(snapped.point.y),
                });
                dispatch({
                  type: "UPDATE_EXISTING_ENTITY",
                  kind: "electrical_panel",
                  id: panel.id,
                  patch: { position: snapped.point },
                });
              }}
            />
          )}

          {project.existingConditions.windowBucks.map((buck) => {
            const pos = resolveWindowBuckPosition(
              buck.wallId,
              buck.offsetAlongWallIn,
              project.existingConditions.foundationWalls,
            );
            if (!pos) return null;
            const isSelected =
              selectedEntity?.kind === "window_buck" && selectedEntity.id === buck.id;
            const widthPx = buck.widthIn * PX_PER_INCH;
            return (
              <Group
                key={buck.id}
                x={pos.x}
                y={pos.y}
                rotation={pos.angleDeg}
                onClick={(e) => {
                  if (!isSelectMode) return;
                  e.cancelBubble = true;
                  dispatch({
                    type: "SELECT_ENTITY",
                    entity: { kind: "window_buck", id: buck.id },
                  });
                }}
              >
                <Rect
                  x={0}
                  y={-5}
                  width={widthPx}
                  height={10}
                  fill={canvasTheme.buckFill}
                  stroke={isSelected ? canvasTheme.selection : canvasTheme.buckStroke}
                  strokeWidth={isSelected ? 2 : 1}
                />
                {buck.isEgress && buck.windowWellProjectionIn && (
                  <Rect
                    x={0}
                    y={-5 - buck.windowWellProjectionIn * PX_PER_INCH}
                    width={widthPx}
                    height={buck.windowWellProjectionIn * PX_PER_INCH}
                    stroke={canvasTheme.openingSwingStroke}
                    strokeWidth={1}
                    dash={[4, 4]}
                    fill={canvasTheme.openingSwingFill}
                  />
                )}
              </Group>
            );
          })}

          {/* Draggable vertex handles for selected FoundationWall */}
          {isSelectMode &&
            selectedFoundationWall &&
            selectedFoundationWall.path.map((pt, idx) => (
              <Circle
                key={`${selectedFoundationWall.id}-v-${idx}`}
                x={toPx(pt.x)}
                y={toPx(pt.y)}
                radius={6}
                fill={canvasTheme.handleFill}
                stroke={canvasTheme.handleStroke}
                strokeWidth={2}
                draggable
                onDragEnd={(e) => {
                  const snapped = resolveSnap(
                    { x: toEighths(e.target.x()), y: toEighths(e.target.y()) },
                    false,
                    null,
                  );
                  e.target.position({
                    x: toPx(snapped.point.x),
                    y: toPx(snapped.point.y),
                  });
                  const nextPath = selectedFoundationWall.path.map((vertex, vIdx) =>
                    vIdx === idx ? snapped.point : vertex,
                  );
                  dispatch({
                    type: "UPDATE_FOUNDATION_WALL",
                    id: selectedFoundationWall.id,
                    patch: { path: nextPath },
                  });
                }}
              />
            ))}
        </Layer>

        {/* Layer 3: Proposed Layers (Rooms, FramedWalls, Openings, BathFixtures) */}
        <Layer>
          {project.proposedLayers.rooms.map((room) => {
            if (!room.polygon || room.polygon.length < 3) {
              return null;
            }
            const isSelected =
              selectedEntity?.kind === "room" && selectedEntity.id === room.id;
            const dimmed =
              activePhaseFilter !== "All" && room.phase !== activePhaseFilter;
            const centroid = polygonCentroid(room.polygon);
            const clgFormatted = formatArchitectural(
              inchesToEighths(room.finishedCeilingHeightIn),
            );
            const areaLabel =
              room.areaSqFt !== undefined ? `${Math.round(room.areaSqFt)} sq ft` : "";

            return (
              <Group
                key={room.id}
                opacity={dimmed ? 0.35 : 1}
                onClick={(e) => {
                  if (!isSelectMode) return;
                  e.cancelBubble = true;
                  dispatch({
                    type: "SELECT_ENTITY",
                    entity: { kind: "room", id: room.id },
                  });
                }}
              >
                <Line
                  points={room.polygon.flatMap((pt) => [toPx(pt.x), toPx(pt.y)])}
                  closed
                  fill={canvasTheme.roomFills[room.targetUse]}
                  stroke={isSelected ? canvasTheme.selection : undefined}
                  strokeWidth={isSelected ? 2 : 0}
                />
                <Text
                  x={toPx(centroid.x) - 85}
                  y={toPx(centroid.y) - 18}
                  width={170}
                  align="center"
                  text={`${room.name}\n${areaLabel}${areaLabel ? " · " : ""}CLG ${clgFormatted}`}
                  fontSize={12}
                  lineHeight={1.3}
                  fill={canvasTheme.roomLabelText}
                  listening={false}
                />
              </Group>
            );
          })}

          {project.proposedLayers.framedWalls.map((wall) => {
            const isSelected =
              selectedEntity?.kind === "framed_wall" && selectedEntity.id === wall.id;
            const dimmed =
              activePhaseFilter !== "All" && wall.phase !== activePhaseFilter;
            const thicknessIn = wall.studSize === "2x6" ? 5.5 : 3.5;

            return (
              <Line
                key={wall.id}
                points={[
                  toPx(wall.startPoint.x),
                  toPx(wall.startPoint.y),
                  toPx(wall.endPoint.x),
                  toPx(wall.endPoint.y),
                ]}
                stroke={isSelected ? canvasTheme.selection : canvasTheme.proposedWallStroke}
                strokeWidth={thicknessIn * PX_PER_INCH}
                lineCap="square"
                opacity={dimmed ? 0.35 : 1}
                onClick={(e) => {
                  if (!isSelectMode) return;
                  e.cancelBubble = true;
                  dispatch({
                    type: "SELECT_ENTITY",
                    entity: { kind: "framed_wall", id: wall.id },
                  });
                }}
              />
            );
          })}

          {/* Draggable endpoint handles for selected FramedWall */}
          {isSelectMode && selectedFramedWall && (
            <>
              {(["start", "end"] as const).map((endpoint) => {
                const pt =
                  endpoint === "start"
                    ? selectedFramedWall.startPoint
                    : selectedFramedWall.endPoint;
                return (
                  <Circle
                    key={`${selectedFramedWall.id}-${endpoint}`}
                    x={toPx(pt.x)}
                    y={toPx(pt.y)}
                    radius={6}
                    fill={canvasTheme.handleFill}
                    stroke={canvasTheme.handleStroke}
                    strokeWidth={2}
                    draggable
                    onDragEnd={(e) => {
                      const snapped = resolveSnap(
                        { x: toEighths(e.target.x()), y: toEighths(e.target.y()) },
                        false,
                        null,
                      );
                      e.target.position({
                        x: toPx(snapped.point.x),
                        y: toPx(snapped.point.y),
                      });
                      dispatch({
                        type: "MOVE_FRAMED_WALL_ENDPOINT",
                        id: selectedFramedWall.id,
                        endpoint,
                        point: snapped.point,
                      });
                    }}
                  />
                );
              })}
            </>
          )}

          {/* Parametric WallOpening CAD symbols */}
          {project.proposedLayers.openings.map((opening) => (
            <OpeningShape
              key={opening.id}
              opening={opening}
              framedWalls={project.proposedLayers.framedWalls}
              foundationWalls={project.existingConditions.foundationWalls}
              canvasTheme={canvasTheme}
              isSelected={
                selectedEntity?.kind === "opening" && selectedEntity.id === opening.id
              }
              isInteractive={isSelectMode}
              onSelect={handleSelectOpening}
              onMoveOffset={handleMoveOpeningOffset}
            />
          ))}

          {/* Parametric BathFixture CAD symbols */}
          {project.proposedLayers.bathFixtures.map((fixture) => (
            <FixtureShape
              key={fixture.id}
              fixture={fixture}
              canvasTheme={canvasTheme}
              isSelected={
                selectedEntity?.kind === "bath_fixture" &&
                selectedEntity.id === fixture.id
              }
              isInteractive={isSelectMode}
              onSelect={handleSelectFixture}
              onMoveEnd={handleMoveFixtureEnd}
            />
          ))}
        </Layer>

        {/* Layer 4: Compliance & Clearance Overlays */}
        <Layer listening={false}>
          {panel && (
            <Group>
              <Rect
                x={toPx(panel.position.x) - ((Math.max(30, panel.widthIn) - panel.widthIn) / 2) * PX_PER_INCH}
                y={toPx(panel.position.y) + 10}
                width={Math.max(30, panel.widthIn) * PX_PER_INCH}
                height={panel.requiredClearanceDepthIn * PX_PER_INCH}
                fill={canvasTheme.measureFill}
                stroke={canvasTheme.measureStroke}
                strokeWidth={1.5}
                dash={[6, 4]}
              />
              <Text
                x={toPx(panel.position.x) - 10}
                y={toPx(panel.position.y) + 16}
                text={`NEC 30"x36"`}
                fontSize={10}
                fill={canvasTheme.measureText}
              />
            </Group>
          )}

          {/* Compliance violation rings for flagged rooms, walls, beams, soffits */}
          {project.proposedLayers.rooms.map((room) => {
            if (!highlightSet.has(room.id) || !room.polygon || room.polygon.length < 3) {
              return null;
            }
            return (
              <Line
                key={`err-room-${room.id}`}
                points={room.polygon.flatMap((pt) => [toPx(pt.x), toPx(pt.y)])}
                closed
                stroke={canvasTheme.violationStroke}
                strokeWidth={2.5}
                dash={[6, 4]}
              />
            );
          })}

          {project.proposedLayers.framedWalls.map((wall) => {
            if (!highlightSet.has(wall.id)) {
              return null;
            }
            return (
              <Line
                key={`err-wall-${wall.id}`}
                points={[
                  toPx(wall.startPoint.x),
                  toPx(wall.startPoint.y),
                  toPx(wall.endPoint.x),
                  toPx(wall.endPoint.y),
                ]}
                stroke={canvasTheme.violationStroke}
                strokeWidth={8}
                opacity={0.45}
              />
            );
          })}

          {project.existingConditions.structuralBeams.map((beam) =>
            highlightSet.has(beam.id) ? (
              <Line
                key={`err-beam-${beam.id}`}
                points={beam.path.flatMap((pt) => [toPx(pt.x), toPx(pt.y)])}
                stroke={canvasTheme.violationStroke}
                strokeWidth={beam.widthIn * PX_PER_INCH + 4}
                opacity={0.4}
              />
            ) : null,
          )}

          {project.existingConditions.hvacSoffits.map((soffit) =>
            highlightSet.has(soffit.id) ? (
              <Line
                key={`err-soff-${soffit.id}`}
                points={soffit.path.flatMap((pt) => [toPx(pt.x), toPx(pt.y)])}
                stroke={canvasTheme.violationStroke}
                strokeWidth={soffit.widthIn * PX_PER_INCH + 4}
                opacity={0.35}
              />
            ) : null,
          )}

          {project.proposedLayers.bathFixtures.map((fixture) => {
            if (!highlightSet.has(fixture.id)) {
              return null;
            }
            return (
              <Circle
                key={`err-fixture-${fixture.id}`}
                x={toPx(fixture.position.x)}
                y={toPx(fixture.position.y)}
                radius={Math.max(fixture.widthIn, fixture.depthIn) * PX_PER_INCH * 0.65}
                stroke={canvasTheme.violationStroke}
                strokeWidth={2.5}
                dash={[6, 4]}
              />
            );
          })}

          {project.proposedLayers.openings.map((opening) => {
            if (!highlightSet.has(opening.id)) {
              return null;
            }
            const pos = resolveOpeningCenterPx(opening, project);
            if (!pos) return null;
            return (
              <Circle
                key={`err-opening-${opening.id}`}
                x={pos.x}
                y={pos.y}
                radius={(opening.widthIn * PX_PER_INCH) / 2 + 6}
                stroke={canvasTheme.violationStroke}
                strokeWidth={2.5}
                dash={[5, 3]}
              />
            );
          })}

          {panel && highlightSet.has(panel.id) && (
            <Rect
              x={toPx(panel.position.x) - 6}
              y={toPx(panel.position.y) - 6}
              width={panel.widthIn * PX_PER_INCH + 12}
              height={16}
              stroke={canvasTheme.violationStroke}
              strokeWidth={2.5}
              dash={[5, 3]}
            />
          )}

          {project.existingConditions.structuralPosts.map((post) => {
            if (!highlightSet.has(post.id)) return null;
            const r = Math.max(4, (post.diameterIn / 2) * PX_PER_INCH * 2) + 5;
            return (
              <Circle
                key={`err-post-${post.id}`}
                x={toPx(post.position.x)}
                y={toPx(post.position.y)}
                radius={r}
                stroke={canvasTheme.violationStroke}
                strokeWidth={2.5}
                dash={[5, 3]}
              />
            );
          })}

          {project.existingConditions.utilities.plumbingStubOuts.map((stub) => {
            if (!highlightSet.has(stub.id)) return null;
            return (
              <Circle
                key={`err-stub-${stub.id}`}
                x={toPx(stub.position.x)}
                y={toPx(stub.position.y)}
                radius={11}
                stroke={canvasTheme.violationStroke}
                strokeWidth={2.5}
                dash={[5, 3]}
              />
            );
          })}

          {project.existingConditions.windowBucks.map((buck) => {
            if (!highlightSet.has(buck.id)) return null;
            const pos = resolveWindowBuckPosition(
              buck.wallId,
              buck.offsetAlongWallIn,
              project.existingConditions.foundationWalls,
            );
            if (!pos) return null;
            const widthPx = buck.widthIn * PX_PER_INCH;
            return (
              <Group key={`err-wb-${buck.id}`} x={pos.x} y={pos.y} rotation={pos.angleDeg}>
                <Rect
                  x={-4}
                  y={-9}
                  width={widthPx + 8}
                  height={18}
                  stroke={canvasTheme.violationStroke}
                  strokeWidth={2.5}
                  dash={[5, 3]}
                />
              </Group>
            );
          })}

          {/* Diagnostic ClearanceZone overlays from compliance findings */}
          {findings.map((finding, idx) => {
            if (!finding.clearanceZone) return null;
            const zone = finding.clearanceZone;
            const isHovered =
              hoveredFinding !== null &&
              hoveredFinding !== undefined &&
              (hoveredFinding === finding ||
                (hoveredFinding.ruleId === finding.ruleId &&
                  hoveredFinding.clearanceZone === finding.clearanceZone));
            const isWarning = finding.severity === "warning";
            const isInfo = finding.severity === "info";
            const stroke = isInfo
              ? canvasTheme.selection
              : isWarning
                ? canvasTheme.warningStroke
                : canvasTheme.violationStroke;
            const fill = isInfo
              ? isHovered
                ? canvasTheme.infoFillHover
                : canvasTheme.infoFill
              : isWarning
                ? isHovered
                  ? canvasTheme.warningFillHover
                  : canvasTheme.warningFill
                : isHovered
                  ? canvasTheme.violationFillHover
                  : canvasTheme.violationFill;
            return (
              <Group
                key={`cz-${finding.ruleId}-${idx}`}
                x={toPx(zone.x)}
                y={toPx(zone.y)}
                rotation={zone.rotationDeg ?? 0}
              >
                <Rect
                  x={0}
                  y={0}
                  width={toPx(zone.width)}
                  height={toPx(zone.height)}
                  fill={fill}
                  stroke={stroke}
                  strokeWidth={isHovered ? 2.5 : 1.5}
                  dash={[6, 4]}
                />
                <Text
                  x={4}
                  y={4}
                  text={zone.label ?? finding.codeReference}
                  fontSize={10}
                  fontStyle="bold"
                  fill={stroke}
                />
              </Group>
            );
          })}
        </Layer>

        {/* Layer 5: Active Tool Ghost Preview & Snap Reticle */}
        <Layer listening={false}>
          {/* Foundation polyline in-progress */}
          {activeTool === "foundation" && foundationDraft.length > 0 && (
            <>
              <Line
                points={foundationDraft.flatMap((pt) => [toPx(pt.x), toPx(pt.y)])}
                stroke={canvasTheme.selection}
                strokeWidth={8 * PX_PER_INCH}
                opacity={0.4}
              />
              {foundationDraft.map((pt, idx) => (
                <Circle
                  key={`fd-${idx}`}
                  x={toPx(pt.x)}
                  y={toPx(pt.y)}
                  radius={4}
                  fill={canvasTheme.selection}
                />
              ))}
            </>
          )}

          {/* Active ghost segment + midpoint architectural length badge */}
          {activeGhostSegment &&
            !isZeroLengthSegment(activeGhostSegment.start, activeGhostSegment.end) && (() => {
              const { start, end } = activeGhostSegment;
              const x1 = toPx(start.x);
              const y1 = toPx(start.y);
              const x2 = toPx(end.x);
              const y2 = toPx(end.y);
              const lenEighths = Math.round(segmentLengthEighths(start, end));
              const label = formatArchitectural(lenEighths);
              const midX = (x1 + x2) / 2;
              const midY = (y1 + y2) / 2;
              const isMeasure = activeTool === "measure";

              return (
                <Group>
                  <Line
                    points={[x1, y1, x2, y2]}
                    stroke={isMeasure ? canvasTheme.warningStroke : canvasTheme.selection}
                    strokeWidth={isMeasure ? 2 : 3.5 * PX_PER_INCH}
                    opacity={isMeasure ? 1 : 0.45}
                    dash={[6, 4]}
                  />
                  <Rect
                    x={midX - 38}
                    y={midY - 22}
                    width={76}
                    height={18}
                    rx={4}
                    fill={canvasTheme.proposedWallStroke}
                    opacity={0.88}
                  />
                  <Text
                    x={midX - 38}
                    y={midY - 19}
                    width={76}
                    align="center"
                    text={label}
                    fontSize={11}
                    fill={canvasTheme.handleFill}
                  />
                </Group>
              );
            })()}

          {/* Opening & BathFixture hover placement previews */}
          {activeTool === "opening" && (() => {
            const preset = getOpeningPreset(openingPresetId);
            const target = findOpeningHostTarget(
              cursorSnap.point,
              preset,
              project.proposedLayers.framedWalls,
              project.existingConditions.foundationWalls,
            );
            if (!target) return null;
            const previewOpening: WallOpening = {
              id: "__preview_opening__",
              wallId: target.wallId,
              kind: preset.kind,
              offsetAlongWallEighths: target.offsetAlongWallEighths,
              widthIn: preset.widthIn,
              heightIn: preset.heightIn,
              ...(preset.sillHeightIn !== undefined
                ? { sillHeightIn: preset.sillHeightIn }
                : {}),
              ...(preset.hingeSide !== undefined ? { hingeSide: preset.hingeSide } : {}),
              ...(preset.swingDirection !== undefined
                ? { swingDirection: preset.swingDirection }
                : {}),
              ...(preset.isEgress !== undefined ? { isEgress: preset.isEgress } : {}),
            };
            return (
              <OpeningShape
                opening={previewOpening}
                framedWalls={project.proposedLayers.framedWalls}
                foundationWalls={project.existingConditions.foundationWalls}
                canvasTheme={canvasTheme}
                isPreview
              />
            );
          })()}

          {activeTool === "bath_fixture" && (() => {
            const preset = getBathFixturePreset(fixturePresetId);
            return (
              <FixtureShape
                fixture={{
                  id: "__preview_fixture__",
                  roomId: "",
                  type: preset.type,
                  position: cursorSnap.point,
                  widthIn: preset.widthIn,
                  depthIn: preset.depthIn,
                  rotationDeg: 0,
                }}
                canvasTheme={canvasTheme}
                isPreview
              />
            );
          })()}

          {/* Live Snap Reticle */}
          {activeTool !== "pan" && !isSpaceDown && (() => {
            const sx = toPx(cursorSnap.point.x);
            const sy = toPx(cursorSnap.point.y);

            if (cursorSnap.snapKind === "endpoint") {
              return (
                <Group>
                  <Rect
                    x={sx - 5}
                    y={sy - 5}
                    width={10}
                    height={10}
                    stroke={canvasTheme.snapEndpoint}
                    strokeWidth={2}
                  />
                  <Text
                    x={sx + 9}
                    y={sy - 6}
                    text="Endpoint"
                    fontSize={10}
                    fill={canvasTheme.snapEndpoint}
                  />
                </Group>
              );
            }
            if (cursorSnap.snapKind === "midpoint") {
              return (
                <Group>
                  <Line
                    points={[sx, sy - 6, sx + 5.5, sy + 4.5, sx - 5.5, sy + 4.5]}
                    closed
                    stroke={canvasTheme.snapMidpoint}
                    strokeWidth={2}
                  />
                  <Text
                    x={sx + 9}
                    y={sy - 6}
                    text="Midpoint"
                    fontSize={10}
                    fill={canvasTheme.snapMidpoint}
                  />
                </Group>
              );
            }
            if (cursorSnap.snapKind === "face") {
              return (
                <Group>
                  <Line
                    points={[sx, sy - 6, sx + 6, sy, sx, sy + 6, sx - 6, sy]}
                    closed
                    stroke={canvasTheme.snapFace}
                    strokeWidth={2}
                  />
                  <Text
                    x={sx + 9}
                    y={sy - 6}
                    text="Wall Face"
                    fontSize={10}
                    fill={canvasTheme.snapFace}
                  />
                </Group>
              );
            }
            return (
              <Group>
                <Line points={[sx - 6, sy, sx + 6, sy]} stroke={canvasTheme.snapCrosshair} strokeWidth={1.2} />
                <Line points={[sx, sy - 6, sx, sy + 6]} stroke={canvasTheme.snapCrosshair} strokeWidth={1.2} />
              </Group>
            );
          })()}
        </Layer>
      </Stage>

      {/* Floating Numeric Length HUD */}
      {numericOpen && numericHudStyle && (
        <form
          className="numeric-hud"
          style={numericHudStyle}
          onSubmit={handleNumericSubmit}
        >
          <label htmlFor="cad-numeric-length">Length</label>
          <input
            ref={numericInputRef}
            id="cad-numeric-length"
            type="text"
            value={numericValue}
            placeholder={`e.g. 12'6" or 96"`}
            onChange={(e) => {
              setNumericValue(e.target.value);
              setNumericError(null);
            }}
            onKeyDown={(e) => {
              if (e.key === "Escape") {
                e.preventDefault();
                e.stopPropagation();
                setNumericOpen(false);
                setNumericValue("");
                setNumericError(null);
              }
            }}
          />
          {numericError && <span className="numeric-hud-err">{numericError}</span>}
        </form>
      )}
    </div>
  );
}
