/** Checks the changes to the look of the tracks, and which ones are shown. */

import { expect, it } from "vitest";
import {
  changeTrack,
  type ProjectSettings,
  showAllTracks,
  showOnlyTrack,
  type TrackSettings,
} from "./project-settings";

function createTrack(visibleName: string): TrackSettings {
  return {
    visibleName,
    color: "#559ee7",
    opacityPercentage: 100,
    isHidden: false,
    groupId: null,
  };
}

const settings: ProjectSettings = {
  tracks: [createTrack("Violins"), createTrack("Violas"), createTrack("Cellos")],
  groups: [],
};

function listHiddenStates({ tracks }: ProjectSettings): boolean[] {
  return tracks.map((track) => track.isHidden);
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
