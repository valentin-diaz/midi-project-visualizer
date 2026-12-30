/** Writes how big a work is. The header and the project list show it next to its name. */

import { formatPlaybackTime } from "./format-playback-time";

/** For example, "2 tracks · 0:10". */
export function describeWorkSize(trackCount: number, durationSeconds: number): string {
  const trackCountText = trackCount === 1 ? "1 track" : `${trackCount} tracks`;
  return `${trackCountText} · ${formatPlaybackTime(durationSeconds)}`;
}
