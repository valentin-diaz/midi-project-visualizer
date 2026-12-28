/**
 * The only place that defines what the video looks like. Sizes are in pixels of
 * the frame below; the renderer scales them to the real resolution. The app's
 * interface has its own theme in src/styles/interface-theme.css.
 */
export interface VideoTheme {
  frame: { width: number; height: number };
  backgroundColor: string;
  nowLine: { color: string; thickness: number; distanceFromBottom: number };
  notes: {
    /** Seconds of music between the top of the frame and the "now" line. */
    visibleSecondsAhead: number;
    /** Empty space around each note, so that repeated notes look separate. */
    gap: number;
    /** Keeps very short notes, such as percussion, visible. */
    minimumHeight: number;
  };
  trackColors: {
    /** Hue of the first track, in degrees. */
    firstHue: number;
    /** Degrees between one track and the next. The golden angle never repeats a hue. */
    hueStep: number;
    /** Percentages. */
    saturation: number;
    lightness: number;
  };
}

export const videoTheme: VideoTheme = {
  frame: { width: 1920, height: 1080 },
  backgroundColor: "#0b0d12",
  nowLine: { color: "#ffffff", thickness: 3, distanceFromBottom: 162 },
  notes: { visibleSecondsAhead: 4, gap: 2, minimumHeight: 8 },
  trackColors: { firstHue: 210, hueStep: 137.508, saturation: 75, lightness: 62 },
};
