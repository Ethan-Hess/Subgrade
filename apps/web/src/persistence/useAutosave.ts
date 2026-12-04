import { useEffect, useMemo, useRef, useState } from "react";
import {
  createDocument,
  reconcileRooms,
  type BasementProject,
} from "@subgrade/geometry";
import type { EditorAction } from "../state/editorReducer.js";
import {
  getDefaultStorageAdapter,
  type ProjectStorageAdapter,
} from "./projectStorage.js";

export type AutosaveStatus = "idle" | "saving" | "saved" | "error";

interface UseAutosaveOptions {
  present: BasementProject;
  dispatch: (action: EditorAction) => void;
  storage?: ProjectStorageAdapter;
  debounceMs?: number;
}

export function useAutosave({
  present,
  dispatch,
  storage,
  debounceMs = 750,
}: UseAutosaveOptions): {
  status: AutosaveStatus;
  lastSavedAtIso: string | null;
} {
  const adapter = useMemo(() => storage ?? getDefaultStorageAdapter(), [storage]);
  const [status, setStatus] = useState<AutosaveStatus>("idle");
  const [lastSavedAtIso, setLastSavedAtIso] = useState<string | null>(null);
  const hydratedRef = useRef(false);
  const skipNextSaveRef = useRef(false);

  // Hydrate from IndexedDB once on startup
  useEffect(() => {
    let cancelled = false;
    adapter
      .loadActiveDocument()
      .then((doc) => {
        if (cancelled) return;
        hydratedRef.current = true;
        if (doc) {
          const reconciled = {
            ...doc.project,
            proposedLayers: {
              ...doc.project.proposedLayers,
              rooms: reconcileRooms(doc.project),
            },
          };
          skipNextSaveRef.current = true;
          dispatch({ type: "LOAD_PROJECT", project: reconciled });
          setLastSavedAtIso(doc.updatedAtIso);
          setStatus("saved");
        }
      })
      .catch(() => {
        if (!cancelled) {
          hydratedRef.current = true;
        }
      });

    return () => {
      cancelled = true;
    };
  }, [adapter, dispatch]);

  // Debounced autosave on state.present changes
  useEffect(() => {
    if (!hydratedRef.current) {
      return;
    }
    if (skipNextSaveRef.current) {
      skipNextSaveRef.current = false;
      return;
    }

    setStatus("saving");
    const timer = window.setTimeout(() => {
      const doc = createDocument(present);
      adapter
        .saveDocument(doc)
        .then(() => {
          setLastSavedAtIso(doc.updatedAtIso);
          setStatus("saved");
        })
        .catch(() => {
          setStatus("error");
        });
    }, debounceMs);

    return () => window.clearTimeout(timer);
  }, [adapter, debounceMs, present]);

  return { status, lastSavedAtIso };
}
