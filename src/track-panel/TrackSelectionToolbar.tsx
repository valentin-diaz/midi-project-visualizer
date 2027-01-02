/** The bar above the tracks. It selects them, and offers what can be done with the selection. */

import { type MouseEvent, useRef } from "react";
import type { PitchLimits, TrackGroup } from "../project-settings/project-settings";
import { isRepeatedClick } from "../shared/is-repeated-click";
import { MoveTracksMenu } from "./MoveTracksMenu";
import { NoteRangePopover } from "./NoteRangePopover";
import { SelectionCheckbox } from "./SelectionCheckbox";

const BUTTON_CLASSES = "shrink-0 cursor-pointer rounded border border-outline px-2 py-0.5 text-sm";

interface TrackSelectionToolbarProps {
  groups: readonly TrackGroup[];
  /** The tracks that match the search, or all of them, even in collapsed groups. */
  foundTrackIndexes: readonly number[];
  /** May include tracks that the search leaves out. */
  selectedTrackIndexes: ReadonlySet<number>;
  onSelectionChange: (trackIndexes: readonly number[], isSelected: boolean) => void;
  onSelectionClear: () => void;
  /** Creates it with the selected tracks, or empty when there are none. */
  onGroupCreate: () => void;
  /** Null takes the selected tracks out of their groups. */
  onMove: (groupId: number | null) => void;
  /** The range that the selected tracks share. An end where they differ is missing. */
  sharedLimits: Partial<PitchLimits>;
  /** Changes the range of the selected tracks, which stay selected. */
  onValidRangeChange: (change: Partial<PitchLimits>) => void;
  onNoteRangeOpenChange: (isOpen: boolean) => void;
}

export function TrackSelectionToolbar({
  groups,
  foundTrackIndexes,
  selectedTrackIndexes,
  onSelectionChange,
  onSelectionClear,
  onGroupCreate,
  onMove,
  sharedLimits,
  onValidRangeChange,
  onNoteRangeOpenChange,
}: TrackSelectionToolbarProps) {
  const selectAllRef = useRef<HTMLInputElement>(null);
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

  // The menu disappears with the selection. Without this, the keyboard would go back to the
  // top of the page.
  function handleMove(groupId: number | null) {
    onMove(groupId);
    selectAllRef.current?.focus();
  }

  return (
    <div className="flex items-center gap-2 px-3 pb-3">
      <SelectionCheckbox
        ref={selectAllRef}
        label="Select all"
        isChecked={areAllSelected}
        isPartlyChecked={selectedFoundCount > 0 && !areAllSelected}
        isDisabled={foundTrackIndexes.length === 0}
        onCheckedChange={(isChecked) => onSelectionChange(foundTrackIndexes, isChecked)}
      />
      <p className="min-w-0 flex-1 text-content-muted text-sm">
        {selectedTrackIndexes.size > 0 ? `${selectedTrackIndexes.size} selected` : "Select all"}
      </p>
      {selectedTrackIndexes.size > 0 ? (
        <>
          <MoveTracksMenu groups={groups} onMoveToNewGroup={onGroupCreate} onMove={handleMove} />
          <NoteRangePopover
            sharedLimits={sharedLimits}
            onValidRangeChange={onValidRangeChange}
            onOpenChange={onNoteRangeOpenChange}
          />
          <button type="button" className={BUTTON_CLASSES} onClick={onSelectionClear}>
            Clear
          </button>
        </>
      ) : (
        <button type="button" className={BUTTON_CLASSES} onClick={handleNewGroupClick}>
          New group
        </button>
      )}
    </div>
  );
}
