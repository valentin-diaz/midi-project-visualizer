/** Checks how a track looks in the video, given its settings. */

import { expect, it } from "vitest";
import { computeTrackStyles } from "./compute-track-styles";

it("uses the settings of each track", () => {
  const settings = {
    tracks: [
      { visibleName: "Violins", color: "#0000ff", opacityPercentage: 80, isHidden: false },
      { visibleName: "Flute", color: "#00ff00", opacityPercentage: 100, isHidden: true },
    ],
  };

  expect(computeTrackStyles(settings)).toEqual([
    { color: "#0000ff", opacityPercentage: 80, isHidden: false },
    { color: "#00ff00", opacityPercentage: 100, isHidden: true },
  ]);
});
