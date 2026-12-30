/**
 * Saves the open project when its tab is hidden or closed, without waiting for the
 * usual delay. The project screen uses it.
 */

import { useEffect } from "react";
import type { ProjectAutosave } from "./project-autosave";

export function useSaveBeforeLeaving(autosave: ProjectAutosave) {
  useEffect(() => {
    function saveWhenHidden() {
      if (document.visibilityState === "hidden") {
        void autosave.saveNow();
      }
    }

    function saveBeforeClosing(event: BeforeUnloadEvent) {
      void autosave.saveNow();
      // The browser can't wait for this save, but it can ask when the last one failed.
      if (autosave.getFailure()) {
        event.preventDefault();
      }
    }

    document.addEventListener("visibilitychange", saveWhenHidden);
    window.addEventListener("beforeunload", saveBeforeClosing);
    return () => {
      document.removeEventListener("visibilitychange", saveWhenHidden);
      window.removeEventListener("beforeunload", saveBeforeClosing);
    };
  }, [autosave]);
}
