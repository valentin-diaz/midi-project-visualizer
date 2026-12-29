import type { MusicalWork } from "../midi/musical-work";
import type { ProjectSettings } from "../project-settings/project-settings";
import type { VideoTheme } from "../video/video-theme";

/** Everything the worker needs. It must be data that the browser can copy between threads. */
export interface VideoExportRequest {
  work: MusicalWork;
  settings: ProjectSettings;
  theme: VideoTheme;
  outputFile: FileSystemFileHandle;
}

export type VideoExportResult = "completed" | "canceled" | "disk-full" | "failed";

export type MessageToExportWorker =
  { type: "start"; request: VideoExportRequest } | { type: "cancel" };

export type MessageFromExportWorker =
  | { type: "progress"; completedFrameCount: number }
  | { type: "finished"; result: VideoExportResult };
