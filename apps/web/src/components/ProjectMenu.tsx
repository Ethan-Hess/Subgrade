import { useRef, useState } from "react";
import { reconcileRooms, type BasementProject } from "@subgrade/geometry";
import {
  createBlankProject,
  exportProjectToJson,
  importProjectFromJson,
  slugifyProjectName,
} from "../persistence/projectStorage.js";
import type { AutosaveStatus } from "../persistence/useAutosave.js";
import { buildSampleUtahProject } from "../presets/projectTemplates.js";
import type { EditorAction } from "../state/editorReducer.js";
import {
  Button,
  Divider,
  IconChevronDown,
  IconDownload,
  IconFolder,
  IconPlus,
  IconUpload,
  ListRowButton,
  Popover,
  useToast,
} from "../ui/index.js";

interface ProjectMenuProps {
  project: BasementProject;
  autosaveStatus: AutosaveStatus;
  dispatch: (action: EditorAction) => void;
  onImportError: (message: string | null) => void;
  onOpenTemplates: () => void;
}

const STATUS_LABEL: Record<AutosaveStatus, string> = {
  idle: "Ready",
  saving: "Saving…",
  saved: "Saved",
  error: "Save error",
};

export function triggerProjectJsonExport(project: BasementProject): string {
  const filename = `${slugifyProjectName(project.metadata.name)}.subgrade.json`;
  const json = exportProjectToJson(project);
  const blob = new Blob([json], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
  return filename;
}

export function ProjectMenu({
  project,
  autosaveStatus,
  dispatch,
  onImportError,
  onOpenTemplates,
}: ProjectMenuProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const { pushToast } = useToast();

  const handleLoadSample = () => {
    onImportError(null);
    dispatch({ type: "LOAD_PROJECT", project: buildSampleUtahProject() });
    setMenuOpen(false);
    pushToast({
      title: "Loaded Sample Utah Basement",
      description: "Includes bedroom, bath, utility soffits & MEP stubs.",
      tone: "info",
    });
  };

  const handleNewBlank = () => {
    onImportError(null);
    dispatch({ type: "LOAD_PROJECT", project: createBlankProject() });
    setMenuOpen(false);
    pushToast({
      title: "Started Blank Canvas",
      description: "Trace foundation or framed walls to resolve rooms.",
      tone: "info",
    });
  };

  const handleExport = () => {
    const filename = triggerProjectJsonExport(project);
    setMenuOpen(false);
    pushToast({
      title: "Exported Project",
      description: filename,
      tone: "pass",
    });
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
      setMenuOpen(false);
      pushToast({
        title: "Imported Project",
        description: file.name,
        tone: "pass",
      });
    } catch (err) {
      onImportError(
        `Failed to read ${file.name}: ${err instanceof Error ? err.message : String(err)}`,
      );
    }
  };

  return (
    <div className="project-menu" data-sg-component="project-menu">
      <span
        className={`autosave-pill autosave-${autosaveStatus}`}
        aria-live="polite"
        title="Local IndexedDB Autosave Status"
      >
        {STATUS_LABEL[autosaveStatus]}
      </span>

      <Popover
        open={menuOpen}
        onClose={() => setMenuOpen(false)}
        align="right"
        ariaLabel="Project Actions"
        anchor={
          <Button
            variant="secondary"
            size="sm"
            aria-expanded={menuOpen}
            aria-haspopup="dialog"
            onClick={() => setMenuOpen((o) => !o)}
          >
            <IconFolder />
            <span>Project</span>
            <IconChevronDown />
          </Button>
        }
      >
        <div className="project-menu-dropdown">
          <span className="project-menu-section-title">Start &amp; Templates</span>
          <ListRowButton
            className="project-menu-item"
            onClick={() => {
              setMenuOpen(false);
              onOpenTemplates();
            }}
          >
            <span className="project-menu-item-main">
              <IconPlus />
              <span>New Project Wizard…</span>
            </span>
          </ListRowButton>
          <ListRowButton className="project-menu-item" onClick={handleNewBlank}>
            <span className="project-menu-item-main">
              <span>New Blank</span>
            </span>
          </ListRowButton>
          <ListRowButton className="project-menu-item" onClick={handleLoadSample}>
            <span className="project-menu-item-main">
              <span>Load Sample</span>
            </span>
          </ListRowButton>

          <Divider />
          <span className="project-menu-section-title">Portable Files</span>
          <ListRowButton className="project-menu-item" onClick={handleExport}>
            <span className="project-menu-item-main">
              <IconDownload />
              <span>Export .subgrade.json</span>
            </span>
          </ListRowButton>
          <ListRowButton
            className="project-menu-item"
            onClick={() => fileInputRef.current?.click()}
          >
            <span className="project-menu-item-main">
              <IconUpload />
              <span>Import .subgrade.json</span>
            </span>
          </ListRowButton>
        </div>
      </Popover>

      {/* sg-ui-allow-raw: visually hidden native file picker */}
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
