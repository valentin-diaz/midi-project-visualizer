import { describe, expect, it } from "vitest";
import { createTickToSecondsConverter } from "./tick-to-seconds";

const TICKS_PER_QUARTER_NOTE = 480;
const SIXTY_BEATS_PER_MINUTE = 1_000_000;

describe("createTickToSecondsConverter", () => {
  it("uses 120 beats per minute when the file sets no tempo", () => {
    const convertTickToSeconds = createTickToSecondsConverter(TICKS_PER_QUARTER_NOTE, []);

    expect(convertTickToSeconds(960)).toBeCloseTo(1);
  });

  it("applies the first tempo only from where it appears", () => {
    const convertTickToSeconds = createTickToSecondsConverter(TICKS_PER_QUARTER_NOTE, [
      { tick: 1920, microsecondsPerQuarterNote: SIXTY_BEATS_PER_MINUTE },
    ]);

    expect(convertTickToSeconds(1920)).toBeCloseTo(2);
    expect(convertTickToSeconds(2400)).toBeCloseTo(3);
  });

  it("accumulates several tempo changes, even when they arrive unsorted", () => {
    const convertTickToSeconds = createTickToSecondsConverter(TICKS_PER_QUARTER_NOTE, [
      { tick: 960, microsecondsPerQuarterNote: 250_000 },
      { tick: 0, microsecondsPerQuarterNote: SIXTY_BEATS_PER_MINUTE },
    ]);

    expect(convertTickToSeconds(960)).toBeCloseTo(2);
    expect(convertTickToSeconds(1920)).toBeCloseTo(2.5);
  });
});
