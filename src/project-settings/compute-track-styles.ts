/**
 * Works out how each track looks in the video. The preview, the export and the track
 * panel use it, so that all of them show the same.
 */

import type { ProjectSettings } from "./project-settings";

export interface TrackStyle {
  /** Hexadecimal, such as "#559ee7". */
  color: string;
  /** From 0, invisible, to 100, solid. */
  opacityPercentage: number;
  isHidden: boolean;
}

/** Returns one style per track of the work, in the same order. */
export function computeTrackStyles({ tracks }: ProjectSettings): TrackStyle[] {
  return tracks.map(({ color, opacityPercentage, isHidden }) => ({
    color,
    opacityPercentage,
    isHidden,
  }));
}
