import { useRef, useState } from "react";
import type { PlaybackClock } from "../playback/playback-clock";
import { useAnimationFrame } from "../shared/use-animation-frame";
import { FrameTimingRecorder, type FrameTimingSummary } from "./frame-timing-recorder";

const DISPLAY_INTERVAL_MILLISECONDS = 500;

export function isFrameTimingRequested(): boolean {
  return new URLSearchParams(window.location.search).has("stats");
}

/** Measures while the work plays, and starts over each time playback starts. */
export function FrameTimingOverlay({ clock }: { clock: PlaybackClock }) {
  const recorderRef = useRef<FrameTimingRecorder | null>(null);
  const lastDisplayRef = useRef(0);
  const [summary, setSummary] = useState<FrameTimingSummary | null>(null);

  useAnimationFrame((timestampMilliseconds) => {
    if (!clock.isPlaying()) {
      if (recorderRef.current) {
        setSummary(recorderRef.current.summarize());
        recorderRef.current = null;
      }
      return;
    }
    recorderRef.current ??= new FrameTimingRecorder();
    recorderRef.current.recordFrame(timestampMilliseconds);
    if (timestampMilliseconds - lastDisplayRef.current >= DISPLAY_INTERVAL_MILLISECONDS) {
      lastDisplayRef.current = timestampMilliseconds;
      setSummary(recorderRef.current.summarize());
    }
  });

  return (
    <p className="text-content-muted tabular-nums">
      {summary
        ? `${summary.averageFramesPerSecond.toFixed(1)} fps · ${summary.onTimePercentage.toFixed(1)}% on time · ${summary.frameCount} frames`
        : "Press Play to measure"}
    </p>
  );
}
