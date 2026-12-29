/** Every name a track can be found by. */
export interface TrackNames {
  visibleName: string;
  defaultName: string;
}

/** Returns the positions of the tracks whose names contain the text. An empty text finds all. */
export function findTracksByName(tracks: readonly TrackNames[], searchText: string): number[] {
  const simplifiedSearchText = simplifyText(searchText.trim());
  return tracks.flatMap(({ visibleName, defaultName }, trackIndex) =>
    [visibleName, defaultName].some((name) => simplifyText(name).includes(simplifiedSearchText))
      ? [trackIndex]
      : [],
  );
}

/** Ignores case and accents, so that "violin" finds "Violín". */
function simplifyText(text: string): string {
  return text
    .normalize("NFD")
    .replace(/\p{Mark}/gu, "")
    .toLowerCase();
}
