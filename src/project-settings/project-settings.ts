export interface TrackSettings {
  /** The name shown to people. The original one stays in the MusicalTrack. */
  visibleName: string;
  /** Hexadecimal, such as "#559ee7". */
  color: string;
  /** From 0, invisible, to 100, solid. */
  opacityPercentage: number;
  isHidden: boolean;
}

/** What the user decides about a work. Plain data, so it can be compared, stored and sent. */
export interface ProjectSettings {
  /** One per track of the work, in the same order. */
  tracks: TrackSettings[];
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
