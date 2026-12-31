/** The control that changes the opacity of a track or a group in the track panel. */

import { Slider } from "radix-ui";
import { useRef } from "react";

interface OpacitySliderProps {
  /** What has the opacity, such as "Violins". Screen readers say it. */
  ownerName: string;
  opacityPercentage: number;
  /** Called many times during a drag, or while a key is held down. */
  onOpacityChange: (newOpacityPercentage: number) => void;
  onOpacityChangeEnd: () => void;
}

export function OpacitySlider({
  ownerName,
  opacityPercentage,
  onOpacityChange,
  onOpacityChangeEnd,
}: OpacitySliderProps) {
  const isDraggingRef = useRef(false);

  function handlePointerRelease() {
    isDraggingRef.current = false;
    onOpacityChangeEnd();
  }

  function handleKeyUp() {
    // During a drag, a key such as the space bar must not split it into two changes.
    if (!isDraggingRef.current) {
      onOpacityChangeEnd();
    }
  }

  const opacityText = `${opacityPercentage}%`;
  return (
    <div className="flex items-center gap-2">
      <Slider.Root
        data-uses-arrow-keys
        className="relative flex h-5 flex-1 cursor-pointer touch-none items-center"
        max={100}
        value={[opacityPercentage]}
        onValueChange={([newOpacityPercentage]) => onOpacityChange(newOpacityPercentage)}
        onPointerDown={(event) => {
          // The slider only follows the main button.
          isDraggingRef.current = event.button === 0;
        }}
        // Not onValueCommit: it fires on every repetition of a key that is held down.
        onLostPointerCapture={handlePointerRelease}
        onKeyUp={handleKeyUp}
        onBlur={onOpacityChangeEnd}
      >
        <Slider.Track className="relative h-1 flex-1 rounded-full bg-outline">
          <Slider.Range className="absolute h-full rounded-full bg-accent" />
        </Slider.Track>
        <Slider.Thumb
          aria-label={`Opacity of ${ownerName}`}
          aria-valuetext={opacityText}
          className="block size-3.5 rounded-full bg-content"
        />
      </Slider.Root>
      <p className="w-11 text-right text-content-muted tabular-nums">{opacityText}</p>
    </div>
  );
}
