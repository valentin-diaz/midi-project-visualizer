import { canEncodeVideo, Quality } from "mediabunny";
import { useEffect, useState } from "react";
import { videoExportSettings } from "./video-export-settings";

async function canExportVideo(): Promise<boolean> {
  if (!("showSaveFilePicker" in window)) {
    return false;
  }
  const { codec, width, height, framesPerSecond, bitsPerSecond } = videoExportSettings;
  return canEncodeVideo(codec, {
    width,
    height,
    frameRate: framesPerSecond,
    quality: new Quality({ bitrate: bitsPerSecond }),
  });
}

/** Returns null until the browser answers. */
export function useVideoExportAvailability(): boolean | null {
  const [isAvailable, setIsAvailable] = useState<boolean | null>(null);

  useEffect(() => {
    canExportVideo().then(setIsAvailable, () => setIsAvailable(false));
  }, []);

  return isAvailable;
}
