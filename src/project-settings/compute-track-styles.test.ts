/** Checks how a track looks in the video, given its settings and those of its group. */

import { expect, it } from "vitest";
import { computeTrackStyle, computeTrackStyles } from "./compute-track-styles";
import type { TrackGroup, TrackSettings } from "./project-settings";

const strings: TrackGroup = {
  id: 1,
  visibleName: "Strings",
  color: "#0000ff",
  opacityPercentage: 50,
  isHidden: false,
};

const trackThatInherits: TrackSettings = {
  visibleName: "Violins",
  color: null,
  opacityPercentage: null,
  isHidden: false,
  groupId: 1,
  validRange: { lowestPitch: null, highestPitch: null },
};

it("uses the look of the group, except for what the track has of its own", () => {
  const settings = {
    tracks: [
      trackThatInherits,
      { ...trackThatInherits, color: "#000088" },
      { ...trackThatInherits, opacityPercentage: 80 },
      { ...trackThatInherits, color: "#00ff00", opacityPercentage: 100, groupId: null },
    ],
    groups: [strings],
    keyboardRange: { lowestPitch: 21, highestPitch: 108 },
  };

  expect(computeTrackStyles(settings)).toEqual([
    { color: "#0000ff", opacityPercentage: 50, isHidden: false },
    { color: "#000088", opacityPercentage: 50, isHidden: false },
    // Its own opacity replaces the group's: they are not multiplied.
    { color: "#0000ff", opacityPercentage: 80, isHidden: false },
    { color: "#00ff00", opacityPercentage: 100, isHidden: false },
  ]);
});

it("keeps an own opacity of zero", () => {
  expect(
    computeTrackStyle({ ...trackThatInherits, opacityPercentage: 0 }, strings).opacityPercentage,
  ).toBe(0);
});

it.each([
  { isTrackHidden: false, isGroupHidden: false, isHidden: false },
  { isTrackHidden: true, isGroupHidden: false, isHidden: true },
  { isTrackHidden: false, isGroupHidden: true, isHidden: true },
  { isTrackHidden: true, isGroupHidden: true, isHidden: true },
])("hides a track when it or its group is hidden: %o", (visibility) => {
  const track = { ...trackThatInherits, isHidden: visibility.isTrackHidden };
  const group = { ...strings, isHidden: visibility.isGroupHidden };

  expect(computeTrackStyle(track, group).isHidden).toBe(visibility.isHidden);
});
