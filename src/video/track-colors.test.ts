import { expect, it } from "vitest";
import { createTrackColor } from "./track-colors";
import { videoTheme } from "./video-theme";

it("starts with the first hue of the theme", () => {
  const trackColors = { firstHue: 210, hueStep: 100, saturation: 75, lightness: 62 };

  expect(createTrackColor(0, trackColors)).toBe("hsl(210.000, 75%, 62%)");
  expect(createTrackColor(2, trackColors)).toBe("hsl(50.000, 75%, 62%)");
});

it("gives 100 tracks different colors", () => {
  const colors = Array.from({ length: 100 }, (_, trackIndex) =>
    createTrackColor(trackIndex, videoTheme.trackColors),
  );

  expect(new Set(colors).size).toBe(100);
});
