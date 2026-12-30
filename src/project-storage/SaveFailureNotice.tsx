/** Tells that the open project could not be saved, and lets the user try again. */

import { useSyncExternalStore } from "react";
import type { ProjectAutosave } from "./project-autosave";
import type { SaveFailure } from "./save-failure";

const MESSAGES: Record<SaveFailure, string> = {
  "storage-full":
    "There is no space left, so your last changes are not saved. Free up disk space, or delete projects from another tab.",
  unknown: "Something went wrong, so your last changes are not saved.",
};

/** Shows nothing while the project is being saved well. */
export function SaveFailureNotice({ autosave }: { autosave: ProjectAutosave }) {
  const failure = useSyncExternalStore(autosave.subscribeToFailure, autosave.getFailure);

  if (!failure) {
    return null;
  }
  return (
    <div
      role="alert"
      className="flex items-center justify-between gap-4 bg-danger-surface px-4 py-2 text-danger-content"
    >
      <p>{MESSAGES[failure]}</p>
      <button
        type="button"
        className="shrink-0 cursor-pointer font-medium underline"
        onClick={() => autosave.saveNow()}
      >
        Try again
      </button>
    </div>
  );
}
