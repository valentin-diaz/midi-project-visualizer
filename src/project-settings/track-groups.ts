/**
 * Creates, changes and deletes groups of tracks, and moves tracks between them. The
 * track panel uses it to let the user give a common look to many tracks.
 */

import { computeTrackStyle, computeTrackStyles, findTrackGroup } from "./compute-track-styles";
import type { ProjectSettings, TrackGroup } from "./project-settings";

/** The id that `createGroup` will use. Groups are also named after it. */
export function getNextGroupId({ groups }: ProjectSettings): number {
  return Math.max(0, ...groups.map(({ id }) => id)) + 1;
}

/**
 * The group starts with the look of the first of its tracks, so that grouping keeps what the
 * user already chose. The automatic color is for a group without tracks.
 */
export function createGroup(
  settings: ProjectSettings,
  trackIndexes: readonly number[],
  automaticColor: string,
): ProjectSettings {
  const id = getNextGroupId(settings);
  const firstTrackStyle = computeTrackStyles(settings).find((_, trackIndex) =>
    trackIndexes.includes(trackIndex),
  );
  const group: TrackGroup = {
    id,
    visibleName: `Group ${id}`,
    color: firstTrackStyle?.color ?? automaticColor,
    opacityPercentage: firstTrackStyle?.opacityPercentage ?? 100,
    isHidden: false,
  };
  const settingsWithGroup = { ...settings, groups: [...settings.groups, group] };
  return moveTracksToGroup(settingsWithGroup, trackIndexes, id);
}

export function changeGroup(
  settings: ProjectSettings,
  groupId: number,
  change: Partial<Omit<TrackGroup, "id">>,
): ProjectSettings {
  return {
    ...settings,
    groups: settings.groups.map((group) =>
      group.id === groupId ? { ...group, ...change } : group,
    ),
  };
}

/**
 * Tracks take the whole look of the group they enter. With a null group they are left
 * without one, and keep the look they had. Tracks already there don't change.
 */
export function moveTracksToGroup(
  settings: ProjectSettings,
  trackIndexes: readonly number[],
  groupId: number | null,
): ProjectSettings {
  return {
    ...settings,
    tracks: settings.tracks.map((track, trackIndex) => {
      if (!trackIndexes.includes(trackIndex) || track.groupId === groupId) {
        return track;
      }
      if (groupId === null) {
        const style = computeTrackStyle(track, findTrackGroup(track, settings.groups));
        return { ...track, ...style, groupId };
      }
      return { ...track, color: null, opacityPercentage: null, groupId };
    }),
  };
}

/** Its tracks are not deleted: they keep their look, without a group. */
export function deleteGroup(settings: ProjectSettings, groupId: number): ProjectSettings {
  const trackIndexes = settings.tracks.flatMap((track, trackIndex) =>
    track.groupId === groupId ? [trackIndex] : [],
  );
  const settingsWithoutItsTracks = moveTracksToGroup(settings, trackIndexes, null);
  return {
    ...settingsWithoutItsTracks,
    groups: settings.groups.filter(({ id }) => id !== groupId),
  };
}
