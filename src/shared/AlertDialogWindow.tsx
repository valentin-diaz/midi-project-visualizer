import { AlertDialog } from "radix-ui";
import type { ComponentProps } from "react";

type AlertDialogWindowProps = Pick<
  ComponentProps<typeof AlertDialog.Content>,
  "children" | "onEscapeKeyDown"
>;

/** The look shared by every dialog that covers the app. Goes inside an AlertDialog.Root. */
export function AlertDialogWindow({ children, onEscapeKeyDown }: AlertDialogWindowProps) {
  return (
    <AlertDialog.Portal>
      <AlertDialog.Overlay className="fixed inset-0 bg-overlay" />
      <AlertDialog.Content
        className="fixed top-1/2 left-1/2 flex w-md max-w-[90vw] -translate-x-1/2 -translate-y-1/2 flex-col gap-4 rounded border border-outline bg-surface-raised p-6 text-content"
        onEscapeKeyDown={onEscapeKeyDown}
      >
        {children}
      </AlertDialog.Content>
    </AlertDialog.Portal>
  );
}
