/** One track of the track panel, with the controls that change its look. */

import { memo } from "react";
import type { MusicalTrack } from "../midi/musical-work";
import { computeTrackStyle } from "../project-settings/compute-track-styles";
import {
  changeValidRanges,
  computeShownRange,
  countNotesOutsideValidRange,
} from "../project-settings/note-ranges";
import {
  changeTrack,
  type PitchLimits,
  showOnlyTrack,
  type TrackGroup,
  type TrackSettings,
} from "../project-settings/project-settings";
import type { ProjectSettingsEditor } from "../project-settings/project-settings-editor";
import { blockRepeatedClick } from "../shared/block-repeated-click";
import { isRepeatedClick } from "../shared/is-repeated-click";
import { NameInput } from "../shared/NameInput";
import { PitchRangeInputs } from "../shared/PitchRangeInputs";
import { ColorInput } from "./ColorInput";
import { OpacitySlider } from "./OpacitySlider";
import { SelectionCheckbox } from "./SelectionCheckbox";

const BUTTON_CLASSES = "shrink-0 cursor-pointer rounded border border-outline px-2 py-0.5 text-sm";
const RESTORE_BUTTON_CLASSES = "cursor-pointer text-accent text-sm underline";

interface TrackRowProps {
  editor: ProjectSettingsEditor;
  trackIndex: number;
  track: TrackSettings;
  /** The track as the MIDI file has it. */
  originalTrack: MusicalTrack;
  /** Null when the track is in no group. */
  group: TrackGroup | null;
  defaultName: string;
  isOriginalNameShown: boolean;
  /** Whether to tell how many notes the valid range leaves out. */
  isLeftOutCountShown: boolean;
  isSelected: boolean;
  onSelectionChange: (trackIndexes: readonly number[], isSelected: boolean) => void;
}

/** Memoized: dragging a control of one track must not redraw the other 99. */
export const TrackRow = memo(function TrackRow({
  editor,
  trackIndex,
  track,
  originalTrack,
  group,
  defaultName,
  isOriginalNameShown,
  isLeftOutCountShown,
  isSelected,
  onSelectionChange,
}: TrackRowProps) {
  const { visibleName, isHidden, validRange } = track;
  const style = computeTrackStyle(track, group);
  const shownRange = computeShownRange(originalTrack, validRange);
  const hasOwnColor = group !== null && track.color !== null;
  const hasOwnOpacity = group !== null && track.opacityPercentage !== null;

  function changeInOneStep(change: Partial<TrackSettings>) {
    editor.apply((settings) => changeTrack(settings, trackIndex, change));
  }

  function changeContinuously(change: Partial<TrackSettings>) {
    editor.applyContinuously((settings) => changeTrack(settings, trackIndex, change));
  }

  function finishChange() {
    editor.finishContinuousChange();
  }

  function changeValidRange(change: Partial<PitchLimits>) {
    editor.apply((settings) => changeValidRanges(settings, [trackIndex], change));
  }

  return (
    <li
      className={`flex flex-col gap-1 border-t border-outline py-2 pr-3 ${group ? "pl-6" : "pl-3"} ${style.isHidden ? "opacity-60" : ""}`}
    >
      <div className="flex items-center gap-2">
        <SelectionCheckbox
          label={`Select ${visibleName}`}
          isChecked={isSelected}
          onCheckedChange={(isChecked) => onSelectionChange([trackIndex], isChecked)}
        />
        <ColorInput
          ownerName={visibleName}
          color={style.color}
          onColorChange={(newColor) => changeContinuously({ color: newColor })}
          onColorChangeEnd={finishChange}
        />
        <NameInput
          name={visibleName}
          nameWhenEmpty={defaultName}
          onRename={(newName) => changeInOneStep({ visibleName: newName })}
        />
        <button
          type="button"
          aria-label={`${isHidden ? "Show" : "Hide"} ${visibleName}`}
          className={BUTTON_CLASSES}
          onClick={() => changeInOneStep({ isHidden: !isHidden })}
        >
          {isHidden ? "Show" : "Hide"}
        </button>
        <button
          type="button"
          aria-label={`Show only ${visibleName}`}
          className={BUTTON_CLASSES}
          onClick={() => editor.apply((settings) => showOnlyTrack(settings, trackIndex))}
        >
          Only
        </button>
      </div>
      {isOriginalNameShown && (
        <p className="truncate text-content-muted text-sm">{`Originally ${defaultName}`}</p>
      )}
      <div className="flex items-center gap-2 text-sm">
        <p className="text-content-muted">Notes</p>
        <PitchRangeInputs
          ownerName={visibleName}
          lowestPitch={shownRange.lowestPitch}
          highestPitch={shownRange.highestPitch}
          isLowestAutomatic={validRange.lowestPitch === null}
          isHighestAutomatic={validRange.highestPitch === null}
          onLowestPitchChange={(newPitch) => changeValidRange({ lowestPitch: newPitch })}
          onHighestPitchChange={(newPitch) => changeValidRange({ highestPitch: newPitch })}
        />
      </div>
      {isLeftOutCountShown && (
        <div className="flex gap-4 text-sm">
          <p className="text-content-muted">
            {describeLeftOutNotes(countNotesOutsideValidRange(originalTrack, validRange))}
          </p>
          <button
            type="button"
            aria-label={`Show all notes of ${visibleName}`}
            className={RESTORE_BUTTON_CLASSES}
            onClick={(event) => {
              // This line disappears, and the next track would get the second click.
              blockRepeatedClick(event);
              changeValidRange({ lowestPitch: null, highestPitch: null });
            }}
          >
            Show all notes
          </button>
        </div>
      )}
      <OpacitySlider
        ownerName={visibleName}
        opacityPercentage={style.opacityPercentage}
        onOpacityChange={(newOpacityPercentage) =>
          changeContinuously({ opacityPercentage: newOpacityPercentage })
        }
        onOpacityChangeEnd={finishChange}
      />
      {(hasOwnColor || hasOwnOpacity) && (
        // Below the slider, so that it doesn't move when this appears during a drag.
        <div className="flex gap-4">
          {hasOwnColor && (
            <button
              type="button"
              aria-label={`Use group color for ${visibleName}`}
              className={RESTORE_BUTTON_CLASSES}
              onClick={() => changeInOneStep({ color: null })}
            >
              Use group color
            </button>
          )}
          {hasOwnOpacity && (
            <button
              type="button"
              aria-label={`Use group opacity for ${visibleName}`}
              className={RESTORE_BUTTON_CLASSES}
              onClick={(event) => {
                // It moves to the place of "Use group color" when that one disappears.
                if (!isRepeatedClick(event)) {
                  changeInOneStep({ opacityPercentage: null });
                }
              }}
            >
              Use group opacity
            </button>
          )}
        </div>
      )}
    </li>
  );
});

function describeLeftOutNotes(noteCount: number): string {
  return noteCount === 1 ? "1 note left out" : `${noteCount} notes left out`;
}
