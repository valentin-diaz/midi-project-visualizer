/** Checks which tracks and groups the search of the track panel finds. */

import { expect, it } from "vitest";
import { findGroupsByName, findTracksByName } from "./find-tracks-by-name";

const tracks = [
  { visibleName: "Violín I", defaultName: "Violín I", groupName: "Orchestra" },
  { visibleName: "Low strings", defaultName: "Cellos", groupName: "Orchestra" },
  { visibleName: "Flute", defaultName: "Track 3", groupName: null },
];

it.each([
  { searchText: "", expectedIndexes: [0, 1, 2] },
  { searchText: "  ", expectedIndexes: [0, 1, 2] },
  { searchText: "VIOLIN", expectedIndexes: [0] },
  { searchText: "low", expectedIndexes: [1] },
  { searchText: "cello", expectedIndexes: [1] },
  { searchText: "orchestra", expectedIndexes: [0, 1] },
  { searchText: "timpani", expectedIndexes: [] },
])('finds $expectedIndexes with "$searchText"', ({ searchText, expectedIndexes }) => {
  expect(findTracksByName(tracks, searchText)).toEqual(expectedIndexes);
});

it("finds groups by name", () => {
  const groups = [
    { id: 1, visibleName: "Cuerdas" },
    { id: 4, visibleName: "Percusión" },
  ];

  expect(findGroupsByName(groups, "percusion")).toEqual([4]);
  expect(findGroupsByName(groups, "")).toEqual([1, 4]);
});
