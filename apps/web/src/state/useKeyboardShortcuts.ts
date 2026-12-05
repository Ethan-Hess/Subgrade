import { useEffect } from "react";
import type { CadTool, EditorAction, SelectedEntityRef } from "./editorReducer.js";

export interface KeyboardShortcutEventLike {
  key: string;
  ctrlKey: boolean;
  metaKey: boolean;
  shiftKey: boolean;
  altKey: boolean;
  target: {
    tagName?: string;
    isContentEditable?: boolean;
  } | null;
}

export interface KeyboardShortcutContext {
  selectedEntity: SelectedEntityRef;
  activeTool: CadTool;
}

export interface ResolvedShortcutResult {
  actions: EditorAction[];
  cancelDraft?: boolean;
  preventDefault: boolean;
}

const TOOL_KEY_MAP: Record<string, CadTool> = {
  v: "select",
  w: "framed_wall",
  f: "foundation",
  d: "opening",
  b: "bath_fixture",
  m: "measure",
  h: "pan",
};

function isFormInputTarget(
  target: KeyboardShortcutEventLike["target"],
): boolean {
  if (!target) {
    return false;
  }
  if (target.isContentEditable) {
    return true;
  }
  const tag = target.tagName?.toUpperCase();
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT";
}

/**
 * Pure shortcut resolver that maps a keyboard event + editor state into
 * reducer actions without mutating DOM or state.
 */
export function resolveKeyboardShortcut(
  event: KeyboardShortcutEventLike,
  context: KeyboardShortcutContext,
): ResolvedShortcutResult {
  if (isFormInputTarget(event.target)) {
    return { actions: [], preventDefault: false };
  }

  const lowerKey = event.key.toLowerCase();

  if (event.key === "Escape") {
    const actions: EditorAction[] = [];
    if (context.activeTool !== "select") {
      actions.push({ type: "SET_TOOL", tool: "select" });
    }
    if (context.selectedEntity !== null) {
      actions.push({ type: "SELECT_ENTITY", entity: null });
    }
    return {
      actions,
      cancelDraft: true,
      preventDefault: true,
    };
  }

  const hasPrimaryModifier = event.metaKey || event.ctrlKey;

  if (hasPrimaryModifier && !event.altKey) {
    if (lowerKey === "z" && event.shiftKey) {
      return { actions: [{ type: "REDO" }], preventDefault: true };
    }
    if (lowerKey === "z" && !event.shiftKey) {
      return { actions: [{ type: "UNDO" }], preventDefault: true };
    }
    if (event.ctrlKey && !event.metaKey && lowerKey === "y" && !event.shiftKey) {
      return { actions: [{ type: "REDO" }], preventDefault: true };
    }
    return { actions: [], preventDefault: false };
  }

  if (event.altKey) {
    return { actions: [], preventDefault: false };
  }

  if (event.key === "Delete" || event.key === "Backspace") {
    if (!context.selectedEntity) {
      return { actions: [], preventDefault: false };
    }
    return {
      actions: [{ type: "DELETE_ENTITY", target: context.selectedEntity }],
      preventDefault: true,
    };
  }

  if (lowerKey === "r") {
    if (
      context.selectedEntity?.kind === "bath_fixture" ||
      context.selectedEntity?.kind === "opening"
    ) {
      return {
        actions: [{ type: "ROTATE_SELECTED" }],
        preventDefault: true,
      };
    }
    return { actions: [], preventDefault: false };
  }

  const mappedTool = TOOL_KEY_MAP[lowerKey];
  if (mappedTool) {
    return {
      actions: [{ type: "SET_TOOL", tool: mappedTool }],
      preventDefault: true,
    };
  }

  return { actions: [], preventDefault: false };
}

export interface UseKeyboardShortcutsOptions {
  dispatch: (action: EditorAction) => void;
  selectedEntity: SelectedEntityRef;
  activeTool: CadTool;
  onCancelDraft?: () => void;
  onOpenCommandPalette?: () => void;
  onToggleHelp?: () => void;
  enabled?: boolean;
}

/**
 * Registers global CAD keyboard shortcuts on `window` while respecting form input focus.
 */
export function useKeyboardShortcuts({
  dispatch,
  selectedEntity,
  activeTool,
  onCancelDraft,
  onOpenCommandPalette,
  onToggleHelp,
  enabled = true,
}: UseKeyboardShortcutsOptions): void {
  useEffect(() => {
    if (!enabled) {
      return;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        onOpenCommandPalette?.();
        return;
      }

      const target =
        event.target && typeof event.target === "object"
          ? (event.target as { tagName?: string; isContentEditable?: boolean })
          : null;

      if (
        event.key === "?" &&
        !event.metaKey &&
        !event.ctrlKey &&
        !isFormInputTarget(target)
      ) {
        event.preventDefault();
        onToggleHelp?.();
        return;
      }

      const resolved = resolveKeyboardShortcut(
        {
          key: event.key,
          ctrlKey: event.ctrlKey,
          metaKey: event.metaKey,
          shiftKey: event.shiftKey,
          altKey: event.altKey,
          target,
        },
        { selectedEntity, activeTool },
      );

      if (resolved.preventDefault) {
        event.preventDefault();
      }
      if (resolved.cancelDraft && onCancelDraft) {
        onCancelDraft();
      }
      for (const action of resolved.actions) {
        dispatch(action);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [
    activeTool,
    dispatch,
    enabled,
    onCancelDraft,
    onOpenCommandPalette,
    onToggleHelp,
    selectedEntity,
  ]);
}
