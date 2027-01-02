/** Checks which groups and tracks the track panel shows, and in which order. */

import { expect, it } from "vitest";
import type { ProjectSettings } from "../project-settings/project-settings";
import { createGroup } from "../project-settings/track-groups";
import { arrangeTrackSections } from "./arrange-track-sections";

const ungroupedSettings: ProjectSettings = {
  tracks: ["Violins", "Flute", "Cellos", "Harp"].map((visibleName) => ({
    visibleName,
    color: "#559ee7",
    opacityPercentage: 100,
    isHidden: false,
    groupId: null,
    validRange: { lowestPitch: null, highestPitch: null },
  })),
  groups: [],
  keyboardRange: { lowestPitch: 21, highestPitch: 108 },
};
// Group 1 has Violins and Cellos; group 2 is empty.
const settings = createGroup(createGroup(ungroupedSettings, [0, 2], "#ffffff"), [], "#ffffff");

function listSections(foundTrackIndexes: number[], foundGroupIds: number[]) {
  return arrangeTrackSections(settings, foundTrackIndexes, foundGroupIds).map(
    ({ group, trackIndexes }) => [group?.id ?? null, trackIndexes],
  );
}

it("puts the groups first, even the empty ones, and the other tracks last", () => {
  expect(listSections([0, 1, 2, 3], [1, 2])).toEqual([
    [1, [0, 2]],
    [2, []],
    [null, [1, 3]],
  ]);
});

it("shows the group of a track that was found", () => {
  expect(listSections([2], [])).toEqual([[1, [2]]]);
});

it("shows an empty group that was found by its own name", () => {
  expect(listSections([], [2])).toEqual([[2, []]]);
});

it("shows nothing when nothing was found", () => {
  expect(listSections([], [])).toEqual([]);
});
