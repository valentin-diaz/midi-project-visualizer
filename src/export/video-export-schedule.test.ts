import { describe, expect, it } from "vitest";
import { countVideoFrames, describeRemainingTime } from "./video-export-schedule";

describe("countVideoFrames", () => {
  it("covers a whole number of seconds exactly", () => {
    expect(countVideoFrames(10, 60)).toBe(600);
  });

  it("rounds up when the last note ends between two frames", () => {
    expect(countVideoFrames(10.001, 60)).toBe(601);
  });

  it("ignores rounding errors in the duration", () => {
    expect(countVideoFrames(0.1 + 0.2, 10)).toBe(3);
  });

  it("gives at least one frame", () => {
    expect(countVideoFrames(0, 60)).toBe(1);
  });
});

describe("describeRemainingTime", () => {
  it("waits before estimating", () => {
    const text = describeRemainingTime({
      completedFrameCount: 30,
      totalFrameCount: 600,
      elapsedMilliseconds: 1000,
    });

    expect(text).toBe("estimating time left");
  });

  it("does not estimate without any completed frame", () => {
    const text = describeRemainingTime({
      completedFrameCount: 0,
      totalFrameCount: 600,
      elapsedMilliseconds: 5000,
    });

    expect(text).toBe("estimating time left");
  });

  it("projects the average speed so far", () => {
    const text = describeRemainingTime({
      completedFrameCount: 100,
      totalFrameCount: 400,
      elapsedMilliseconds: 60_000,
    });

    expect(text).toBe("about 3 min left");
  });

  it("does not count seconds during the last minute", () => {
    const text = describeRemainingTime({
      completedFrameCount: 300,
      totalFrameCount: 400,
      elapsedMilliseconds: 60_000,
    });

    expect(text).toBe("less than a minute left");
  });

  it("says that the file is being closed once every frame is done", () => {
    const text = describeRemainingTime({
      completedFrameCount: 400,
      totalFrameCount: 400,
      elapsedMilliseconds: 60_000,
    });

    expect(text).toBe("finishing");
  });
});
