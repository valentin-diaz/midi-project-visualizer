import { beforeEach, describe, expect, it } from "vitest";
import { PlaybackClock } from "./playback-clock";

describe("PlaybackClock", () => {
  let nowMilliseconds: number;
  let clock: PlaybackClock;

  beforeEach(() => {
    nowMilliseconds = 5000;
    clock = new PlaybackClock(10, () => nowMilliseconds);
  });

  function advanceSeconds(seconds: number) {
    nowMilliseconds += seconds * 1000;
  }

  it("starts paused at the beginning", () => {
    advanceSeconds(3);

    expect(clock.isPlaying()).toBe(false);
    expect(clock.getPositionSeconds()).toBe(0);
  });

  it("advances while playing and stays still while paused", () => {
    clock.play();
    advanceSeconds(3);
    clock.pause();
    advanceSeconds(4);

    expect(clock.getPositionSeconds()).toBe(3);

    clock.play();
    advanceSeconds(1);
    expect(clock.getPositionSeconds()).toBe(4);
  });

  it("keeps playing after a jump", () => {
    clock.play();
    clock.seekTo(6);
    advanceSeconds(1);

    expect(clock.isPlaying()).toBe(true);
    expect(clock.getPositionSeconds()).toBe(7);
  });

  it("stays paused after a jump", () => {
    clock.seekTo(6);
    advanceSeconds(1);

    expect(clock.isPlaying()).toBe(false);
    expect(clock.getPositionSeconds()).toBe(6);
  });

  it("stops at the end and starts over on the next play", () => {
    clock.play();
    advanceSeconds(30);
    expect(clock.isPlaying()).toBe(false);
    expect(clock.getPositionSeconds()).toBe(10);

    clock.play();
    advanceSeconds(1);
    expect(clock.getPositionSeconds()).toBe(1);
  });

  it("limits jumps to the work", () => {
    clock.seekTo(-5);
    expect(clock.getPositionSeconds()).toBe(0);

    clock.seekTo(50);
    expect(clock.getPositionSeconds()).toBe(10);
  });
});
