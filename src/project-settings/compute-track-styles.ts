/**
 * Works out how each track looks in the video. The preview, the export and the track
 * panel use it, so that all of them show the same.
 */

import type { ProjectSettings, TrackGroup, TrackSettings } from "./project-settings";

export interface TrackStyle {
  /** Hexadecimal, such as "#559ee7". */
  color: string;
  /** From 0, invisible, to 100, solid. */
  opacityPercentage: number;
  isHidden: boolean;
}

/** Returns one style per track of the work, in the same order. */
export function computeTrackStyles({ tracks, groups }: ProjectSettings): TrackStyle[] {
  return tracks.map((track) => computeTrackStyle(track, findTrackGroup(track, groups)));
}

/** What the track doesn't have of its own comes from its group. */
export function computeTrackStyle(track: TrackSettings, group: TrackGroup | null): TrackStyle {
  const color = track.color ?? group?.color;
  const opacityPercentage = track.opacityPercentage ?? group?.opacityPercentage;
  if (color === undefined || opacityPercentage === undefined) {
    throw new Error("A track without a group must have its own color and opacity.");
  }
  return { color, opacityPercentage, isHidden: track.isHidden || group?.isHidden === true };
}

export function findTrackGroup(
  { groupId }: TrackSettings,
  groups: readonly TrackGroup[],
): TrackGroup | null {
  return groups.find(({ id }) => id === groupId) ?? null;
}
