/** Checks where the notes are drawn at each instant, and which ones are left out. */

import { describe, expect, it } from "vitest";
import type { MusicalNote } from "../midi/musical-work";
import { computeVisibleNoteRectangles, createNoteTimeline } from "./piano-roll-layout";
import { type VideoTheme, videoTheme } from "./video-theme";

/** Round numbers: each key is 10 pixels wide, each second 100 tall, and "now" is at 400. */
const testTheme: VideoTheme = {
  ...videoTheme,
  frame: { width: 880, height: 500 },
  nowLine: { ...videoTheme.nowLine, distanceFromBottom: 100 },
  notes: { visibleSecondsAhead: 4, gap: 0, minimumHeight: 10 },
};

const PIANO_RANGE = { lowestPitch: 21, highestPitch: 108 };

function computeRectanglesOfNotes(
  notes: MusicalNote[],
  timeSeconds: number,
  keyboardRange = PIANO_RANGE,
) {
  const timeline = createNoteTimeline({
    tracks: [{ name: "Violins", notes }],
    durationSeconds: 100,
  });
  return computeVisibleNoteRectangles(timeline, timeSeconds, testTheme, keyboardRange, () => true);
}

describe("computeVisibleNoteRectangles", () => {
  it("places a future note above the line, by pitch and time", () => {
    const rectangles = computeRectanglesOfNotes(
      [{ pitch: 23, startSeconds: 1, durationSeconds: 2 }],
      0,
    );

    expect(rectangles).toEqual([{ trackIndex: 0, x: 20, y: 100, width: 10, height: 200 }]);
  });

  it("cuts a sounding note at the line", () => {
    const rectangles = computeRectanglesOfNotes(
      [{ pitch: 21, startSeconds: 0, durationSeconds: 2 }],
      1.5,
    );

    expect(rectangles).toEqual([{ trackIndex: 0, x: 0, y: 350, width: 10, height: 50 }]);
  });

  it("cuts a note taller than the frame at the top", () => {
    const rectangles = computeRectanglesOfNotes(
      [{ pitch: 21, startSeconds: 0, durationSeconds: 50 }],
      1,
    );

    expect(rectangles).toEqual([{ trackIndex: 0, x: 0, y: 0, width: 10, height: 400 }]);
  });

  it("omits notes that ended or are too far ahead", () => {
    const notes = [
      { pitch: 60, startSeconds: 0, durationSeconds: 1 },
      { pitch: 60, startSeconds: 20, durationSeconds: 1 },
    ];

    expect(computeRectanglesOfNotes(notes, 10)).toEqual([]);
  });

  it("keeps a long note that started before many short ones", () => {
    const shortNotes = Array.from({ length: 50 }, (_, index) => ({
      pitch: 60,
      startSeconds: 1 + index * 0.5,
      durationSeconds: 0.25,
    }));
    const pedalNote = { pitch: 21, startSeconds: 0, durationSeconds: 40 };

    const rectangles = computeRectanglesOfNotes([pedalNote, ...shortNotes], 30);

    expect(rectangles).toEqual([{ trackIndex: 0, x: 0, y: 0, width: 10, height: 400 }]);
  });

  it("gives very short notes the minimum height", () => {
    const [rectangle] = computeRectanglesOfNotes(
      [{ pitch: 60, startSeconds: 1, durationSeconds: 0 }],
      0,
    );

    expect(rectangle.height).toBeCloseTo(10);
  });

  it("fills the width with the keyboard range, and omits the notes outside it", () => {
    const notes = [59, 60, 69, 70].map((pitch) => ({
      pitch,
      startSeconds: 0,
      durationSeconds: 1,
    }));

    const rectangles = computeRectanglesOfNotes(notes, 0, { lowestPitch: 60, highestPitch: 69 });

    // Ten keys across 880 pixels.
    expect(rectangles.map(({ x, width }) => ({ x, width }))).toEqual([
      { x: 0, width: 88 },
      { x: 792, width: 88 },
    ]);
  });

  it("omits the notes that must not be shown", () => {
    const notes = [{ pitch: 21, startSeconds: 0, durationSeconds: 1 }];
    const timeline = createNoteTimeline({
      tracks: [
        { name: "Violins", notes },
        { name: "Cellos", notes },
      ],
      durationSeconds: 1,
    });

    const rectangles = computeVisibleNoteRectangles(
      timeline,
      0,
      testTheme,
      PIANO_RANGE,
      ({ trackIndex }) => trackIndex === 1,
    );

    expect(rectangles.map((rectangle) => rectangle.trackIndex)).toEqual([1]);
  });
});
