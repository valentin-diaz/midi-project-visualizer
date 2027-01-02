/**
 * Changes which notes of each track are real and which part of the keyboard the video shows,
 * and works out what is left out. The video, the track panel and the project screen use it.
 */

import type { MusicalTrack, MusicalWork } from "../midi/musical-work";
import { computeTrackStyles } from "./compute-track-styles";
import type { PitchLimits, PitchRange, ProjectSettings } from "./project-settings";

const HIGHEST_MIDI_PITCH = 127;
const PITCHES_PER_OCTAVE = 12;

/** How many notes there are of each pitch. */
type PitchCounts = ReadonlyMap<number, number>;

/**
 * Kept because the ranges are worked out again with every change of the settings, many times per
 * second during a drag, and a long work has too many notes for that. The tracks never change.
 */
const pitchCountsOfTracks = new WeakMap<MusicalTrack, PitchCounts>();

export function isPitchInRange(pitch: number, { lowestPitch, highestPitch }: PitchLimits): boolean {
  return (
    (lowestPitch === null || pitch >= lowestPitch) &&
    (highestPitch === null || pitch <= highestPitch)
  );
}

/**
 * When the ends would cross, the one that was not chosen moves to the same note.
 *
 * The first two signatures only tell TypeScript that a range without nulls, as the keyboard's,
 * stays without them. The third one has the code, for both kinds of range.
 */
export function changePitchLimits(range: PitchRange, change: Partial<PitchRange>): PitchRange;
export function changePitchLimits(range: PitchLimits, change: Partial<PitchLimits>): PitchLimits;
export function changePitchLimits(range: PitchLimits, change: Partial<PitchLimits>): PitchLimits {
  const changedRange = { ...range, ...change };
  const { lowestPitch, highestPitch } = changedRange;
  if (lowestPitch === null || highestPitch === null || lowestPitch <= highestPitch) {
    return changedRange;
  }
  const chosenPitch = change.lowestPitch ?? highestPitch;
  return { lowestPitch: chosenPitch, highestPitch: chosenPitch };
}

/** An end that the change doesn't mention stays as it is in each track. */
export function changeValidRanges(
  settings: ProjectSettings,
  trackIndexes: readonly number[],
  change: Partial<PitchLimits>,
): ProjectSettings {
  return {
    ...settings,
    tracks: settings.tracks.map((track, trackIndex) =>
      trackIndexes.includes(trackIndex)
        ? { ...track, validRange: changePitchLimits(track.validRange, change) }
        : track,
    ),
  };
}

/** The limits that all these tracks have. An end where they differ is left out. */
export function findSharedLimits(
  settings: ProjectSettings,
  trackIndexes: readonly number[],
): Partial<PitchLimits> {
  const [firstRange, ...otherRanges] = trackIndexes.map(
    (trackIndex) => settings.tracks[trackIndex].validRange,
  );
  if (!firstRange) {
    return {};
  }
  const { lowestPitch, highestPitch } = firstRange;
  return {
    ...(otherRanges.every((range) => range.lowestPitch === lowestPitch) && { lowestPitch }),
    ...(otherRanges.every((range) => range.highestPitch === highestPitch) && { highestPitch }),
  };
}

export function changeKeyboardRange(
  settings: ProjectSettings,
  change: Partial<PitchRange>,
): ProjectSettings {
  return { ...settings, keyboardRange: changePitchLimits(settings.keyboardRange, change) };
}

/** Where there is no limit, it is the lowest or highest note of the track, which has some. */
export function computeShownRange(
  track: MusicalTrack,
  { lowestPitch, highestPitch }: PitchLimits,
): PitchRange {
  const usedRange = findUsedRange([...getPitchCounts(track).keys()]);
  // A limit beyond the notes of the track must not make the range look reversed.
  return {
    lowestPitch:
      lowestPitch ?? Math.min(usedRange.lowestPitch, highestPitch ?? usedRange.lowestPitch),
    highestPitch:
      highestPitch ?? Math.max(usedRange.highestPitch, lowestPitch ?? usedRange.highestPitch),
  };
}

export function countNotesOutsideValidRange(track: MusicalTrack, validRange: PitchLimits): number {
  return countNotesOutside([...getPitchCounts(track)], validRange);
}

/** Keyswitches and the notes of hidden tracks don't count: they would not be seen anyway. */
export function countNotesOutsideKeyboard(work: MusicalWork, settings: ProjectSettings): number {
  return countNotesOutside(listShownPitchCounts(work, settings), settings.keyboardRange);
}

/** The whole octaves, from a C to a B, with all the notes. Null when there are none to show. */
export function fitKeyboardRange(work: MusicalWork, settings: ProjectSettings): PitchRange | null {
  const shownPitches = listShownPitchCounts(work, settings).map(([pitch]) => pitch);
  if (shownPitches.length === 0) {
    return null;
  }
  const { lowestPitch, highestPitch } = findUsedRange(shownPitches);
  const endOfHighestOctave = findStartOfOctave(highestPitch) + PITCHES_PER_OCTAVE - 1;
  return {
    lowestPitch: findStartOfOctave(lowestPitch),
    // The last MIDI octave ends in G.
    highestPitch: Math.min(endOfHighestOctave, HIGHEST_MIDI_PITCH),
  };
}

function getPitchCounts(track: MusicalTrack): PitchCounts {
  const knownPitchCounts = pitchCountsOfTracks.get(track);
  if (knownPitchCounts) {
    return knownPitchCounts;
  }
  const pitchCounts = new Map<number, number>();
  for (const { pitch } of track.notes) {
    pitchCounts.set(pitch, (pitchCounts.get(pitch) ?? 0) + 1);
  }
  pitchCountsOfTracks.set(track, pitchCounts);
  return pitchCounts;
}

/** The real notes of the tracks that are not hidden. Several tracks can have the same pitch. */
function listShownPitchCounts(
  work: MusicalWork,
  settings: ProjectSettings,
): [pitch: number, noteCount: number][] {
  const trackStyles = computeTrackStyles(settings);
  return work.tracks.flatMap((track, trackIndex) => {
    const { validRange } = settings.tracks[trackIndex];
    return trackStyles[trackIndex].isHidden
      ? []
      : [...getPitchCounts(track)].filter(([pitch]) => isPitchInRange(pitch, validRange));
  });
}

function countNotesOutside(
  pitchCounts: readonly [pitch: number, noteCount: number][],
  range: PitchLimits,
): number {
  return pitchCounts.reduce(
    (total, [pitch, noteCount]) => (isPitchInRange(pitch, range) ? total : total + noteCount),
    0,
  );
}

function findUsedRange(pitches: readonly number[]): PitchRange {
  return { lowestPitch: Math.min(...pitches), highestPitch: Math.max(...pitches) };
}

function findStartOfOctave(pitch: number): number {
  return Math.floor(pitch / PITCHES_PER_OCTAVE) * PITCHES_PER_OCTAVE;
}
