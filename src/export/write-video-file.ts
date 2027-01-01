/** Draws and encodes the whole video into the chosen file. The export worker uses it. */

import {
  CanvasSource,
  Mp4OutputFormat,
  Output,
  Quality,
  StreamTarget,
  type StreamTargetChunk,
} from "mediabunny";
import { computeTrackStyles } from "../project-settings/compute-track-styles";
import { createNoteTimeline } from "../video/piano-roll-layout";
import { createPianoRollRenderer, createPianoRollScene } from "../video/piano-roll-renderer";
import type { VideoExportRequest } from "./video-export-messages";
import { countVideoFrames } from "./video-export-schedule";
import { videoExportSettings } from "./video-export-settings";

const FRAMES_BETWEEN_PROGRESS_REPORTS = 30;

interface WriteVideoFileOptions {
  onProgress: (completedFrameCount: number) => void;
  cancelSignal: AbortSignal;
}

/**
 * Writes the whole video, or nothing. The browser keeps what is written in a
 * temporary file and only replaces the chosen one when the stream is closed.
 */
export async function writeVideoFile(request: VideoExportRequest, options: WriteVideoFileOptions) {
  const fileStream = await request.outputFile.createWritable();
  try {
    await encodeVideo(request, fileStream, options);
    options.cancelSignal.throwIfAborted();
    await fileStream.close();
  } catch (error) {
    // Discards the temporary file. It fails when the stream is already broken, which is fine.
    await fileStream.abort().catch(() => {});
    throw error;
  }
}

async function encodeVideo(
  { work, settings, theme }: VideoExportRequest,
  fileStream: FileSystemWritableFileStream,
  { onProgress, cancelSignal }: WriteVideoFileOptions,
) {
  const { codec, width, height, framesPerSecond, bitsPerSecond } = videoExportSettings;
  const totalFrameCount = countVideoFrames(work.durationSeconds, framesPerSecond);
  const scene = createPianoRollScene(createNoteTimeline(work), computeTrackStyles(settings));

  const canvas = new OffscreenCanvas(width, height);
  let hasLostGraphicsCard = false;
  canvas.addEventListener("webglcontextlost", () => {
    hasLostGraphicsCard = true;
  });
  const renderer = await createPianoRollRenderer(canvas, theme);
  const output = new Output({
    // Fast start would keep the whole video in memory until the end.
    format: new Mp4OutputFormat({ fastStart: false }),
    target: new StreamTarget(createStreamThatNeverClosesTheFile(fileStream), { chunked: true }),
  });

  try {
    renderer.resize(width, height);
    const canvasSource = new CanvasSource(canvas, {
      codec,
      quality: new Quality({ bitrate: bitsPerSecond }),
    });
    output.addVideoTrack(canvasSource, { frameRate: framesPerSecond });
    await output.start();

    for (let frameIndex = 0; frameIndex < totalFrameCount; frameIndex += 1) {
      const timeSeconds = frameIndex / framesPerSecond;
      renderer.renderFrame(scene, timeSeconds);
      // Must capture right after drawing: the browser clears the canvas once this task ends.
      await canvasSource.add(timeSeconds, 1 / framesPerSecond);

      const completedFrameCount = frameIndex + 1;
      if (
        completedFrameCount % FRAMES_BETWEEN_PROGRESS_REPORTS === 0 ||
        completedFrameCount === totalFrameCount
      ) {
        onProgress(completedFrameCount);
        await letPendingMessagesArrive();
        cancelSignal.throwIfAborted();
        if (hasLostGraphicsCard) {
          throw new Error("The graphics card stopped drawing during the export.");
        }
      }
    }
    await output.finalize();
  } catch (error) {
    await output.cancel();
    throw error;
  } finally {
    renderer.destroy();
  }
}

/**
 * Mediabunny closes its stream even when the export is canceled, and closing the
 * real file would save the partial video over the chosen file. This stream
 * forwards the writes and leaves that decision to writeVideoFile.
 */
function createStreamThatNeverClosesTheFile(
  fileStream: FileSystemWritableFileStream,
): WritableStream<StreamTargetChunk> {
  return new WritableStream({
    write: (chunk) => fileStream.write(chunk),
  });
}

/** Awaiting a promise is not enough for a "cancel" message to be handled; a timer is. */
function letPendingMessagesArrive(): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, 0);
  });
}
