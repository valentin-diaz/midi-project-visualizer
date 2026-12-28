import { useEffect, useEffectEvent } from "react";

/** Calls the function before each browser repaint, with the frame's timestamp. */
export function useAnimationFrame(onFrame: (timestampMilliseconds: number) => void) {
  const handleFrame = useEffectEvent(onFrame);

  useEffect(() => {
    let requestId = requestAnimationFrame(function runFrame(timestampMilliseconds) {
      handleFrame(timestampMilliseconds);
      requestId = requestAnimationFrame(runFrame);
    });
    return () => cancelAnimationFrame(requestId);
  }, []);
}
