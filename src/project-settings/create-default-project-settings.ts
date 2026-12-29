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

/** The name in the MIDI file, or the track's position when it has none. */
export function getDefaultTrackName(work: MusicalWork, trackIndex: number): string {
  return work.tracks[trackIndex].name.trim() || `Track ${trackIndex + 1}`;
}
