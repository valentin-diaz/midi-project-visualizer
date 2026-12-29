import type { VideoTheme } from "./video-theme";

/** Returns a color such as "#559ee7", whose hue is far from those of the neighboring tracks. */
export function createTrackColor(
  trackIndex: number,
  { firstHue, hueStep, saturation, lightness }: VideoTheme["trackColors"],
): string {
  const hue = (firstHue + trackIndex * hueStep) % 360;
  return convertHslToHex(hue, saturation / 100, lightness / 100);
}

/** The browser's color picker only accepts hexadecimal colors. The formula comes from CSS Color 4. */
function convertHslToHex(hue: number, saturation: number, lightness: number): string {
  const amplitude = saturation * Math.min(lightness, 1 - lightness);
  const channels = [0, 8, 4].map((offset) => {
    const position = (offset + hue / 30) % 12;
    const channel = lightness - amplitude * Math.max(Math.min(position - 3, 9 - position, 1), -1);
    return Math.round(channel * 255)
      .toString(16)
      .padStart(2, "0");
  });
  return `#${channels.join("")}`;
}
