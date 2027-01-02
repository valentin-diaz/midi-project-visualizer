import { useEffect } from "react";
import { isTypingText } from "../shared/focused-control";
import type { ProjectSettingsEditor } from "./project-settings-editor";

/**
 * Ctrl+Z undoes; Ctrl+Shift+Z and Ctrl+Y redo. On a Mac, with Command. While they are not
 * enabled, the keys do nothing: left to the browser, they would undo the last field written,
 * even without the focus.
 */
export function useUndoShortcuts(editor: ProjectSettingsEditor, isEnabled: boolean) {
  useEffect(() => {
    function runShortcut(key: string, isShiftPressed: boolean) {
      if (key === "z" && !isShiftPressed) {
        editor.undo();
      } else {
        editor.redo();
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      const hasCommandKey = (event.ctrlKey || event.metaKey) && !event.altKey;
      const key = event.key.toLowerCase();
      // In a text field, the browser undoes the text.
      if (!hasCommandKey || isTypingText(event.target) || !["z", "y"].includes(key)) {
        return;
      }
      event.preventDefault();
      if (isEnabled) {
        runShortcut(key, event.shiftKey);
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [editor, isEnabled]);
}
