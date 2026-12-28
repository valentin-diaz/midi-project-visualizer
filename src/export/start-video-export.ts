import type {
  MessageFromExportWorker,
  MessageToExportWorker,
  VideoExportRequest,
  VideoExportResult,
} from "./video-export-messages";

export interface RunningVideoExport {
  /** Never rejects: a failure is also a result. */
  result: Promise<VideoExportResult>;
  cancel: () => void;
}

export function startVideoExport(
  request: VideoExportRequest,
  onProgress: (completedFrameCount: number) => void,
): RunningVideoExport {
  const worker = new Worker(new URL("./video-export-worker.ts", import.meta.url), {
    type: "module",
  });

  function sendToWorker(message: MessageToExportWorker) {
    worker.postMessage(message);
  }

  async function waitForResult(): Promise<VideoExportResult> {
    const result = await new Promise<VideoExportResult>((resolve) => {
      worker.addEventListener("message", ({ data }: MessageEvent<MessageFromExportWorker>) => {
        if (data.type === "progress") {
          onProgress(data.completedFrameCount);
        } else {
          resolve(data.result);
        }
      });
      // Fires when the worker could not even load.
      worker.addEventListener("error", () => resolve("failed"));
    });
    worker.terminate();
    if (result !== "completed") {
      await removeFileIfEmpty(request.outputFile);
    }
    return result;
  }

  const result = waitForResult();
  sendToWorker({ type: "start", request });
  return { result, cancel: () => sendToWorker({ type: "cancel" }) };
}

/**
 * Choosing a new name creates an empty file right away, so an export without a
 * video must remove it. A file with content is a previous video and is kept.
 */
async function removeFileIfEmpty(fileHandle: FileSystemFileHandle) {
  try {
    const file = await fileHandle.getFile();
    if (file.size === 0) {
      await (fileHandle as FileSystemFileHandle & { remove: () => Promise<void> }).remove();
    }
  } catch {
    // An empty file left behind is harmless, and there is nothing else to try.
  }
}
