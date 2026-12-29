import { AlertDialog } from "radix-ui";
import { AlertDialogWindow } from "../shared/AlertDialogWindow";

interface ReplaceWorkDialogProps {
  /** The file that would replace the current work. */
  fileName: string;
  onReplace: () => void;
  /** Called after either answer. */
  onClose: () => void;
}

export function ReplaceWorkDialog({ fileName, onReplace, onClose }: ReplaceWorkDialogProps) {
  return (
    <AlertDialog.Root open onOpenChange={onClose}>
      <AlertDialogWindow>
        <AlertDialog.Title className="font-semibold">Replace the current work?</AlertDialog.Title>
        <AlertDialog.Description className="break-words text-content-muted">
          {`Importing ${fileName} discards the changes you made to the current tracks.`}
        </AlertDialog.Description>
        <div className="flex justify-end gap-2">
          <AlertDialog.Cancel className="cursor-pointer rounded border border-outline px-3 py-1.5">
            Cancel
          </AlertDialog.Cancel>
          <AlertDialog.Action
            className="cursor-pointer rounded bg-accent px-3 py-1.5 font-medium text-accent-content"
            onClick={onReplace}
          >
            Replace
          </AlertDialog.Action>
        </div>
      </AlertDialogWindow>
    </AlertDialog.Root>
  );
}
