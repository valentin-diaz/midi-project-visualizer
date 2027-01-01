/** Decides which groups the track panel shows, and which tracks go under each one. */

import type { ProjectSettings, TrackGroup } from "../project-settings/project-settings";

export interface TrackSection {
  /** Null for the tracks that are in no group. */
  group: TrackGroup | null;
  trackIndexes: number[];
}

/**
 * Groups keep their order, and tracks keep that of the file. A group without tracks to show
 * only appears when it was found itself. The tracks in no group go last.
 */
export function arrangeTrackSections(
  { tracks, groups }: ProjectSettings,
  foundTrackIndexes: readonly number[],
  foundGroupIds: readonly number[],
): TrackSection[] {
  function listTracksIn(groupId: number | null): number[] {
    return foundTrackIndexes.filter((trackIndex) => tracks[trackIndex].groupId === groupId);
  }

  const groupSections: TrackSection[] = groups
    .filter(({ id }) => foundGroupIds.includes(id) || listTracksIn(id).length > 0)
    .map((group) => ({ group, trackIndexes: listTracksIn(group.id) }));
  const ungroupedTrackIndexes = listTracksIn(null);
  return ungroupedTrackIndexes.length > 0
    ? [...groupSections, { group: null, trackIndexes: ungroupedTrackIndexes }]
    : groupSections;
}
