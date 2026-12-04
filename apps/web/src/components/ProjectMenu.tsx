import { useRef } from "react";
import { reconcileRooms, type BasementProject } from "@subgrade/geometry";
import {
  createBlankProject,
  exportProjectToJson,
  importProjectFromJson,
  slugifyProjectName,
} from "../persistence/projectStorage.js";
import type { AutosaveStatus } from "../persistence/useAutosave.js";
import { SAMPLE_UTAH_PROJECT } from "../sampleProject.js";
import type { EditorAction } from "../state/editorReducer.js";

interface ProjectMenuProps {
  project: BasementProject;
  autosaveStatus: AutosaveStatus;
  dispatch: (action: EditorAction) => void;
  onImportError: (message: string | null) => void;
}

const STATUS_LABEL: Record<AutosaveStatus, string> = {
  idle: "Ready",
  saving: "Saving…",
  saved: "Saved",
  error: "Save error",
};

export function ProjectMenu({
  project,
  autosaveStatus,
  dispatch,
  onImportError,
}: ProjectMenuProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleLoadSample = () => {
    onImportError(null);
    const reconciled = {
      ...SAMPLE_UTAH_PROJECT,
      proposedLayers: {
        ...SAMPLE_UTAH_PROJECT.proposedLayers,
        rooms: reconcileRooms(SAMPLE_UTAH_PROJECT),
      },
    };
    dispatch({ type: "LOAD_PROJECT", project: reconciled });
  };

  const handleNewBlank = () => {
    onImportError(null);
    dispatch({ type: "LOAD_PROJECT", project: createBlankProject() });
  };

  const handleExport = () => {
    const json = exportProjectToJson(project);
    const blob = new Blob([json], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `${slugifyProjectName(project.metadata.name)}.subgrade.json`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    try {
      const text = await file.text();
      const result = importProjectFromJson(text);
      if (!result.ok) {
        onImportError(`Failed to import ${file.name}: ${result.error}`);
        return;
      }

      onImportError(null);
      const importedProject = result.document.project;
      const reconciled = {
        ...importedProject,
        proposedLayers: {
          ...importedProject.proposedLayers,
          rooms: reconcileRooms(importedProject),
        },
      };
      dispatch({ type: "LOAD_PROJECT", project: reconciled });
    } catch (err) {
      onImportError(
        `Failed to read ${file.name}: ${err instanceof Error ? err.message : String(err)}`,
      );
    }
  };

  return (
    <div className="project-menu">
      <span
        className={`autosave-pill autosave-${autosaveStatus}`}
        aria-live="polite"
        title="Local IndexedDB Autosave Status"
      >
        {STATUS_LABEL[autosaveStatus]}
      </span>
      <button type="button" className="topbar-btn" onClick={handleNewBlank}>
        New Blank
      </button>
      <button type="button" className="topbar-btn" onClick={handleLoadSample}>
        Load Sample
      </button>
      <button type="button" className="topbar-btn" onClick={handleExport}>
        Export .subgrade.json
      </button>
      <button
        type="button"
        className="topbar-btn topbar-btn-primary"
        onClick={() => fileInputRef.current?.click()}
      >
        Import .subgrade.json
      </button>
      <input
        ref={fileInputRef}
        type="file"
        accept=".json,.subgrade.json,application/json"
        className="sr-only"
        aria-label="Import .subgrade.json file"
        onChange={handleImportFile}
      />
    </div>
  );
}
