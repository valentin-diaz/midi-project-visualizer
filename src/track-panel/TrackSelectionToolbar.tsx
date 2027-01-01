/** The bar above the tracks. It selects them, and offers what can be done with the selection. */

import type { MouseEvent } from "react";
import { isRepeatedClick } from "../shared/is-repeated-click";
import { SelectionCheckbox } from "./SelectionCheckbox";

const BUTTON_CLASSES = "shrink-0 cursor-pointer rounded border border-outline px-2 py-0.5 text-sm";

interface TrackSelectionToolbarProps {
  /** The tracks that match the search, or all of them, even in collapsed groups. */
  foundTrackIndexes: readonly number[];
  /** May include tracks that the search leaves out. */
  selectedTrackIndexes: ReadonlySet<number>;
  onSelectionChange: (trackIndexes: readonly number[], isSelected: boolean) => void;
  onSelectionClear: () => void;
  /** Creates it with the selected tracks, or empty when there are none. */
  onGroupCreate: () => void;
}

export function TrackSelectionToolbar({
  foundTrackIndexes,
  selectedTrackIndexes,
  onSelectionChange,
  onSelectionClear,
  onGroupCreate,
}: TrackSelectionToolbarProps) {
  const selectedFoundCount = foundTrackIndexes.filter((trackIndex) =>
    selectedTrackIndexes.has(trackIndex),
  ).length;
  const areAllSelected =
    foundTrackIndexes.length > 0 && selectedFoundCount === foundTrackIndexes.length;

  // Once the selection is cleared, "New group" takes the place of "Clear".
  function handleNewGroupClick(event: MouseEvent) {
    if (!isRepeatedClick(event)) {
      onGroupCreate();
    }
  }

  return (
    <div className="flex items-center gap-2 px-3 pb-3">
      <SelectionCheckbox
        label="Select all"
        isChecked={areAllSelected}
        isPartlyChecked={selectedFoundCount > 0 && !areAllSelected}
        isDisabled={foundTrackIndexes.length === 0}
        onCheckedChange={(isChecked) => onSelectionChange(foundTrackIndexes, isChecked)}
      />
      <p className="min-w-0 flex-1 text-content-muted text-sm">
        {selectedTrackIndexes.size > 0 ? `${selectedTrackIndexes.size} selected` : "Select all"}
      </p>
      <button type="button" className={BUTTON_CLASSES} onClick={handleNewGroupClick}>
        New group
      </button>
      {selectedTrackIndexes.size > 0 && (
        <button type="button" className={BUTTON_CLASSES} onClick={onSelectionClear}>
          Clear
        </button>
      )}
    </div>
  );
}
