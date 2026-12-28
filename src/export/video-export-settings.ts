/** The file's technical settings. What the video looks like lives in src/video/video-theme.ts. */
export const videoExportSettings = {
  /** H.264, the codec that every common player opens. */
  codec: "avc",
  width: 1920,
  height: 1080,
  framesPerSecond: 60,
  /** What YouTube recommends for 1080p at 60 frames per second. */
  bitsPerSecond: 12_000_000,
} as const;
