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
  const [hydrated, setHydrated] = useState(false);

  const isMountedRef = useRef(true);
  const saveSeqRef = useRef(0);
  const skipNextSaveRef = useRef(false);
  const initialPresentRef = useRef(present);
  const hasLocalEditsRef = useRef(false);
  const latestPresentRef = useRef(present);
  const pendingTimerRef = useRef<number | null>(null);
  const hasPendingSaveRef = useRef(false);

  latestPresentRef.current = present;
  if (!hydrated && present !== initialPresentRef.current) {
    hasLocalEditsRef.current = true;
  }

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const performSave = (projectToSave: BasementProject) => {
    const seq = ++saveSeqRef.current;
    const doc = createDocument(projectToSave);
    void adapter
      .saveDocument(doc)
      .then(() => {
        if (!isMountedRef.current || seq !== saveSeqRef.current) {
          return;
        }
        setLastSavedAtIso(doc.updatedAtIso);
        setStatus("saved");
      })
      .catch(() => {
        if (!isMountedRef.current || seq !== saveSeqRef.current) {
          return;
        }
        setStatus("error");
      });
  };

  // Hydrate from IndexedDB once on startup without overwriting local edits
  useEffect(() => {
    let cancelled = false;
    adapter
      .loadActiveDocument()
      .then((doc) => {
        if (cancelled || !isMountedRef.current) {
          return;
        }
        setHydrated(true);
        if (doc && !hasLocalEditsRef.current) {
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
        if (!cancelled && isMountedRef.current) {
          setHydrated(true);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [adapter, dispatch]);

  // Flush pending debounced save on pagehide / beforeunload
  useEffect(() => {
    if (typeof window === "undefined") {
      return;
    }

    const flushPendingSave = () => {
      if (!hasPendingSaveRef.current) {
        return;
      }
      if (pendingTimerRef.current !== null) {
        window.clearTimeout(pendingTimerRef.current);
        pendingTimerRef.current = null;
      }
      hasPendingSaveRef.current = false;
      performSave(latestPresentRef.current);
    };

    window.addEventListener("pagehide", flushPendingSave);
    window.addEventListener("beforeunload", flushPendingSave);
    return () => {
      window.removeEventListener("pagehide", flushPendingSave);
      window.removeEventListener("beforeunload", flushPendingSave);
    };
  }, [adapter]);

  // Debounced autosave on state.present changes
  useEffect(() => {
    if (!hydrated) {
      return;
    }
    if (skipNextSaveRef.current) {
      skipNextSaveRef.current = false;
      return;
    }

    setStatus("saving");
    hasPendingSaveRef.current = true;
    const timer = window.setTimeout(() => {
      pendingTimerRef.current = null;
      hasPendingSaveRef.current = false;
      performSave(latestPresentRef.current);
    }, debounceMs);
    pendingTimerRef.current = timer;

    return () => {
      window.clearTimeout(timer);
      if (pendingTimerRef.current === timer) {
        pendingTimerRef.current = null;
      }
    };
  }, [adapter, debounceMs, hydrated, present]);

  return { status, lastSavedAtIso };
}
