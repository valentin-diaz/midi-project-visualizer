export interface FrameTimingSummary {
  frameCount: number;
  averageFramesPerSecond: number;
  onTimePercentage: number;
}

/**
 * At 60 frames per second a frame lasts 16.7 ms, and missing one takes 33.3 ms.
 * The margin accepts normal variation and still detects every missed frame.
 */
const LONGEST_ON_TIME_FRAME_MILLISECONDS = 20;

export class FrameTimingRecorder {
  #previousTimestampMilliseconds: number | null = null;
  #frameCount = 0;
  #onTimeFrameCount = 0;
  #totalMilliseconds = 0;

  recordFrame(timestampMilliseconds: number) {
    if (this.#previousTimestampMilliseconds !== null) {
      const frameMilliseconds = timestampMilliseconds - this.#previousTimestampMilliseconds;
      this.#frameCount += 1;
      this.#totalMilliseconds += frameMilliseconds;
      if (frameMilliseconds <= LONGEST_ON_TIME_FRAME_MILLISECONDS) {
        this.#onTimeFrameCount += 1;
      }
    }
    this.#previousTimestampMilliseconds = timestampMilliseconds;
  }

  summarize(): FrameTimingSummary {
    if (this.#frameCount === 0) {
      return { frameCount: 0, averageFramesPerSecond: 0, onTimePercentage: 0 };
    }
    return {
      frameCount: this.#frameCount,
      averageFramesPerSecond: (this.#frameCount * 1000) / this.#totalMilliseconds,
      onTimePercentage: (this.#onTimeFrameCount * 100) / this.#frameCount,
    };
  }
}
