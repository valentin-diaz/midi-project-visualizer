/** Finds tracks and groups by their names, for the search field of the track panel. */

/** Every name a track can be found by. */
export interface TrackNames {
  visibleName: string;
  defaultName: string;
  /** Null when the track is in no group. */
  groupName: string | null;
}

/** Returns the positions of the tracks whose names contain the text. An empty text finds all. */
export function findTracksByName(tracks: readonly TrackNames[], searchText: string): number[] {
  return tracks.flatMap(({ visibleName, defaultName, groupName }, trackIndex) =>
    [visibleName, defaultName, groupName ?? ""].some((name) => containsText(name, searchText))
      ? [trackIndex]
      : [],
  );
}

/** Returns the ids of the groups whose name contains the text. An empty text finds all. */
export function findGroupsByName(
  groups: readonly { id: number; visibleName: string }[],
  searchText: string,
): number[] {
  return groups.flatMap(({ id, visibleName }) =>
    containsText(visibleName, searchText) ? [id] : [],
  );
}

function containsText(name: string, searchText: string): boolean {
  return simplifyText(name).includes(simplifyText(searchText.trim()));
}

/** Ignores case and accents, so that "violin" finds "Violín". */
function simplifyText(text: string): string {
  return text
    .normalize("NFD")
    .replace(/\p{Mark}/gu, "")
    .toLowerCase();
}
