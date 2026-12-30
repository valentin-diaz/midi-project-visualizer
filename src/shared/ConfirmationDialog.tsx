/** The dialog that asks before something that can't be undone, such as deleting a project. */

import { AlertDialog } from "radix-ui";
import { AlertDialogWindow } from "./AlertDialogWindow";

interface ConfirmationDialogProps {
  title: string;
  description: string;
  /** The text of the button that goes ahead. */
  confirmLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
}

/** It is open while it is on the screen: whoever shows it takes it away after either answer. */
export function ConfirmationDialog({
  title,
  description,
  confirmLabel,
  onConfirm,
  onCancel,
}: ConfirmationDialogProps) {
  return (
    <AlertDialog.Root open onOpenChange={onCancel}>
      <AlertDialogWindow>
        <AlertDialog.Title className="font-semibold">{title}</AlertDialog.Title>
        <AlertDialog.Description className="break-words text-content-muted">
          {description}
        </AlertDialog.Description>
        <div className="flex justify-end gap-2">
          <AlertDialog.Cancel className="cursor-pointer rounded border border-outline px-3 py-1.5">
            Cancel
          </AlertDialog.Cancel>
          {/* Not an AlertDialog.Action, which would also call onCancel. */}
          <button
            type="button"
            className="cursor-pointer rounded bg-accent px-3 py-1.5 font-medium text-accent-content"
            onClick={onConfirm}
          >
            {confirmLabel}
          </button>
        </div>
      </AlertDialogWindow>
    </AlertDialog.Root>
  );
}
