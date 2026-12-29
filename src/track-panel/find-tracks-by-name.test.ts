import { expect, it } from "vitest";
import { findTracksByName } from "./find-tracks-by-name";

const tracks = [
  { visibleName: "Violín I", defaultName: "Violín I" },
  { visibleName: "Low strings", defaultName: "Cellos" },
  { visibleName: "Flute", defaultName: "Track 3" },
];

it.each([
  { searchText: "", expectedIndexes: [0, 1, 2] },
  { searchText: "  ", expectedIndexes: [0, 1, 2] },
  { searchText: "VIOLIN", expectedIndexes: [0] },
  { searchText: "low", expectedIndexes: [1] },
  { searchText: "cello", expectedIndexes: [1] },
  { searchText: "timpani", expectedIndexes: [] },
])('finds $expectedIndexes with "$searchText"', ({ searchText, expectedIndexes }) => {
  expect(findTracksByName(tracks, searchText)).toEqual(expectedIndexes);
});
