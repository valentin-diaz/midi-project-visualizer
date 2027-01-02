/** Checks the changes to the look of the tracks, and which ones are shown. */

import { describe, expect, it } from "vitest";
import { computeTrackStyles } from "./compute-track-styles";
import {
  changeTrack,
  type ProjectSettings,
  showAllTracks,
  showOnlyGroup,
  showOnlyTrack,
  type TrackSettings,
} from "./project-settings";
import { changeGroup, createGroup } from "./track-groups";

function createTrack(visibleName: string): TrackSettings {
  return {
    visibleName,
    color: "#559ee7",
    opacityPercentage: 100,
    isHidden: false,
    groupId: null,
    validRange: { lowestPitch: null, highestPitch: null },
  };
}

const settings: ProjectSettings = {
  tracks: [createTrack("Violins"), createTrack("Violas"), createTrack("Cellos")],
  groups: [],
  keyboardRange: { lowestPitch: 21, highestPitch: 108 },
};

function listHiddenStates(anySettings: ProjectSettings): boolean[] {
  return computeTrackStyles(anySettings).map((style) => style.isHidden);
}

it("changes one track and leaves the rest untouched", () => {
  const changedSettings = changeTrack(settings, 1, { opacityPercentage: 40 });

  expect(changedSettings.tracks[1]).toEqual({ ...settings.tracks[1], opacityPercentage: 40 });
  // The same objects, not copies: the panel relies on it to redraw only the changed row.
  expect(changedSettings.tracks[0]).toBe(settings.tracks[0]);
  expect(changedSettings.tracks[2]).toBe(settings.tracks[2]);
  expect(settings.tracks[1].opacityPercentage).toBe(100);
});

it("shows only one track, even if it was hidden", () => {
  const settingsWithHiddenTrack = changeTrack(settings, 2, { isHidden: true });

  expect(listHiddenStates(showOnlyTrack(settingsWithHiddenTrack, 2))).toEqual([true, true, false]);
});

it("shows every track", () => {
  expect(listHiddenStates(showAllTracks(showOnlyTrack(settings, 0)))).toEqual([
    false,
    false,
    false,
  ]);
});

describe("with groups", () => {
  // Violins and Violas in the first group, Cellos in the second.
  const twoGroups = createGroup(createGroup(settings, [0, 1], "#ffffff"), [2], "#ffffff");

  it("shows only one track, even if its group was hidden", () => {
    const settingsWithHiddenGroup = changeGroup(twoGroups, 1, { isHidden: true });

    const shownSettings = showOnlyTrack(settingsWithHiddenGroup, 1);

    expect(listHiddenStates(shownSettings)).toEqual([true, false, true]);
  });

  it("shows all the tracks of only one group", () => {
    const settingsWithHiddenTrack = changeTrack(twoGroups, 0, { isHidden: true });

    const shownSettings = showOnlyGroup(settingsWithHiddenTrack, 1);

    expect(listHiddenStates(shownSettings)).toEqual([false, false, true]);
    // The other group comes back whole.
    expect(listHiddenStates(changeGroup(shownSettings, 2, { isHidden: false }))).toEqual([
      false,
      false,
      false,
    ]);
  });

  it("hides the tracks without a group when showing only a group", () => {
    const oneGroup = createGroup(settings, [0], "#ffffff");

    expect(listHiddenStates(showOnlyGroup(oneGroup, 1))).toEqual([false, true, true]);
  });

  it("shows only a track without a group, and remembers which others were hidden", () => {
    const oneGroup = createGroup(settings, [0, 1], "#ffffff");
    const settingsWithHiddenTrack = changeTrack(oneGroup, 0, { isHidden: true });

    const shownSettings = showOnlyTrack(settingsWithHiddenTrack, 2);

    expect(listHiddenStates(shownSettings)).toEqual([true, true, false]);
    expect(listHiddenStates(changeGroup(shownSettings, 1, { isHidden: false }))).toEqual([
      true,
      false,
      false,
    ]);
  });

  it("shows every track, even those hidden by their group", () => {
    expect(listHiddenStates(showAllTracks(showOnlyGroup(twoGroups, 2)))).toEqual([
      false,
      false,
      false,
    ]);
  });
});
