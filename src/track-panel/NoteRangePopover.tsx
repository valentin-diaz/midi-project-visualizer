/** The small window that gives the selected tracks of the track panel the same range of notes. */

import { Popover } from "radix-ui";
import { type MouseEvent, useState } from "react";
import { changePitchLimits } from "../project-settings/note-ranges";
import type { PitchLimits } from "../project-settings/project-settings";
import { blockRepeatedClick } from "../shared/block-repeated-click";
import { PitchRangeInputs } from "../shared/PitchRangeInputs";

const BUTTON_CLASSES = "shrink-0 cursor-pointer rounded border border-outline px-2 py-0.5 text-sm";

interface NoteRangePopoverProps {
  /** What the selected tracks have in common. An end where they differ is missing. */
  sharedLimits: Partial<PitchLimits>;
  /** An end that the change doesn't mention stays as it is in each track. */
  onValidRangeChange: (change: Partial<PitchLimits>) => void;
}

export function NoteRangePopover({ sharedLimits, onValidRangeChange }: NoteRangePopoverProps) {
  return (
    <Popover.Root>
      <Popover.Trigger className={BUTTON_CLASSES}>Notes…</Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          aria-label="Notes of the selected tracks"
          align="end"
          sideOffset={4}
          className="flex w-64 flex-col gap-3 rounded border border-outline bg-surface-raised p-3 text-content text-sm"
        >
          <NoteRangeFields sharedLimits={sharedLimits} onValidRangeChange={onValidRangeChange} />
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}

/** Apart from the window, so that the fields start again each time it opens. */
function NoteRangeFields({ sharedLimits, onValidRangeChange }: NoteRangePopoverProps) {
  /** Here null means that the field is empty: there is no limit, or the tracks differ. */
  const [initialRange] = useState<PitchLimits>({
    lowestPitch: sharedLimits.lowestPitch ?? null,
    highestPitch: sharedLimits.highestPitch ?? null,
  });
  const [writtenRange, setWrittenRange] = useState(initialRange);

  function changeWrittenRange(change: Partial<PitchLimits>) {
    setWrittenRange((currentRange) => changePitchLimits(currentRange, change));
  }

  function applyWrittenRange(event: MouseEvent) {
    // The window closes with the first click, and would leave the second one to the tracks.
    blockRepeatedClick(event);
    const { lowestPitch, highestPitch } = writtenRange;
    // Only what was changed, so that the tracks that differ keep their own limits.
    onValidRangeChange({
      ...(lowestPitch !== initialRange.lowestPitch && { lowestPitch }),
      ...(highestPitch !== initialRange.highestPitch && { highestPitch }),
    });
  }

  function removeLimits(event: MouseEvent) {
    blockRepeatedClick(event);
    onValidRangeChange({ lowestPitch: null, highestPitch: null });
  }

  return (
    <>
      <PitchRangeInputs
        ownerName="the selected tracks"
        lowestPitch={writtenRange.lowestPitch}
        highestPitch={writtenRange.highestPitch}
        lowestPlaceholder={sharedLimits.lowestPitch === undefined ? "Mixed" : undefined}
        highestPlaceholder={sharedLimits.highestPitch === undefined ? "Mixed" : undefined}
        onLowestPitchChange={(newPitch) => changeWrittenRange({ lowestPitch: newPitch })}
        onHighestPitchChange={(newPitch) => changeWrittenRange({ highestPitch: newPitch })}
      />
      <p className="text-content-muted">
        Notes outside this range are not shown. Only the fields you change are applied.
      </p>
      <div className="flex justify-between">
        <Popover.Close className={BUTTON_CLASSES} onClick={removeLimits}>
          Show all notes
        </Popover.Close>
        <Popover.Close className={BUTTON_CLASSES} onClick={applyWrittenRange}>
          Apply
        </Popover.Close>
      </div>
    </>
  );
}
