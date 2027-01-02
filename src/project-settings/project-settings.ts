/**
 * Defines what the user can decide about a work, and the changes to its tracks. The
 * track panel makes these changes, and the preview, the export and the saving use the result.
 */

/** Both ends are included. They are MIDI note numbers, from 0 to 127. */
export interface PitchRange {
  lowestPitch: number;
  highestPitch: number;
}

/** A range where null means that there is no limit on that side. */
export interface PitchLimits {
  lowestPitch: number | null;
  highestPitch: number | null;
}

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
  /**
   * The real notes of the track. The others are keyswitches: they change how an instrument
   * plays and don't sound, so they are not drawn.
   */
  validRange: PitchLimits;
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
  /** The notes that fill the width of the video. */
  keyboardRange: PitchRange;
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

/** Also shows the group of the track: a hidden one would keep it out of sight. */
export function showOnlyTrack(settings: ProjectSettings, trackIndex: number): ProjectSettings {
  const { groupId: shownGroupId } = settings.tracks[trackIndex];
  return {
    ...settings,
    tracks: settings.tracks.map((track, index) =>
      isInOtherGroup(track, shownGroupId) ? track : { ...track, isHidden: index !== trackIndex },
    ),
    groups: hideOtherGroups(settings.groups, shownGroupId),
  };
}

export function showOnlyGroup(settings: ProjectSettings, shownGroupId: number): ProjectSettings {
  return {
    ...settings,
    tracks: settings.tracks.map((track) =>
      isInOtherGroup(track, shownGroupId)
        ? track
        : { ...track, isHidden: track.groupId !== shownGroupId },
    ),
    groups: hideOtherGroups(settings.groups, shownGroupId),
  };
}

export function showAllTracks(settings: ProjectSettings): ProjectSettings {
  return {
    ...settings,
    tracks: settings.tracks.map((track) => ({ ...track, isHidden: false })),
    groups: settings.groups.map((group) => ({ ...group, isHidden: false })),
  };
}

/** Hiding their group is enough for these tracks. Showing it again brings them all back. */
function isInOtherGroup({ groupId }: TrackSettings, shownGroupId: number | null): boolean {
  return groupId !== null && groupId !== shownGroupId;
}

function hideOtherGroups(groups: readonly TrackGroup[], shownGroupId: number | null): TrackGroup[] {
  return groups.map((group) => ({ ...group, isHidden: group.id !== shownGroupId }));
}
