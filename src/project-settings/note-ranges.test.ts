/** Checks the changes to the ranges of notes, what they leave out, and the automatic range. */

import { describe, expect, it } from "vitest";
import type { MusicalWork } from "../midi/musical-work";
import { createDefaultProjectSettings } from "./create-default-project-settings";
import {
  changeKeyboardRange,
  changePitchLimits,
  changeValidRanges,
  computeShownRange,
  countNotesOutsideKeyboard,
  countNotesOutsideValidRange,
  findSharedLimits,
  fitKeyboardRange,
} from "./note-ranges";
import { changeTrack } from "./project-settings";
import { changeGroup, createGroup, moveTracksToGroup } from "./track-groups";

const NO_LIMITS = { lowestPitch: null, highestPitch: null };

function createWork(...pitchesOfTracks: number[][]): MusicalWork {
  return {
    tracks: pitchesOfTracks.map((pitches) => ({
      name: "",
      notes: pitches.map((pitch) => ({ pitch, startSeconds: 0, durationSeconds: 1 })),
    })),
    durationSeconds: 1,
  };
}

// The first track has a keyswitch at 24, and the last one is above the piano.
const work = createWork([24, 60, 72], [36, 48], [110]);
const settings = createDefaultProjectSettings(work, () => "#559ee7");

describe("changePitchLimits", () => {
  const range = { lowestPitch: 48, highestPitch: 72 };

  it.each([
    [{ lowestPitch: 50 }, { lowestPitch: 50, highestPitch: 72 }],
    [{ lowestPitch: 80 }, { lowestPitch: 80, highestPitch: 80 }],
    [{ highestPitch: 40 }, { lowestPitch: 40, highestPitch: 40 }],
  ])("keeps the ends in order after %o", (change, expectedRange) => {
    expect(changePitchLimits(range, change)).toEqual(expectedRange);
  });

  it("removes only one limit", () => {
    expect(changePitchLimits(range, { lowestPitch: null })).toEqual({
      lowestPitch: null,
      highestPitch: 72,
    });
  });
});

it("changes the valid range of several tracks, and keeps the end that is not mentioned", () => {
  const limitedSettings = changeValidRanges(settings, [0], { highestPitch: 70 });

  const changedSettings = changeValidRanges(limitedSettings, [0, 1], { lowestPitch: 48 });

  expect(changedSettings.tracks.map(({ validRange }) => validRange)).toEqual([
    { lowestPitch: 48, highestPitch: 70 },
    { lowestPitch: 48, highestPitch: null },
    NO_LIMITS,
  ]);
  // The same object: the panel relies on it to redraw only the changed rows.
  expect(changedSettings.tracks[2]).toBe(settings.tracks[2]);
});

it("keeps the ends of each track in order when several tracks get the same limit", () => {
  const limitedSettings = changeValidRanges(settings, [0], { highestPitch: 47 });

  const changedSettings = changeValidRanges(limitedSettings, [0, 1], { lowestPitch: 48 });

  expect(changedSettings.tracks[0].validRange).toEqual({ lowestPitch: 48, highestPitch: 48 });
  expect(changedSettings.tracks[1].validRange).toEqual({ lowestPitch: 48, highestPitch: null });
});

it("finds the limits that several tracks share, and leaves out the end where they differ", () => {
  const limitedSettings = changeValidRanges(settings, [0, 1], { lowestPitch: 48 });
  const mixedSettings = changeValidRanges(limitedSettings, [1], { highestPitch: 60 });

  expect(findSharedLimits(limitedSettings, [0, 1])).toEqual({
    lowestPitch: 48,
    highestPitch: null,
  });
  expect(findSharedLimits(mixedSettings, [0, 1])).toEqual({ lowestPitch: 48 });
  expect(findSharedLimits(mixedSettings, [0, 1, 2])).toEqual({});
});

it("keeps the valid range of a track that enters and leaves a group", () => {
  const limitedSettings = changeValidRanges(settings, [0], { lowestPitch: 48 });

  const groupedSettings = createGroup(limitedSettings, [0, 1], "#ffffff");
  const ungroupedSettings = moveTracksToGroup(groupedSettings, [0], null);

  for (const { tracks } of [groupedSettings, ungroupedSettings]) {
    expect(tracks[0].validRange).toEqual({ lowestPitch: 48, highestPitch: null });
    expect(tracks[1].validRange).toEqual(NO_LIMITS);
  }
});

it.each([
  [NO_LIMITS, { lowestPitch: 24, highestPitch: 72 }],
  [
    { lowestPitch: 48, highestPitch: null },
    { lowestPitch: 48, highestPitch: 72 },
  ],
  // Limits beyond the notes of the track.
  [
    { lowestPitch: 100, highestPitch: null },
    { lowestPitch: 100, highestPitch: 100 },
  ],
  [
    { lowestPitch: null, highestPitch: 10 },
    { lowestPitch: 10, highestPitch: 10 },
  ],
])("shows the limits %o as %o", (validRange, shownRange) => {
  expect(computeShownRange(work.tracks[0], validRange)).toEqual(shownRange);
});

it("counts the notes that the valid range leaves out, but not those at its ends", () => {
  const validRange = { lowestPitch: 60, highestPitch: 72 };

  expect(countNotesOutsideValidRange(work.tracks[0], validRange)).toBe(1);
  expect(countNotesOutsideValidRange(work.tracks[0], NO_LIMITS)).toBe(0);
});

describe("countNotesOutsideKeyboard", () => {
  it("counts every note of a repeated pitch, in one track or in several", () => {
    const repeatedWork = createWork([24, 24, 60], [24, 60]);
    const repeatedSettings = createDefaultProjectSettings(repeatedWork, () => "#559ee7");
    const narrowSettings = changeKeyboardRange(repeatedSettings, { lowestPitch: 48 });

    expect(countNotesOutsideKeyboard(repeatedWork, narrowSettings)).toBe(3);
    expect(
      countNotesOutsideValidRange(repeatedWork.tracks[0], { lowestPitch: 48, highestPitch: null }),
    ).toBe(2);
  });

  it("counts the notes on both sides", () => {
    expect(countNotesOutsideKeyboard(work, settings)).toBe(1);
    expect(
      countNotesOutsideKeyboard(work, changeKeyboardRange(settings, { lowestPitch: 50 })),
    ).toBe(4);
  });

  it("ignores keyswitches and hidden tracks", () => {
    const narrowSettings = changeKeyboardRange(settings, { lowestPitch: 50 });
    const settingsWithoutKeyswitch = changeValidRanges(narrowSettings, [0], { lowestPitch: 48 });
    expect(countNotesOutsideKeyboard(work, settingsWithoutKeyswitch)).toBe(3);

    const settingsWithHiddenTrack = changeTrack(settingsWithoutKeyswitch, 2, { isHidden: true });
    expect(countNotesOutsideKeyboard(work, settingsWithHiddenTrack)).toBe(2);

    const groupedSettings = createGroup(settingsWithHiddenTrack, [1], "#ffffff");
    const settingsWithHiddenGroup = changeGroup(groupedSettings, 1, { isHidden: true });
    expect(countNotesOutsideKeyboard(work, settingsWithHiddenGroup)).toBe(0);
  });
});

describe("fitKeyboardRange", () => {
  it("chooses whole octaves with every real note, and nothing is left out", () => {
    const settingsWithoutKeyswitch = changeValidRanges(settings, [0], { lowestPitch: 48 });

    const fittedRange = fitKeyboardRange(work, settingsWithoutKeyswitch);

    expect(fittedRange).toEqual({ lowestPitch: 36, highestPitch: 119 });
    const fittedSettings = changeKeyboardRange(settingsWithoutKeyswitch, fittedRange ?? {});
    expect(countNotesOutsideKeyboard(work, fittedSettings)).toBe(0);
  });

  it("chooses the octave that starts at the only note when it is a C", () => {
    const workOfOneNote = createWork([60]);
    const settingsOfOneNote = createDefaultProjectSettings(workOfOneNote, () => "#559ee7");

    expect(fitKeyboardRange(workOfOneNote, settingsOfOneNote)).toEqual({
      lowestPitch: 60,
      highestPitch: 71,
    });
  });

  it("stops at the last MIDI note", () => {
    const highWork = createWork([125]);
    const highSettings = createDefaultProjectSettings(highWork, () => "#559ee7");

    expect(fitKeyboardRange(highWork, highSettings)).toEqual({
      lowestPitch: 120,
      highestPitch: 127,
    });
  });

  it("chooses nothing when there are no notes to show", () => {
    const hiddenSettings = [0, 1, 2].reduce(
      (currentSettings, trackIndex) => changeTrack(currentSettings, trackIndex, { isHidden: true }),
      settings,
    );

    expect(fitKeyboardRange(work, hiddenSettings)).toBeNull();
  });
});
