import { useCallback, useEffect, useRef, useState } from "react";
import type Konva from "konva";
import type { BasementProject, Point2D } from "@subgrade/geometry";
import { toEighths, toPx } from "../canvasUnits.js";
import { computeFocusViewport, type FocusRequest } from "../focusViewport.js";
import { isInputElement } from "../canvasGeometry.js";

export interface ZoomCommand {
  kind: "in" | "out" | "reset" | "fit";
  nonce: number;
}

interface UseCanvasViewportOptions {
  project: BasementProject;
  focusRequest: FocusRequest | null;
  zoomCommand: ZoomCommand | null;
  onZoomChange: (scale: number) => void;
}

export function useCanvasViewport({
  project,
  focusRequest,
  zoomCommand,
  onZoomChange,
}: UseCanvasViewportOptions) {
  const containerRef = useRef<HTMLDivElement>(null);
  const lastHandledFocusNonceRef = useRef<number | null>(null);

  const [size, setSize] = useState({ width: 900, height: 640 });
  const [stagePos, setStagePos] = useState({ x: 70, y: 70 });
  const [scale, setScale] = useState(1);
  const [isSpaceDown, setIsSpaceDown] = useState(false);
  const [isMiddlePanning, setIsMiddlePanning] = useState(false);
  const [shiftHeld, setShiftHeld] = useState(false);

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

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Shift") setShiftHeld(true);
      if (e.code === "Space" && !isInputElement(e.target)) {
        e.preventDefault();
        setIsSpaceDown(true);
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === "Shift") setShiftHeld(false);
      if (e.code === "Space") setIsSpaceDown(false);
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
      if (e.button === 1) setIsMiddlePanning(false);
    };
    const handleWindowBlur = () => setIsMiddlePanning(false);
    window.addEventListener("mouseup", handleWindowMouseUp);
    window.addEventListener("blur", handleWindowBlur);
    return () => {
      window.removeEventListener("mouseup", handleWindowMouseUp);
      window.removeEventListener("blur", handleWindowBlur);
    };
  }, [isMiddlePanning]);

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

  const getRawWorldPoint = useCallback(
    (stage: Konva.Stage): Point2D | null => {
      const pointer = stage.getPointerPosition();
      if (!pointer) return null;
      const worldX = (pointer.x - stagePos.x) / scale;
      const worldY = (pointer.y - stagePos.y) / scale;
      return { x: toEighths(worldX), y: toEighths(worldY) };
    },
    [scale, stagePos.x, stagePos.y],
  );

  const handleWheel = useCallback(
    (e: Konva.KonvaEventObject<WheelEvent>) => {
      e.evt.preventDefault();
      const stage = e.target.getStage();
      if (!stage) return;

      const isZoomGesture = e.evt.ctrlKey || e.evt.metaKey || e.evt.shiftKey;
      if (!isZoomGesture) {
        setStagePos((prev) => ({
          x: prev.x - e.evt.deltaX,
          y: prev.y - e.evt.deltaY,
        }));
        return;
      }

      const pointer = stage.getPointerPosition();
      if (!pointer) return;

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
    },
    [onZoomChange, scale, stagePos.x, stagePos.y],
  );

  return {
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
  };
}
