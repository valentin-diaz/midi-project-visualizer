import type {
  MessageFromExportWorker,
  MessageToExportWorker,
  VideoExportRequest,
  VideoExportResult,
} from "./video-export-messages";
import { writeVideoFile } from "./write-video-file";

const cancelController = new AbortController();

function sendToPage(message: MessageFromExportWorker) {
  self.postMessage(message);
}

async function runExport(request: VideoExportRequest): Promise<VideoExportResult> {
  try {
    await writeVideoFile(request, {
      cancelSignal: cancelController.signal,
      onProgress: (completedFrameCount) => sendToPage({ type: "progress", completedFrameCount }),
    });
    return "completed";
  } catch (error) {
    if (cancelController.signal.aborted) {
      return "canceled";
    }
    // The screen shows a short explanation; the console keeps the technical cause.
    console.error(error);
    const isDiskFull = error instanceof Error && error.name === "QuotaExceededError";
    return isDiskFull ? "disk-full" : "failed";
  }
}

self.addEventListener("message", async ({ data }: MessageEvent<MessageToExportWorker>) => {
  if (data.type === "cancel") {
    cancelController.abort();
    return;
  }
  sendToPage({ type: "finished", result: await runExport(data.request) });
});
