/** Checks the names, colors, ranges and other settings a work starts with. */

import { expect, it } from "vitest";
import { createDefaultProjectSettings } from "./create-default-project-settings";

const trackColors = ["#559ee7", "#e7cf55"];
const getDefaultTrackColor = (trackIndex: number) => trackColors[trackIndex];

it("starts with the names of the file and the given colors", () => {
  const work = {
    tracks: [
      { name: " Violins ", notes: [] },
      { name: "", notes: [] },
    ],
    durationSeconds: 1,
  };

  expect(createDefaultProjectSettings(work, getDefaultTrackColor)).toEqual({
    tracks: [
      {
        visibleName: "Violins",
        color: "#559ee7",
        opacityPercentage: 100,
        isHidden: false,
        groupId: null,
        validRange: { lowestPitch: null, highestPitch: null },
      },
      {
        visibleName: "Track 2",
        color: "#e7cf55",
        opacityPercentage: 100,
        isHidden: false,
        groupId: null,
        validRange: { lowestPitch: null, highestPitch: null },
      },
    ],
    groups: [],
    keyboardRange: { lowestPitch: 21, highestPitch: 108 },
  });
});

it("writes a name with several lines in one, as text fields do", () => {
  const work = { tracks: [{ name: "Violins\r\nI", notes: [] }], durationSeconds: 1 };

  expect(createDefaultProjectSettings(work, getDefaultTrackColor).tracks[0].visibleName).toBe(
    "Violins I",
  );
});
