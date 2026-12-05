import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Stage } from "react-konva";
import type Konva from "konva";
import {
  constrainSegmentAngle,
  isZeroLengthSegment,
  pointInPolygon,
  segmentLengthEighths,
  snapPointToGrid,
  snapPointWithAnchorsAndFaces,
  type BasementProject,
  type ConstructionPhase,
  type EighthInches,
  type Point2D,
  type SnapKind,
} from "@subgrade/geometry";
import type { RuleFinding } from "@subgrade/rule-engine";
import { getCanvasTheme, type ThemeMode } from "../design-system/tokens.js";
import { getBathFixturePreset, getOpeningPreset } from "../presets/cadPresets.js";
import type { CadTool, EditorAction, SelectedEntityRef } from "../state/editorReducer.js";
import { TextInput } from "../ui/index.js";
import { parseArchitecturalLength } from "../utils/architecturalInput.js";
import {
  createEntityId,
  findNearestFoundationBuckTarget,
  findOpeningHostTarget,
  getFixtureCenterEighths,
  isInputElement,
  isTwoPointTool,
} from "./canvas/canvasGeometry.js";
import {
  DEFAULT_CANVAS_VISIBILITY,
  type CanvasVisibility,
} from "./canvas/canvasVisibility.js";
import { toPx } from "./canvas/canvasUnits.js";
import type { FocusRequest } from "./canvas/focusViewport.js";
import { useCanvasViewport, type ZoomCommand } from "./canvas/hooks/useCanvasViewport.js";
import { ComplianceOverlayLayer } from "./canvas/layers/ComplianceOverlayLayer.js";
import { DraftingHudLayer } from "./canvas/layers/DraftingHudLayer.js";
import { ExistingConditionsLayer } from "./canvas/layers/ExistingConditionsLayer.js";
import { GridLayer } from "./canvas/layers/GridLayer.js";
import { ProposedFramingLayer } from "./canvas/layers/ProposedFramingLayer.js";

export type { FocusRequest, ZoomCommand };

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
  visibility?: CanvasVisibility;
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
  visibility = DEFAULT_CANVAS_VISIBILITY,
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
  const numericInputRef = useRef<HTMLInputElement>(null);
  const lastRawWorldRef = useRef<Point2D | null>(null);

  const {
    containerRef,
    size,
    stagePos,
    setStagePos,
    scale,
    isSpaceDown,
    isMiddlePanning,
    setIsMiddlePanning,
    shiftHeld,
    getRawWorldPoint,
    handleWheel,
  } = useCanvasViewport({
    project,
    focusRequest,
    zoomCommand,
    onZoomChange,
  });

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

  const [numericOpen, setNumericOpen] = useState(false);
  const [numericValue, setNumericValue] = useState("");
  const [numericError, setNumericError] = useState<string | null>(null);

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
      if (isZeroLengthSegment(start, end)) return;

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
      if (points.length < 2) return;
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

  useEffect(() => {
    if (!currentAnchor) return;

    const handleNumericTrigger = (e: KeyboardEvent) => {
      if (numericOpen || isInputElement(e.target) || e.ctrlKey || e.metaKey || e.altKey) {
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
  }, [activeTool, commitFoundationDraft, currentAnchor, foundationDraft, numericOpen]);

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
      setNumericError('Invalid length (e.g. 12\'6", 96")');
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

  const highlightSet = useMemo(() => new Set(highlightedEntityIds), [highlightedEntityIds]);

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

    if (activeTool === "pan" || isSpaceDown) return;

    if (activeTool === "select") {
      if (e.target === stage) {
        dispatch({ type: "SELECT_ENTITY", entity: null });
      }
      return;
    }

    const pt = resolveSnap(raw, e.evt.shiftKey || shiftHeld, currentAnchor).point;

    if (isTwoPointTool(activeTool)) {
      if (!draftStart) {
        if (activeTool === "measure") setMeasuredSegment(null);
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
      if (foundationDraft.length >= 3 && segmentLengthEighths(pt, foundationDraft[0]!) <= 10) {
        commitFoundationDraft(foundationDraft);
        return;
      }
      setFoundationDraft((prev) => {
        const last = prev[prev.length - 1];
        return last && last.x === pt.x && last.y === pt.y ? prev : [...prev, pt];
      });
      return;
    }

    if (activeTool === "post") {
      dispatch({
        type: "ADD_POST",
        post: { id: createEntityId("p"), position: pt, type: "steel_telepost", diameterIn: 4 },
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
        stub: { id: createEntityId("ps"), type: "toilet_rough", position: pt },
      });
      return;
    }

    if (activeTool === "window_buck") {
      const target = findNearestFoundationBuckTarget(
        pt,
        project.existingConditions.foundationWalls,
      );
      if (target) {
        dispatch({
          type: "ADD_WINDOW_BUCK",
          windowBuck: {
            id: createEntityId("wb"),
            wallId: target.wallId,
            offsetAlongWallIn: Math.max(0, target.offsetIn - 18),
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
            ...(preset.sillHeightIn !== undefined ? { sillHeightIn: preset.sillHeightIn } : {}),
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

  const handleSelectOpening = useCallback(
    (openingId: string) =>
      dispatch({ type: "SELECT_ENTITY", entity: { kind: "opening", id: openingId } }),
    [dispatch],
  );

  const handleMoveOpeningOffset = useCallback(
    (openingId: string, nextOffsetEighths: EighthInches) =>
      dispatch({
        type: "UPDATE_OPENING",
        id: openingId,
        patch: { offsetAlongWallEighths: nextOffsetEighths },
      }),
    [dispatch],
  );

  const handleSelectFixture = useCallback(
    (fixtureId: string) =>
      dispatch({ type: "SELECT_ENTITY", entity: { kind: "bath_fixture", id: fixtureId } }),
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
        patch: { position: snapped.point, roomId: hostRoom?.id ?? "" },
      });
    },
    [dispatch, project.proposedLayers.bathFixtures, project.proposedLayers.rooms, resolveSnap],
  );

  const isSelectMode = activeTool === "select";
  const stageDraggable = activeTool === "pan" || isSpaceDown || isMiddlePanning;

  const activeGhostSegment = useMemo(() => {
    if (draftStart && isTwoPointTool(activeTool)) {
      return { start: draftStart, end: cursorSnap.point };
    }
    if (activeTool === "foundation" && foundationDraft.length > 0) {
      return { start: foundationDraft[foundationDraft.length - 1]!, end: cursorSnap.point };
    }
    return measuredSegment;
  }, [activeTool, cursorSnap.point, draftStart, foundationDraft, measuredSegment]);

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
        onMouseUp={() => {
          if (isMiddlePanning) setIsMiddlePanning(false);
        }}
        onDblClick={() => {
          if (activeTool === "foundation" && foundationDraft.length >= 2) {
            commitFoundationDraft(foundationDraft);
          }
        }}
      >
        <GridLayer
          width={size.width}
          height={size.height}
          stageX={stagePos.x}
          stageY={stagePos.y}
          scale={scale}
          canvasTheme={canvasTheme}
        />

        <ExistingConditionsLayer
          project={project}
          canvasTheme={canvasTheme}
          selectedEntity={selectedEntity}
          isSelectMode={isSelectMode}
          visible={visibility.existingConditions}
          resolveSnap={resolveSnap}
          dispatch={dispatch}
        />

        <ProposedFramingLayer
          project={project}
          canvasTheme={canvasTheme}
          selectedEntity={selectedEntity}
          activePhaseFilter={activePhaseFilter}
          isSelectMode={isSelectMode}
          visible={visibility.proposedFraming}
          showRooms={visibility.roomFills}
          resolveSnap={resolveSnap}
          onSelectOpening={handleSelectOpening}
          onMoveOpeningOffset={handleMoveOpeningOffset}
          onSelectFixture={handleSelectFixture}
          onMoveFixtureEnd={handleMoveFixtureEnd}
          dispatch={dispatch}
        />

        <ComplianceOverlayLayer
          project={project}
          canvasTheme={canvasTheme}
          highlightSet={highlightSet}
          findings={findings}
          hoveredFinding={hoveredFinding}
          visible={visibility.complianceZones}
        />

        <DraftingHudLayer
          project={project}
          canvasTheme={canvasTheme}
          activeTool={activeTool}
          isSpaceDown={isSpaceDown}
          foundationDraft={foundationDraft}
          activeGhostSegment={activeGhostSegment}
          cursorSnap={cursorSnap}
          openingPresetId={openingPresetId}
          fixturePresetId={fixturePresetId}
          showDimensions={visibility.dimensions}
          isDrafting={Boolean(draftStart) || foundationDraft.length > 0}
        />
      </Stage>

      {numericOpen && numericHudStyle && (
        <form
          className="numeric-hud"
          style={numericHudStyle}
          onSubmit={handleNumericSubmit}
        >
          <label htmlFor="cad-numeric-length">Length</label>
          <TextInput
            ref={numericInputRef}
            id="cad-numeric-length"
            type="text"
            monospace
            value={numericValue}
            placeholder={'e.g. 12\'6" or 96"'}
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
