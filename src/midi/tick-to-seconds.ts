import { countSortedItemsUpTo } from "../shared/sorted-search";

export interface TempoChange {
  tick: number;
  microsecondsPerQuarterNote: number;
}

export type TickToSecondsConverter = (tick: number) => number;

interface TempoSegment {
  startTick: number;
  startSeconds: number;
  microsecondsPerQuarterNote: number;
}

/** The MIDI standard's tempo until the file sets one: 120 beats per minute. */
const DEFAULT_MICROSECONDS_PER_QUARTER_NOTE = 500_000;

export function createTickToSecondsConverter(
  ticksPerQuarterNote: number,
  tempoChanges: readonly TempoChange[],
): TickToSecondsConverter {
  function convertWithinSegment(segment: TempoSegment, tick: number): number {
    const elapsedMicroseconds =
      ((tick - segment.startTick) * segment.microsecondsPerQuarterNote) / ticksPerQuarterNote;
    return segment.startSeconds + elapsedMicroseconds / 1_000_000;
  }

  let currentSegment: TempoSegment = {
    startTick: 0,
    startSeconds: 0,
    microsecondsPerQuarterNote: DEFAULT_MICROSECONDS_PER_QUARTER_NOTE,
  };
  const segments = [currentSegment];
  const sortedTempoChanges = [...tempoChanges].sort((first, second) => first.tick - second.tick);
  for (const { tick, microsecondsPerQuarterNote } of sortedTempoChanges) {
    currentSegment = {
      startTick: tick,
      startSeconds: convertWithinSegment(currentSegment, tick),
      microsecondsPerQuarterNote,
    };
    segments.push(currentSegment);
  }

  return (tick) => {
    const startedSegmentCount = countSortedItemsUpTo(
      segments,
      tick,
      (segment) => segment.startTick,
    );
    return convertWithinSegment(segments[startedSegmentCount - 1], tick);
  };
}
