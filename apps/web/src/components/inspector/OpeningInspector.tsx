import type { WallOpeningKind } from "@subgrade/geometry";
import { Button, ChipButton, Inline, NumericField, SelectField, Stack } from "../../ui/index.js";
import type { InspectorSectionProps } from "./types.js";

const OPENING_KINDS: readonly WallOpeningKind[] = [
  "interior_door",
  "cased_opening",
  "egress_window",
];

export function OpeningInspector({
  project,
  entityId,
  dispatch,
}: InspectorSectionProps) {
  const opening = project.proposedLayers.openings.find((o) => o.id === entityId);
  if (!opening) return null;

  return (
    <div className="inspector-body" data-sg-component="opening-inspector">
      <div className="panel-header">
        <h2>Wall Opening ({opening.id})</h2>
        <Button variant="danger" size="sm" onClick={() => dispatch({ type: "DELETE_ENTITY" })}>
          Delete
        </Button>
      </div>

      <Stack gap={2}>
        <SelectField
          id="opening-kind"
          label="Kind"
          value={opening.kind}
          onChange={(e) => {
            const nextKind = e.target.value as WallOpeningKind;
            const kindPatch =
              nextKind === "interior_door"
                ? {
                    kind: nextKind,
                    hingeSide: opening.hingeSide ?? ("left" as const),
                    swingDirection: opening.swingDirection ?? ("inward" as const),
                    isEgress: undefined,
                    sillHeightIn: undefined,
                  }
                : nextKind === "egress_window"
                  ? {
                      kind: nextKind,
                      hingeSide: undefined,
                      swingDirection: undefined,
                      isEgress: opening.isEgress ?? true,
                      sillHeightIn: opening.sillHeightIn ?? 42,
                    }
                  : {
                      kind: nextKind,
                      hingeSide: undefined,
                      swingDirection: undefined,
                      isEgress: undefined,
                      sillHeightIn: undefined,
                    };
            dispatch({
              type: "UPDATE_OPENING",
              id: opening.id,
              patch: kindPatch,
            });
          }}
        >
          {OPENING_KINDS.map((kind) => (
            <option key={kind} value={kind}>
              {kind}
            </option>
          ))}
        </SelectField>

        <NumericField
          id="opening-width"
          label="Width (in)"
          min={12}
          step={1}
          value={opening.widthIn}
          onCommit={(val) =>
            dispatch({
              type: "UPDATE_OPENING",
              id: opening.id,
              patch: { widthIn: val },
            })
          }
        />

        <NumericField
          id="opening-height"
          label="Height (in)"
          min={12}
          step={1}
          value={opening.heightIn}
          onCommit={(val) =>
            dispatch({
              type: "UPDATE_OPENING",
              id: opening.id,
              patch: { heightIn: val },
            })
          }
        />

        <NumericField
          id="opening-sill"
          label="Sill Height (in)"
          min={0}
          step={1}
          value={opening.sillHeightIn ?? 0}
          onCommit={(val) =>
            dispatch({
              type: "UPDATE_OPENING",
              id: opening.id,
              patch: { sillHeightIn: val },
            })
          }
        />

        {opening.kind === "egress_window" && (
          <div className="quick-pick-row" role="group" aria-label="Egress Window Presets">
            <ChipButton
              active={opening.widthIn === 36 && opening.heightIn === 36}
              onClick={() =>
                dispatch({
                  type: "UPDATE_OPENING",
                  id: opening.id,
                  patch: { widthIn: 36, heightIn: 36, sillHeightIn: 42, isEgress: true },
                })
              }
            >
              36&quot;×36&quot; Utah Egress (9.0 sq ft)
            </ChipButton>
          </div>
        )}

        {opening.kind === "interior_door" && (
          <Inline gap={2}>
            <Button
              variant="secondary"
              size="sm"
              onClick={() =>
                dispatch({
                  type: "UPDATE_OPENING",
                  id: opening.id,
                  patch: {
                    hingeSide: opening.hingeSide === "right" ? "left" : "right",
                  },
                })
              }
            >
              Flip Hinge ({opening.hingeSide ?? "left"})
            </Button>
            <Button
              variant="secondary"
              size="sm"
              onClick={() =>
                dispatch({
                  type: "UPDATE_OPENING",
                  id: opening.id,
                  patch: {
                    swingDirection:
                      opening.swingDirection === "outward" ? "inward" : "outward",
                  },
                })
              }
            >
              Flip Swing ({opening.swingDirection ?? "inward"})
            </Button>
          </Inline>
        )}
      </Stack>
    </div>
  );
}
