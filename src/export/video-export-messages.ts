import type { MusicalWork } from "../midi/musical-work";
import type { VideoTheme } from "../video/video-theme";

/** Everything the worker needs. It must be data that the browser can copy between threads. */
export interface VideoExportRequest {
  work: MusicalWork;
  theme: VideoTheme;
  outputFile: FileSystemFileHandle;
}

export type VideoExportResult = "completed" | "canceled" | "disk-full" | "failed";

export type MessageToExportWorker =
  { type: "start"; request: VideoExportRequest } | { type: "cancel" };

export type MessageFromExportWorker =
  | { type: "progress"; completedFrameCount: number }
  | { type: "finished"; result: VideoExportResult };
