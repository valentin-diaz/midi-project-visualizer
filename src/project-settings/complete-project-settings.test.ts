/** Checks that projects saved by older versions of the app get the settings they lack. */

import { expect, it } from "vitest";
import { completeProjectSettings } from "./complete-project-settings";
import type { ProjectSettings, TrackSettings } from "./project-settings";

const defaultTrack: TrackSettings = {
  visibleName: "Violins",
  color: "#559ee7",
  opacityPercentage: 100,
  isHidden: false,
};

it("keeps every saved setting", () => {
  const savedSettings: ProjectSettings = {
    tracks: [{ visibleName: "Solo", color: "#ff0000", opacityPercentage: 0, isHidden: true }],
  };

  expect(completeProjectSettings(savedSettings, { tracks: [defaultTrack] })).toEqual(savedSettings);
});

it("uses the default value of a setting that did not exist when saving", () => {
  const savedSettings = {
    tracks: [{ visibleName: "Solo", color: "#ff0000" }],
  } as unknown as ProjectSettings;

  expect(completeProjectSettings(savedSettings, { tracks: [defaultTrack] })).toEqual({
    tracks: [{ visibleName: "Solo", color: "#ff0000", opacityPercentage: 100, isHidden: false }],
  });
});

it("returns one setting per track of the work", () => {
  const defaultSettings = { tracks: [defaultTrack, defaultTrack] };

  expect(completeProjectSettings({ tracks: [] }, defaultSettings)).toEqual(defaultSettings);
});
