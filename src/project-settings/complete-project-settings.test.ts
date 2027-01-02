/** Checks that projects saved by older versions of the app get the settings they lack. */

import { expect, it } from "vitest";
import { completeProjectSettings } from "./complete-project-settings";
import type { ProjectSettings, TrackSettings } from "./project-settings";

const defaultTrack: TrackSettings = {
  visibleName: "Violins",
  color: "#559ee7",
  opacityPercentage: 100,
  isHidden: false,
  groupId: null,
  validRange: { lowestPitch: null, highestPitch: null },
};

const defaultSettings: ProjectSettings = {
  tracks: [defaultTrack],
  groups: [],
  keyboardRange: { lowestPitch: 21, highestPitch: 108 },
};

it("keeps every saved setting", () => {
  const savedSettings: ProjectSettings = {
    tracks: [
      {
        visibleName: "Solo",
        color: null,
        opacityPercentage: 0,
        isHidden: true,
        groupId: 1,
        validRange: { lowestPitch: 55, highestPitch: null },
      },
    ],
    groups: [
      { id: 1, visibleName: "Strings", color: "#ff0000", opacityPercentage: 50, isHidden: true },
    ],
    keyboardRange: { lowestPitch: 36, highestPitch: 95 },
  };

  expect(completeProjectSettings(savedSettings, defaultSettings)).toEqual(savedSettings);
});

it("uses the default value of a setting that did not exist when saving", () => {
  const savedSettings = {
    tracks: [{ visibleName: "Solo", color: "#ff0000" }],
  } as unknown as ProjectSettings;

  expect(completeProjectSettings(savedSettings, defaultSettings)).toEqual({
    ...defaultSettings,
    tracks: [{ ...defaultTrack, visibleName: "Solo", color: "#ff0000" }],
  });
});

it("returns one setting per track of the work", () => {
  const settingsOfTwoTracks = { ...defaultSettings, tracks: [defaultTrack, defaultTrack] };

  expect(completeProjectSettings({ ...defaultSettings, tracks: [] }, settingsOfTwoTracks)).toEqual(
    settingsOfTwoTracks,
  );
});
