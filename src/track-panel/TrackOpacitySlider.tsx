import { Slider } from "radix-ui";

interface TrackOpacitySliderProps {
  trackName: string;
  opacityPercentage: number;
  /** Called many times during a drag, or while a key is held down. */
  onOpacityChange: (newOpacityPercentage: number) => void;
  onOpacityChangeEnd: () => void;
}

export function TrackOpacitySlider({
  trackName,
  opacityPercentage,
  onOpacityChange,
  onOpacityChangeEnd,
}: TrackOpacitySliderProps) {
  const opacityText = `${opacityPercentage}%`;
  return (
    <div className="flex items-center gap-2">
      <Slider.Root
        data-uses-arrow-keys
        className="relative flex h-5 flex-1 cursor-pointer touch-none items-center"
        max={100}
        value={[opacityPercentage]}
        onValueChange={([newOpacityPercentage]) => onOpacityChange(newOpacityPercentage)}
        // Not onValueCommit: it fires on every repetition of a key that is held down.
        onLostPointerCapture={onOpacityChangeEnd}
        onKeyUp={onOpacityChangeEnd}
        onBlur={onOpacityChangeEnd}
      >
        <Slider.Track className="relative h-1 flex-1 rounded-full bg-outline">
          <Slider.Range className="absolute h-full rounded-full bg-accent" />
        </Slider.Track>
        <Slider.Thumb
          aria-label={`Opacity of ${trackName}`}
          aria-valuetext={opacityText}
          className="block size-3.5 rounded-full bg-content"
        />
      </Slider.Root>
      <p className="w-11 text-right text-content-muted tabular-nums">{opacityText}</p>
    </div>
  );
}
