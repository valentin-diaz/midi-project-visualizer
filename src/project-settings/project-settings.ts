/**
 * Defines what the user can decide about a work, and the changes to its tracks. The
 * track panel makes these changes, and the preview, the export and the saving use the result.
 */

export interface TrackSettings {
  /** The name shown to people. The original one stays in the MusicalTrack. */
  visibleName: string;
  /** Hexadecimal, such as "#559ee7". Null when it is the group's: only tracks in a group can. */
  color: string | null;
  /** From 0, invisible, to 100, solid. Null when it is the group's, like the color. */
  opacityPercentage: number | null;
  /** Whether the track itself is hidden. Its group can also hide it. */
  isHidden: boolean;
  /** Null when the track is in no group. */
  groupId: number | null;
}

/** Tracks that share a look. The user creates it: a MIDI file has no groups. */
export interface TrackGroup {
  /** Never changes, unlike the name, which can also be repeated. */
  id: number;
  visibleName: string;
  /** Hexadecimal, such as "#559ee7". */
  color: string;
  /** From 0, invisible, to 100, solid. */
  opacityPercentage: number;
  /** Hides all its tracks, whatever their own settings are. */
  isHidden: boolean;
}

/** What the user decides about a work. Plain data, so it can be compared, stored and sent. */
export interface ProjectSettings {
  /** One per track of the work, in the same order. */
  tracks: TrackSettings[];
  /** In the order in which they were created. */
  groups: TrackGroup[];
}

export function changeTrack(
  settings: ProjectSettings,
  trackIndex: number,
  change: Partial<TrackSettings>,
): ProjectSettings {
  return {
    ...settings,
    tracks: settings.tracks.map((track, index) =>
      index === trackIndex ? { ...track, ...change } : track,
    ),
  };
}

export function showOnlyTrack(settings: ProjectSettings, trackIndex: number): ProjectSettings {
  return {
    ...settings,
    tracks: settings.tracks.map((track, index) => ({ ...track, isHidden: index !== trackIndex })),
  };
}

export function showAllTracks(settings: ProjectSettings): ProjectSettings {
  return {
    ...settings,
    tracks: settings.tracks.map((track) => ({ ...track, isHidden: false })),
  };
}
