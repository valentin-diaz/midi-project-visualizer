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
};

it("keeps every saved setting", () => {
  const savedSettings: ProjectSettings = {
    tracks: [
      { visibleName: "Solo", color: null, opacityPercentage: 0, isHidden: true, groupId: 1 },
    ],
    groups: [
      { id: 1, visibleName: "Strings", color: "#ff0000", opacityPercentage: 50, isHidden: true },
    ],
  };

  expect(completeProjectSettings(savedSettings, { tracks: [defaultTrack], groups: [] })).toEqual(
    savedSettings,
  );
});

it("uses the default value of a setting that did not exist when saving", () => {
  const savedSettings = {
    tracks: [{ visibleName: "Solo", color: "#ff0000" }],
  } as unknown as ProjectSettings;

  expect(completeProjectSettings(savedSettings, { tracks: [defaultTrack], groups: [] })).toEqual({
    tracks: [{ ...defaultTrack, visibleName: "Solo", color: "#ff0000" }],
    groups: [],
  });
});

it("returns one setting per track of the work", () => {
  const defaultSettings = { tracks: [defaultTrack, defaultTrack], groups: [] };

  expect(completeProjectSettings({ tracks: [], groups: [] }, defaultSettings)).toEqual(
    defaultSettings,
  );
});
