import type { MusicalWork } from "../midi/musical-work";
import { createTrackColor } from "../video/track-colors";
import type { VideoTheme } from "../video/video-theme";
import type { ProjectSettings } from "./project-settings";

export function createDefaultProjectSettings(
  work: MusicalWork,
  theme: VideoTheme,
): ProjectSettings {
  return {
    tracks: work.tracks.map((_, trackIndex) => ({
      visibleName: getDefaultTrackName(work, trackIndex),
      color: createTrackColor(trackIndex, theme.trackColors),
      opacityPercentage: 100,
      isHidden: false,
    })),
  };
}

/** The name in the MIDI file, on one line, or the track's position when it has none. */
export function getDefaultTrackName(work: MusicalWork, trackIndex: number): string {
  // Text fields remove line breaks. Keeping them would make an untouched name look changed.
  const nameOnOneLine = work.tracks[trackIndex].name.replace(/[\r\n]+/g, " ").trim();
  return nameOnOneLine || `Track ${trackIndex + 1}`;
}
