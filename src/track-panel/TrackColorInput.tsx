import { useEffect, useEffectEvent, useRef } from "react";

interface TrackColorInputProps {
  trackName: string;
  color: string;
  /** Called many times while the user moves around the color picker. */
  onColorChange: (newColor: string) => void;
  onColorChangeEnd: () => void;
}

export function TrackColorInput({
  trackName,
  color,
  onColorChange,
  onColorChangeEnd,
}: TrackColorInputProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const notifyColorChangeEnd = useEffectEvent(onColorChangeEnd);

  // React's onChange is the browser's "input" event. The browser's own "change" event, which
  // means that the picker was closed, can only be heard this way.
  useEffect(() => {
    const input = inputRef.current;
    function handlePickerClosed() {
      notifyColorChangeEnd();
    }
    input?.addEventListener("change", handlePickerClosed);
    return () => input?.removeEventListener("change", handlePickerClosed);
  }, []);

  return (
    <input
      ref={inputRef}
      type="color"
      aria-label={`Color of ${trackName}`}
      value={color}
      className="h-7 w-9 shrink-0 cursor-pointer rounded border border-outline bg-transparent p-0.5"
      onChange={(event) => onColorChange(event.target.value)}
      onBlur={onColorChangeEnd}
    />
  );
}
