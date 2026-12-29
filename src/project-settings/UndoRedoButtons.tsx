import type { ProjectSettingsEditor } from "./project-settings-editor";
import { useUndoAvailability } from "./use-project-settings";

// The border adds 2 px: with less padding, they are as tall as the other buttons of the header.
const BUTTON_CLASSES =
  "cursor-pointer rounded border border-outline px-3 py-1.25 disabled:cursor-not-allowed disabled:opacity-50";

export function UndoRedoButtons({ editor }: { editor: ProjectSettingsEditor }) {
  const { canUndo, canRedo } = useUndoAvailability(editor);
  return (
    <>
      <button
        type="button"
        className={BUTTON_CLASSES}
        disabled={!canUndo}
        onClick={() => editor.undo()}
      >
        Undo
      </button>
      <button
        type="button"
        className={BUTTON_CLASSES}
        disabled={!canRedo}
        onClick={() => editor.redo()}
      >
        Redo
      </button>
    </>
  );
}
