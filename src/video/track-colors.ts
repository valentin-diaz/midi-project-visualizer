import type { VideoTheme } from "./video-theme";

/** Returns a CSS color whose hue is far from those of the neighboring tracks. */
export function createTrackColor(
  trackIndex: number,
  { firstHue, hueStep, saturation, lightness }: VideoTheme["trackColors"],
): string {
  const hue = (firstHue + trackIndex * hueStep) % 360;
  return `hsl(${hue.toFixed(3)}, ${saturation}%, ${lightness}%)`;
}
