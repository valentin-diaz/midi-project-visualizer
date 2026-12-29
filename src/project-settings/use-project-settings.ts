import { useStore } from "zustand";
import type { ProjectSettings } from "./project-settings";
import type { ProjectSettingsEditor } from "./project-settings-editor";

export function useProjectSettings(editor: ProjectSettingsEditor): ProjectSettings {
  return useStore(editor.store);
}

export function useUndoAvailability(editor: ProjectSettingsEditor) {
  // zundo reuses its lists when it undoes, so React would not notice a change in the list itself.
  const canUndo = useStore(editor.store.temporal, (history) => history.pastStates.length > 0);
  const canRedo = useStore(editor.store.temporal, (history) => history.futureStates.length > 0);
  return { canUndo, canRedo };
}
