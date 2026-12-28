/** Absorbs rounding errors, so that a work of exactly 10 seconds doesn't get an extra frame. */
const FRAME_COUNT_TOLERANCE = 1e-6;

/** Early speed says little: the encoder is still warming up. */
const SHORTEST_RELIABLE_MILLISECONDS = 2000;

const MILLISECONDS_PER_MINUTE = 60_000;

/** Rounds up, so that the end of the last note is never cut. */
export function countVideoFrames(durationSeconds: number, framesPerSecond: number): number {
  return Math.max(Math.ceil(durationSeconds * framesPerSecond - FRAME_COUNT_TOLERANCE), 1);
}

export interface ExportProgress {
  completedFrameCount: number;
  totalFrameCount: number;
  elapsedMilliseconds: number;
}

/** Assumes that the remaining frames take as long as the completed ones, on average. */
export function describeRemainingTime({
  completedFrameCount,
  totalFrameCount,
  elapsedMilliseconds,
}: ExportProgress): string {
  if (completedFrameCount >= totalFrameCount) {
    return "finishing";
  }
  if (completedFrameCount === 0 || elapsedMilliseconds < SHORTEST_RELIABLE_MILLISECONDS) {
    return "estimating time left";
  }
  const remainingFrameCount = totalFrameCount - completedFrameCount;
  const remainingMilliseconds = (elapsedMilliseconds * remainingFrameCount) / completedFrameCount;
  if (remainingMilliseconds < MILLISECONDS_PER_MINUTE) {
    return "less than a minute left";
  }
  return `about ${Math.round(remainingMilliseconds / MILLISECONDS_PER_MINUTE)} min left`;
}
