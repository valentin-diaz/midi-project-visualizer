/** One project of the project list, with what can be done with it. */

import { useState } from "react";
import type { StoredProject } from "../../project-storage/project-database";
import { describeWorkSize } from "../../shared/describe-work-size";
import { NameInput } from "../../shared/NameInput";

const BUTTON_CLASSES = "shrink-0 cursor-pointer rounded border border-outline px-3 py-1";

const changeDateFormat = new Intl.DateTimeFormat("en", { dateStyle: "medium", timeStyle: "short" });

interface ProjectRowProps {
  project: StoredProject;
  onOpen: () => void;
  /** Tells whether the project was renamed. */
  onRename: (newName: string) => Promise<boolean>;
  onDelete: () => void;
}

export function ProjectRow({ project, onOpen, onRename, onDelete }: ProjectRowProps) {
  const { name, trackCount, durationSeconds, lastChangedAt } = project;
  const [failedRenameCount, setFailedRenameCount] = useState(0);

  async function handleRename(newName: string) {
    if (newName !== name && !(await onRename(newName))) {
      setFailedRenameCount((count) => count + 1);
    }
  }

  return (
    <li className="flex items-center gap-2 border-t border-outline px-3 py-2">
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex">
          <NameInput
            // A new key brings back the real name after a failure.
            key={failedRenameCount}
            name={name}
            nameWhenEmpty={name}
            onRename={handleRename}
          />
        </div>
        <p className="truncate px-1.5 text-content-muted text-sm">
          {`${describeWorkSize(trackCount, durationSeconds)} · Changed ${changeDateFormat.format(lastChangedAt)}`}
        </p>
      </div>
      <button type="button" aria-label={`Open ${name}`} className={BUTTON_CLASSES} onClick={onOpen}>
        Open
      </button>
      <button
        type="button"
        aria-label={`Delete ${name}`}
        className={BUTTON_CLASSES}
        onClick={onDelete}
      >
        Delete
      </button>
    </li>
  );
}
