import { Circle, Group, Layer, Line, Text } from "react-konva";
import {
  formatArchitectural,
  inchesToEighths,
  polygonCentroid,
  type BasementProject,
  type ConstructionPhase,
  type EighthInches,
  type Point2D,
  type SnapKind,
} from "@subgrade/geometry";
import type { CanvasTheme } from "../../../design-system/tokens.js";
import type { EditorAction, SelectedEntityRef } from "../../../state/editorReducer.js";
import { PX_PER_INCH, toEighths, toPx } from "../canvasUnits.js";
import { FixtureShape } from "../FixtureShape.js";
import { OpeningShape } from "../OpeningShape.js";

interface ProposedFramingLayerProps {
  project: BasementProject;
  canvasTheme: CanvasTheme;
  selectedEntity: SelectedEntityRef;
  activePhaseFilter: ConstructionPhase | "All";
  isSelectMode: boolean;
  visible?: boolean;
  showRooms?: boolean;
  resolveSnap: (
    raw: Point2D,
    applyShift: boolean,
    anchor: Point2D | null,
  ) => { point: Point2D; snapKind: SnapKind };
  onSelectOpening: (openingId: string) => void;
  onMoveOpeningOffset: (openingId: string, nextOffsetEighths: EighthInches) => void;
  onSelectFixture: (fixtureId: string) => void;
  onMoveFixtureEnd: (fixtureId: string, rawPoint: Point2D) => void;
  dispatch: (action: EditorAction) => void;
}

export function ProposedFramingLayer({
  project,
  canvasTheme,
  selectedEntity,
  activePhaseFilter,
  isSelectMode,
  visible = true,
  showRooms = true,
  resolveSnap,
  onSelectOpening,
  onMoveOpeningOffset,
  onSelectFixture,
  onMoveFixtureEnd,
  dispatch,
}: ProposedFramingLayerProps) {
  const selectedFramedWall =
    selectedEntity?.kind === "framed_wall"
      ? project.proposedLayers.framedWalls.find((w) => w.id === selectedEntity.id)
      : undefined;

  return (
    <Layer visible={visible} listening={visible}>
      {showRooms &&
        project.proposedLayers.rooms.map((room) => {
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

      {isSelectMode &&
        selectedFramedWall &&
        (["start", "end"] as const).map((endpoint) => {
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
                e.target.position({ x: toPx(snapped.point.x), y: toPx(snapped.point.y) });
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
          onSelect={onSelectOpening}
          onMoveOffset={onMoveOpeningOffset}
        />
      ))}

      {project.proposedLayers.bathFixtures.map((fixture) => (
        <FixtureShape
          key={fixture.id}
          fixture={fixture}
          canvasTheme={canvasTheme}
          isSelected={
            selectedEntity?.kind === "bath_fixture" && selectedEntity.id === fixture.id
          }
          isInteractive={isSelectMode}
          onSelect={onSelectFixture}
          onMoveEnd={onMoveFixtureEnd}
        />
      ))}
    </Layer>
  );
}
