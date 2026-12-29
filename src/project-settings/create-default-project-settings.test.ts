import { expect, it } from "vitest";
import { createTrackColor } from "../video/track-colors";
import { videoTheme } from "../video/video-theme";
import { createDefaultProjectSettings } from "./create-default-project-settings";

it("starts with the names of the file and the colors of the theme", () => {
  const work = {
    tracks: [
      { name: " Violins ", notes: [] },
      { name: "", notes: [] },
    ],
    durationSeconds: 1,
  };

  expect(createDefaultProjectSettings(work, videoTheme)).toEqual({
    tracks: [
      {
        visibleName: "Violins",
        color: createTrackColor(0, videoTheme.trackColors),
        opacityPercentage: 100,
        isHidden: false,
      },
      {
        visibleName: "Track 2",
        color: createTrackColor(1, videoTheme.trackColors),
        opacityPercentage: 100,
        isHidden: false,
      },
    ],
  });
});

it("writes a name with several lines in one, as text fields do", () => {
  const work = { tracks: [{ name: "Violins\r\nI", notes: [] }], durationSeconds: 1 };

  expect(createDefaultProjectSettings(work, videoTheme).tracks[0].visibleName).toBe("Violins I");
});
