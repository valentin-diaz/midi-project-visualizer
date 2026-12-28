import { Slider } from "radix-ui";
import { useState } from "react";
import { formatPlaybackTime } from "../shared/format-playback-time";
import { useAnimationFrame } from "../shared/use-animation-frame";
import type { PlaybackClock } from "./playback-clock";
import { togglePlayback } from "./toggle-playback";
import { usePlaybackShortcuts } from "./use-playback-shortcuts";

const SEEK_STEP_SECONDS = 0.01;

interface PlaybackControlsProps {
  clock: PlaybackClock;
  /** Shortcuts listen to the whole window, so a dialog on top must turn them off. */
  areShortcutsEnabled: boolean;
}

export function PlaybackControls({ clock, areShortcutsEnabled }: PlaybackControlsProps) {
  const [positionSeconds, setPositionSeconds] = useState(() => clock.getPositionSeconds());
  const [isPlaying, setIsPlaying] = useState(() => clock.isPlaying());

  // React skips the render when neither value changed, so this costs nothing while paused.
  useAnimationFrame(() => {
    setPositionSeconds(clock.getPositionSeconds());
    setIsPlaying(clock.isPlaying());
  });
  usePlaybackShortcuts(clock, areShortcutsEnabled);

  const positionText = formatPlaybackTime(positionSeconds);
  const durationText = formatPlaybackTime(clock.durationSeconds);
  return (
    <div className="flex items-center gap-4">
      <button
        type="button"
        className="w-20 cursor-pointer rounded border border-outline bg-surface-raised px-3 py-1.5"
        onClick={() => togglePlayback(clock)}
      >
        {isPlaying ? "Pause" : "Play"}
      </button>
      <Slider.Root
        data-testid="seek-bar"
        className="relative flex h-5 flex-1 cursor-pointer touch-none items-center"
        max={clock.durationSeconds}
        step={SEEK_STEP_SECONDS}
        value={[positionSeconds]}
        onValueChange={([newPositionSeconds]) => {
          clock.seekTo(newPositionSeconds);
          setPositionSeconds(newPositionSeconds);
        }}
      >
        <Slider.Track className="relative h-1.5 flex-1 rounded-full bg-outline">
          <Slider.Range className="absolute h-full rounded-full bg-accent" />
        </Slider.Track>
        <Slider.Thumb
          aria-label="Position"
          aria-valuetext={`${positionText} of ${durationText}`}
          className="block size-4 rounded-full bg-content"
        />
      </Slider.Root>
      <p className="text-content-muted tabular-nums">{`${positionText} / ${durationText}`}</p>
    </div>
  );
}
