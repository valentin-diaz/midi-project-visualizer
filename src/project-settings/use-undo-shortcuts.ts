import { useEffect } from "react";
import { isTypingText } from "../shared/focused-control";
import type { ProjectSettingsEditor } from "./project-settings-editor";

/** Ctrl+Z undoes; Ctrl+Shift+Z and Ctrl+Y redo. On a Mac, with Command. */
export function useUndoShortcuts(editor: ProjectSettingsEditor, isEnabled: boolean) {
  useEffect(() => {
    if (!isEnabled) {
      return;
    }

    function runShortcut(event: KeyboardEvent): boolean {
      switch (event.key.toLowerCase()) {
        case "z":
          if (event.shiftKey) {
            editor.redo();
          } else {
            editor.undo();
          }
          return true;
        case "y":
          editor.redo();
          return true;
        default:
          return false;
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      const hasCommandKey = (event.ctrlKey || event.metaKey) && !event.altKey;
      // In a text field, the browser undoes the text.
      if (hasCommandKey && !isTypingText(event.target) && runShortcut(event)) {
        event.preventDefault();
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [editor, isEnabled]);
}
