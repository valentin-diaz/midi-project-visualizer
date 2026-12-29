import { useEffect, useEffectEvent, useState } from "react";

/**
 * Returns the value from before the pointer was pressed until its click has been
 * handled. Use it for what moves the controls: if one moves between the press
 * and the release, the browser doesn't click it.
 */
export function useValueHeldWhilePressing<Value>(value: Value): Value {
  const [heldValue, setHeldValue] = useState<{ value: Value } | null>(null);
  const holdCurrentValue = useEffectEvent(() => setHeldValue({ value }));

  useEffect(() => {
    let releaseTimer: number | undefined;

    function handlePress() {
      clearTimeout(releaseTimer);
      holdCurrentValue();
    }

    function handleRelease() {
      // The click comes right after the release, before any timer.
      releaseTimer = window.setTimeout(() => setHeldValue(null), 0);
    }

    window.addEventListener("pointerdown", handlePress, { capture: true });
    window.addEventListener("pointerup", handleRelease, { capture: true });
    window.addEventListener("pointercancel", handleRelease, { capture: true });
    return () => {
      clearTimeout(releaseTimer);
      window.removeEventListener("pointerdown", handlePress, { capture: true });
      window.removeEventListener("pointerup", handleRelease, { capture: true });
      window.removeEventListener("pointercancel", handleRelease, { capture: true });
    };
  }, []);

  return heldValue ? heldValue.value : value;
}
