import { AlertDialog, Progress } from "radix-ui";
import type { VideoExportState } from "./use-video-export";
import { describeRemainingTime, type ExportProgress } from "./video-export-schedule";

interface VideoExportDialogProps {
  state: VideoExportState;
  onCancel: () => void;
  onDismiss: () => void;
}

const TITLES: Record<VideoExportState["status"], string> = {
  exporting: "Exporting video",
  completed: "Video exported",
  failed: "Export failed",
};

export function VideoExportDialog({ state, onCancel, onDismiss }: VideoExportDialogProps) {
  const isExporting = state.status === "exporting";
  return (
    <AlertDialog.Root open onOpenChange={isExporting ? onCancel : onDismiss}>
      <AlertDialog.Portal>
        <AlertDialog.Overlay className="fixed inset-0 bg-overlay" />
        <AlertDialog.Content
          className="fixed top-1/2 left-1/2 flex w-md max-w-[90vw] -translate-x-1/2 -translate-y-1/2 flex-col gap-4 rounded border border-outline bg-surface-raised p-6 text-content"
          onEscapeKeyDown={(event) => {
            // A stray key must not throw away a long export.
            if (isExporting) {
              event.preventDefault();
            }
          }}
        >
          <AlertDialog.Title className="font-semibold">{TITLES[state.status]}</AlertDialog.Title>
          {state.status === "exporting" && <ExportProgressBar progress={state.progress} />}
          <AlertDialog.Description className="break-words text-content-muted">
            {describeState(state)}
          </AlertDialog.Description>
          <AlertDialog.Cancel className="cursor-pointer self-end rounded border border-outline px-3 py-1.5">
            {isExporting ? "Cancel" : "Close"}
          </AlertDialog.Cancel>
        </AlertDialog.Content>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  );
}

function ExportProgressBar({ progress }: { progress: ExportProgress }) {
  const percentage = calculatePercentage(progress);
  return (
    <div className="flex flex-col gap-2">
      <Progress.Root
        aria-label="Export progress"
        value={percentage}
        className="h-1.5 overflow-hidden rounded-full bg-outline"
      >
        <Progress.Indicator className="h-full bg-accent" style={{ width: `${percentage}%` }} />
      </Progress.Root>
      <p className="tabular-nums">{`${percentage}% · ${describeRemainingTime(progress)}`}</p>
    </div>
  );
}

function calculatePercentage({ completedFrameCount, totalFrameCount }: ExportProgress): number {
  return Math.floor((completedFrameCount * 100) / totalFrameCount);
}

function describeState(state: VideoExportState): string {
  switch (state.status) {
    case "exporting":
      return "You can switch to another tab, but keep this one open.";
    case "completed":
      return `Saved as ${state.fileName}.`;
    case "failed":
      return state.message;
  }
}
