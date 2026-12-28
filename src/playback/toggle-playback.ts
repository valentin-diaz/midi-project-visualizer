import type { PlaybackClock } from "./playback-clock";

export function togglePlayback(clock: PlaybackClock) {
  if (clock.isPlaying()) {
    clock.pause();
  } else {
    clock.play();
  }
}
