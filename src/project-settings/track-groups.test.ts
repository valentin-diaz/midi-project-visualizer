/** Checks what happens to the look of the tracks when groups are created, changed or deleted. */

import { expect, it } from "vitest";
import { computeTrackStyles } from "./compute-track-styles";
import { changeTrack, type ProjectSettings, type TrackSettings } from "./project-settings";
import { changeGroup, createGroup, deleteGroup, moveTracksToGroup } from "./track-groups";

const AUTOMATIC_COLOR = "#ffffff";

function createTrack(visibleName: string, color: string): TrackSettings {
  return {
    visibleName,
    color,
    opacityPercentage: 100,
    isHidden: false,
    groupId: null,
    validRange: { lowestPitch: null, highestPitch: null },
  };
}

const settings: ProjectSettings = {
  tracks: [
    createTrack("Violins", "#0000ff"),
    createTrack("Cellos", "#ffff00"),
    createTrack("Flute", "#00ff00"),
  ],
  groups: [],
  keyboardRange: { lowestPitch: 21, highestPitch: 108 },
};

function listColors(anySettings: ProjectSettings): string[] {
  return computeTrackStyles(anySettings).map(({ color }) => color);
}

it("creates a group with the look of its first track, in the order of the file", () => {
  const fadedSettings = changeTrack(settings, 0, { opacityPercentage: 40 });

  const groupedSettings = createGroup(fadedSettings, [1, 0], AUTOMATIC_COLOR);

  expect(groupedSettings.groups).toEqual([
    { id: 1, visibleName: "Group 1", color: "#0000ff", opacityPercentage: 40, isHidden: false },
  ]);
  expect(computeTrackStyles(groupedSettings).slice(0, 2)).toEqual([
    { color: "#0000ff", opacityPercentage: 40, isHidden: false },
    { color: "#0000ff", opacityPercentage: 40, isHidden: false },
  ]);
  expect(groupedSettings.tracks[2]).toBe(settings.tracks[2]);
});

it("creates empty groups, each with its own number", () => {
  const twoGroups = createGroup(createGroup(settings, [], "#111111"), [], "#222222");

  expect(twoGroups.groups.map(({ visibleName, color }) => [visibleName, color])).toEqual([
    ["Group 1", "#111111"],
    ["Group 2", "#222222"],
  ]);
  expect(twoGroups.tracks).toEqual(settings.tracks);
  // The number of a group that still exists is never used again.
  expect(createGroup(deleteGroup(twoGroups, 1), [], "#333333").groups[1].id).toBe(3);
});

it("creates a group with the look that its first track takes from another group", () => {
  const fadedSettings = changeTrack(settings, 0, { opacityPercentage: 40 });
  const groupedSettings = createGroup(fadedSettings, [0, 1], AUTOMATIC_COLOR);

  const twoGroups = createGroup(groupedSettings, [1], AUTOMATIC_COLOR);

  expect(twoGroups.groups[1]).toMatchObject({ id: 2, color: "#0000ff", opacityPercentage: 40 });
  expect(twoGroups.tracks.map(({ groupId }) => groupId)).toEqual([1, 2, null]);
});

it("changes the tracks of a group, except those with a color of their own", () => {
  const groupedSettings = changeTrack(createGroup(settings, [0, 1], AUTOMATIC_COLOR), 1, {
    color: "#000088",
  });

  const changedSettings = changeGroup(groupedSettings, 1, { color: "#ff0000" });
  expect(listColors(changedSettings)).toEqual(["#ff0000", "#000088", "#00ff00"]);

  const restoredSettings = changeTrack(changedSettings, 1, { color: null });
  expect(listColors(restoredSettings)).toEqual(["#ff0000", "#ff0000", "#00ff00"]);
});

it("keeps a color chosen for a track, even when it is the same as the group's", () => {
  const groupedSettings = createGroup(settings, [0, 1], AUTOMATIC_COLOR);
  const customizedSettings = changeTrack(groupedSettings, 1, { color: "#0000ff" });

  const changedSettings = changeGroup(customizedSettings, 1, { color: "#ff0000" });

  expect(listColors(changedSettings)).toEqual(["#ff0000", "#0000ff", "#00ff00"]);
});

it("gives a track the whole look of the group it enters, but not its visibility", () => {
  const twoGroups = createGroup(createGroup(settings, [0], AUTOMATIC_COLOR), [2], AUTOMATIC_COLOR);
  const customizedSettings = changeTrack(twoGroups, 0, {
    color: "#ff0000",
    opacityPercentage: 10,
    isHidden: true,
  });

  const movedSettings = moveTracksToGroup(customizedSettings, [0], 2);

  expect(computeTrackStyles(movedSettings)[0]).toEqual({
    color: "#00ff00",
    opacityPercentage: 100,
    isHidden: true,
  });
});

it("shows a track that leaves a hidden group for a visible one", () => {
  const twoGroups = createGroup(createGroup(settings, [0], AUTOMATIC_COLOR), [2], AUTOMATIC_COLOR);
  const settingsWithHiddenGroup = changeGroup(twoGroups, 1, { isHidden: true });
  expect(computeTrackStyles(settingsWithHiddenGroup)[0].isHidden).toBe(true);

  const movedSettings = moveTracksToGroup(settingsWithHiddenGroup, [0], 2);

  expect(computeTrackStyles(movedSettings)[0].isHidden).toBe(false);
});

it("doesn't change a track that already is in the group", () => {
  const groupedSettings = changeTrack(createGroup(settings, [0, 1], AUTOMATIC_COLOR), 1, {
    color: "#000088",
  });

  expect(moveTracksToGroup(groupedSettings, [1], 1)).toEqual(groupedSettings);
});

it("keeps the look of the tracks that leave a group", () => {
  const groupedSettings = changeGroup(createGroup(settings, [0, 1], AUTOMATIC_COLOR), 1, {
    color: "#ff0000",
    opacityPercentage: 30,
  });

  const movedSettings = moveTracksToGroup(groupedSettings, [1], null);

  expect(movedSettings.tracks[1]).toEqual({
    ...createTrack("Cellos", "#ff0000"),
    opacityPercentage: 30,
  });
});

it("keeps what a track had of its own when it leaves a group", () => {
  const fadedGroup = changeGroup(createGroup(settings, [0, 1], AUTOMATIC_COLOR), 1, {
    opacityPercentage: 30,
  });
  const customizedSettings = changeTrack(fadedGroup, 1, { color: "#000088" });

  const movedSettings = moveTracksToGroup(customizedSettings, [1], null);

  expect(movedSettings.tracks[1]).toEqual({
    ...createTrack("Cellos", "#000088"),
    opacityPercentage: 30,
  });
});

it("keeps the look of every track when its group is deleted, even if it was hidden", () => {
  const groupedSettings = changeGroup(createGroup(settings, [0, 1], AUTOMATIC_COLOR), 1, {
    isHidden: true,
  });

  const settingsWithoutGroup = deleteGroup(groupedSettings, 1);

  expect(settingsWithoutGroup.groups).toEqual([]);
  expect(settingsWithoutGroup.tracks.map(({ groupId }) => groupId)).toEqual([null, null, null]);
  expect(computeTrackStyles(settingsWithoutGroup)).toEqual(computeTrackStyles(groupedSettings));
});
