/** Runs a video export and tells its progress and result. The export button and dialog use it. */

import { useEffect, useRef, useState } from "react";
import type { MusicalWork } from "../midi/musical-work";
import type { ProjectSettings } from "../project-settings/project-settings";
import { videoTheme } from "../video/video-theme";
import { chooseVideoFile } from "./choose-video-file";
import { createVideoFileName } from "./create-video-file-name";
import { type RunningVideoExport, startVideoExport } from "./start-video-export";
import type { VideoExportResult } from "./video-export-messages";
import { countVideoFrames, type ExportProgress } from "./video-export-schedule";
import { videoExportSettings } from "./video-export-settings";

export type VideoExportState =
  | { status: "exporting"; progress: ExportProgress }
  | { status: "completed"; fileName: string }
  | { status: "failed"; message: string };

const FAILURE_MESSAGE = "Something went wrong and no video was saved. Try again.";
const DISK_FULL_MESSAGE = "There is not enough disk space, so no video was saved.";

export function useVideoExport() {
  /** Null while there is nothing to show. */
  const [state, setState] = useState<VideoExportState | null>(null);
  const runningExportRef = useRef<RunningVideoExport | null>(null);
  const hasStartedRef = useRef(false);
  const isExporting = state?.status === "exporting";

  useEffect(() => {
    if (!isExporting) {
      return;
    }
    function askBeforeLeaving(event: BeforeUnloadEvent) {
      event.preventDefault();
    }
    window.addEventListener("beforeunload", askBeforeLeaving);
    return () => window.removeEventListener("beforeunload", askBeforeLeaving);
  }, [isExporting]);

  async function start(work: MusicalWork, settings: ProjectSettings, projectName: string) {
    // The button stays clickable while "Save as" is open, for example on a double click.
    if (hasStartedRef.current) {
      return;
    }
    hasStartedRef.current = true;
    try {
      const outputFile = await chooseVideoFile(createVideoFileName(projectName));
      if (!outputFile) {
        return;
      }
      const totalFrameCount = countVideoFrames(
        work.durationSeconds,
        videoExportSettings.framesPerSecond,
      );
      const startedAtMilliseconds = performance.now();
      const showProgress = (completedFrameCount: number) => {
        const elapsedMilliseconds = performance.now() - startedAtMilliseconds;
        setState({
          status: "exporting",
          progress: { completedFrameCount, totalFrameCount, elapsedMilliseconds },
        });
      };
      showProgress(0);
      const runningExport = startVideoExport(
        { work, settings, theme: videoTheme, outputFile },
        showProgress,
      );
      runningExportRef.current = runningExport;
      setState(describeResult(await runningExport.result, outputFile.name));
    } catch (error) {
      console.error(error);
      setState({ status: "failed", message: FAILURE_MESSAGE });
    } finally {
      hasStartedRef.current = false;
      runningExportRef.current = null;
    }
  }

  return {
    state,
    start,
    cancel: () => runningExportRef.current?.cancel(),
    dismiss: () => setState(null),
  };
}

function describeResult(result: VideoExportResult, fileName: string): VideoExportState | null {
  switch (result) {
    case "completed":
      return { status: "completed", fileName };
    case "canceled":
      return null;
    case "disk-full":
      return { status: "failed", message: DISK_FULL_MESSAGE };
    case "failed":
      return { status: "failed", message: FAILURE_MESSAGE };
  }
}
