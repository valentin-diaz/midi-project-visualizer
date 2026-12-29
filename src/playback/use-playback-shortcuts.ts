import { useEffect } from "react";
import { isTypingText, usesArrowKeys } from "../shared/focused-control";
import type { PlaybackClock } from "./playback-clock";
import { togglePlayback } from "./toggle-playback";

const JUMP_SECONDS = 5;

export function usePlaybackShortcuts(clock: PlaybackClock, isEnabled: boolean) {
  useEffect(() => {
    if (!isEnabled) {
      return;
    }

    function runShortcut(event: KeyboardEvent): boolean {
      switch (event.key) {
        case " ":
          // Holding the key down must not toggle playback over and over.
          if (!event.repeat) {
            togglePlayback(clock);
          }
          return true;
        case "ArrowLeft":
          clock.seekTo(clock.getPositionSeconds() - JUMP_SECONDS);
          return true;
        case "ArrowRight":
          clock.seekTo(clock.getPositionSeconds() + JUMP_SECONDS);
          return true;
        case "Home":
          clock.seekTo(0);
          return true;
        default:
          return false;
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      // The space bar plays the work even from a control that uses the arrows.
      const isKeyForFocusedControl =
        isTypingText(event.target) || (event.key !== " " && usesArrowKeys(event.target));
      const hasModifier = event.ctrlKey || event.metaKey || event.altKey || event.shiftKey;
      if (!isKeyForFocusedControl && !hasModifier && runShortcut(event)) {
        // Keeps the focused button or slider from also reacting to the key.
        event.preventDefault();
        event.stopPropagation();
      }
    }

    window.addEventListener("keydown", handleKeyDown, { capture: true });
    return () => window.removeEventListener("keydown", handleKeyDown, { capture: true });
  }, [clock, isEnabled]);
}
