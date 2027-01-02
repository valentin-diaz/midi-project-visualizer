/**
 * Chooses the settings a work starts with. They are used when importing a MIDI file, and
 * to fill in what a project saved by an older version lacks.
 */

import type { MusicalWork } from "../midi/musical-work";
import type { PitchRange, ProjectSettings } from "./project-settings";

/** The 88 keys of a piano. The project screen also offers to come back to them. */
export const PIANO_RANGE: PitchRange = { lowestPitch: 21, highestPitch: 108 };

/** The caller chooses the colors, so that the settings don't depend on how the video looks. */
export function createDefaultProjectSettings(
  work: MusicalWork,
  getDefaultTrackColor: (trackIndex: number) => string,
): ProjectSettings {
  return {
    tracks: work.tracks.map((_, trackIndex) => ({
      visibleName: getDefaultTrackName(work, trackIndex),
      color: getDefaultTrackColor(trackIndex),
      opacityPercentage: 100,
      isHidden: false,
      groupId: null,
      validRange: { lowestPitch: null, highestPitch: null },
    })),
    groups: [],
    keyboardRange: PIANO_RANGE,
  };
}

/** The name in the MIDI file, on one line, or the track's position when it has none. */
export function getDefaultTrackName(work: MusicalWork, trackIndex: number): string {
  // Text fields remove line breaks. Keeping them would make an untouched name look changed.
  const nameOnOneLine = work.tracks[trackIndex].name.replace(/[\r\n]+/g, " ").trim();
  return nameOnOneLine || `Track ${trackIndex + 1}`;
}
