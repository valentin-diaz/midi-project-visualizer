/** Tells in the header whether the changes to the open project are already saved. */

import { useSyncExternalStore } from "react";
import type { ProjectAutosave } from "./project-autosave";

/** Shows nothing after a failure: SaveFailureNotice explains it. */
export function SaveStatusIndicator({ autosave }: { autosave: ProjectAutosave }) {
  const hasUnsavedChanges = useSyncExternalStore(
    autosave.subscribeToStatus,
    autosave.hasUnsavedChanges,
  );
  const failure = useSyncExternalStore(autosave.subscribeToStatus, autosave.getFailure);

  if (failure) {
    return null;
  }
  return (
    // The fixed width keeps the icon still when the text changes.
    <p className="flex w-20 items-center gap-1.5 text-content-muted">
      <SaveIcon />
      {hasUnsavedChanges ? "Saving" : "Saved"}
    </p>
  );
}

function SaveIcon() {
  return (
    <svg
      aria-hidden="true"
      className="size-4 shrink-0"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinejoin="round"
    >
      <path d="M4 4h12l4 4v12H4z" />
      <path d="M8 4v5h7V4" />
      <path d="M7 20v-7h10v7" />
    </svg>
  );
}
