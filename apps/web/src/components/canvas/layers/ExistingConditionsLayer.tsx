import { Circle, Group, Layer, Line, Rect } from "react-konva";
import type { BasementProject, Point2D, SnapKind } from "@subgrade/geometry";
import type { CanvasTheme } from "../../../design-system/tokens.js";
import type { EditorAction, SelectedEntityRef } from "../../../state/editorReducer.js";
import { resolveWindowBuckPosition } from "../canvasGeometry.js";
import { isClosedPolyline, PX_PER_INCH, toEighths, toPx } from "../canvasUnits.js";

interface ExistingConditionsLayerProps {
  project: BasementProject;
  canvasTheme: CanvasTheme;
  selectedEntity: SelectedEntityRef;
  isSelectMode: boolean;
  visible?: boolean;
  resolveSnap: (
    raw: Point2D,
    applyShift: boolean,
    anchor: Point2D | null,
  ) => { point: Point2D; snapKind: SnapKind };
  dispatch: (action: EditorAction) => void;
}

export function ExistingConditionsLayer({
  project,
  canvasTheme,
  selectedEntity,
  isSelectMode,
  visible = true,
  resolveSnap,
  dispatch,
}: ExistingConditionsLayerProps) {
  const panel = project.existingConditions.utilities.mainElectricalPanel;
  const selectedFoundationWall =
    selectedEntity?.kind === "foundation_wall"
      ? project.existingConditions.foundationWalls.find((w) => w.id === selectedEntity.id)
      : undefined;

  return (
    <Layer visible={visible} listening={visible}>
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
              e.target.position({ x: toPx(snapped.point.x), y: toPx(snapped.point.y) });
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
              e.target.position({ x: toPx(snapped.point.x), y: toPx(snapped.point.y) });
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
            selectedEntity?.kind === "electrical_panel" && selectedEntity.id === panel.id
              ? canvasTheme.selection
              : canvasTheme.panelStroke
          }
          strokeWidth={
            selectedEntity?.kind === "electrical_panel" && selectedEntity.id === panel.id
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
            e.target.position({ x: toPx(snapped.point.x), y: toPx(snapped.point.y) });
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
              e.target.position({ x: toPx(snapped.point.x), y: toPx(snapped.point.y) });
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
  );
}
