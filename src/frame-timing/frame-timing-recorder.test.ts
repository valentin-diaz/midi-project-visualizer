import { expect, it } from "vitest";
import { FrameTimingRecorder } from "./frame-timing-recorder";

it("reports zeros before the first interval", () => {
  const recorder = new FrameTimingRecorder();
  recorder.recordFrame(1000);

  expect(recorder.summarize()).toEqual({
    frameCount: 0,
    averageFramesPerSecond: 0,
    onTimePercentage: 0,
  });
});

it("counts a missed frame as late", () => {
  const recorder = new FrameTimingRecorder();
  for (const timestampMilliseconds of [0, 16, 32, 48, 80]) {
    recorder.recordFrame(timestampMilliseconds);
  }

  expect(recorder.summarize()).toEqual({
    frameCount: 4,
    averageFramesPerSecond: 50,
    onTimePercentage: 75,
  });
});
