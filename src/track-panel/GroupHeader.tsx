/** The top of a group in the track panel, with the controls that change all its tracks. */

import { showOnlyGroup, type TrackGroup } from "../project-settings/project-settings";
import type { ProjectSettingsEditor } from "../project-settings/project-settings-editor";
import { changeGroup, deleteGroup } from "../project-settings/track-groups";
import { isRepeatedClick } from "../shared/is-repeated-click";
import { NameInput } from "../shared/NameInput";
import { ColorInput } from "./ColorInput";
import { OpacitySlider } from "./OpacitySlider";

const BUTTON_CLASSES = "shrink-0 cursor-pointer rounded border border-outline px-2 py-0.5 text-sm";

interface GroupHeaderProps {
  editor: ProjectSettingsEditor;
  group: TrackGroup;
  isExpanded: boolean;
  /** False during a search, which shows the tracks it finds in every group. */
  canCollapse: boolean;
  /** Whether it was just created, so its name is ready to be written over. */
  isNew: boolean;
  onExpandedToggle: () => void;
  /** Called when the user leaves the name, changed or not. */
  onNameLeft: () => void;
}

export function GroupHeader({
  editor,
  group,
  isExpanded,
  canCollapse,
  isNew,
  onExpandedToggle,
  onNameLeft,
}: GroupHeaderProps) {
  const { id, visibleName, color, opacityPercentage, isHidden } = group;
  // Tells the controls of a group from those of a track with the same name.
  const ownerName = `group ${visibleName}`;

  function changeInOneStep(change: Partial<TrackGroup>) {
    editor.apply((settings) => changeGroup(settings, id, change));
  }

  function changeContinuously(change: Partial<TrackGroup>) {
    editor.applyContinuously((settings) => changeGroup(settings, id, change));
  }

  function finishChange() {
    editor.finishContinuousChange();
  }

  function handleRename(newName: string) {
    onNameLeft();
    changeInOneStep({ visibleName: newName });
  }

  return (
    <div
      className={`flex flex-col gap-1 border-t border-outline bg-surface px-3 py-2 ${isHidden ? "opacity-60" : ""}`}
    >
      <div className="flex items-center gap-2">
        <button
          type="button"
          aria-label={`Tracks of ${ownerName}`}
          aria-expanded={isExpanded}
          className="w-4 shrink-0 cursor-pointer disabled:cursor-not-allowed disabled:opacity-50"
          disabled={!canCollapse}
          onClick={onExpandedToggle}
        >
          {isExpanded ? "▾" : "▸"}
        </button>
        <ColorInput
          ownerName={ownerName}
          color={color}
          onColorChange={(newColor) => changeContinuously({ color: newColor })}
          onColorChangeEnd={finishChange}
        />
        <NameInput
          name={visibleName}
          nameWhenEmpty={visibleName}
          label={`Name of ${ownerName}`}
          isSelectedAtStart={isNew}
          onRename={handleRename}
        />
        <button
          type="button"
          aria-label={`${isHidden ? "Show" : "Hide"} ${ownerName}`}
          className={BUTTON_CLASSES}
          onClick={() => changeInOneStep({ isHidden: !isHidden })}
        >
          {isHidden ? "Show" : "Hide"}
        </button>
        <button
          type="button"
          aria-label={`Show only ${ownerName}`}
          className={BUTTON_CLASSES}
          onClick={() => editor.apply((settings) => showOnlyGroup(settings, id))}
        >
          Only
        </button>
      </div>
      <div className="flex items-center gap-2">
        <div className="flex-1">
          <OpacitySlider
            ownerName={ownerName}
            opacityPercentage={opacityPercentage}
            onOpacityChange={(newOpacityPercentage) =>
              changeContinuously({ opacityPercentage: newOpacityPercentage })
            }
            onOpacityChangeEnd={finishChange}
          />
        </div>
        <button
          type="button"
          aria-label={`Delete ${ownerName}`}
          className={BUTTON_CLASSES}
          onClick={(event) => {
            // The next group moves to the place of a deleted one.
            if (!isRepeatedClick(event)) {
              editor.apply((settings) => deleteGroup(settings, id));
            }
          }}
        >
          Delete
        </button>
      </div>
    </div>
  );
}
