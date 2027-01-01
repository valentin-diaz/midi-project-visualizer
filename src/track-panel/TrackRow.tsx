/** One track of the track panel, with the controls that change its look. */

import { memo } from "react";
import { computeTrackStyle } from "../project-settings/compute-track-styles";
import {
  changeTrack,
  showOnlyTrack,
  type TrackGroup,
  type TrackSettings,
} from "../project-settings/project-settings";
import type { ProjectSettingsEditor } from "../project-settings/project-settings-editor";
import { isRepeatedClick } from "../shared/is-repeated-click";
import { NameInput } from "../shared/NameInput";
import { ColorInput } from "./ColorInput";
import { OpacitySlider } from "./OpacitySlider";
import { SelectionCheckbox } from "./SelectionCheckbox";

const BUTTON_CLASSES = "shrink-0 cursor-pointer rounded border border-outline px-2 py-0.5 text-sm";
const RESTORE_BUTTON_CLASSES = "cursor-pointer text-accent text-sm underline";

interface TrackRowProps {
  editor: ProjectSettingsEditor;
  trackIndex: number;
  track: TrackSettings;
  /** Null when the track is in no group. */
  group: TrackGroup | null;
  defaultName: string;
  isOriginalNameShown: boolean;
  isSelected: boolean;
  onSelectionChange: (trackIndexes: readonly number[], isSelected: boolean) => void;
}

/** Memoized: dragging a control of one track must not redraw the other 99. */
export const TrackRow = memo(function TrackRow({
  editor,
  trackIndex,
  track,
  group,
  defaultName,
  isOriginalNameShown,
  isSelected,
  onSelectionChange,
}: TrackRowProps) {
  const { visibleName, isHidden } = track;
  const style = computeTrackStyle(track, group);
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
