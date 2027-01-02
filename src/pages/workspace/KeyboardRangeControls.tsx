/**
 * The line under the playback controls that chooses which part of the keyboard the video shows,
 * and warns about the notes left out. The project screen uses it.
 */

import { useMemo } from "react";
import type { MusicalWork } from "../../midi/musical-work";
import { PIANO_RANGE } from "../../project-settings/create-default-project-settings";
import {
  changeKeyboardRange,
  countNotesOutsideKeyboard,
  fitKeyboardRange,
} from "../../project-settings/note-ranges";
import type { PitchRange, ProjectSettings } from "../../project-settings/project-settings";
import type { ProjectSettingsEditor } from "../../project-settings/project-settings-editor";
import { PitchRangeInputs } from "../../shared/PitchRangeInputs";

const BUTTON_CLASSES =
  "shrink-0 cursor-pointer rounded border border-outline px-2 py-0.5 disabled:cursor-not-allowed disabled:opacity-50";

interface KeyboardRangeControlsProps {
  work: MusicalWork;
  settings: ProjectSettings;
  editor: ProjectSettingsEditor;
}

export function KeyboardRangeControls({ work, settings, editor }: KeyboardRangeControlsProps) {
  const { lowestPitch, highestPitch } = settings.keyboardRange;
  const noteCountOutside = useMemo(
    () => countNotesOutsideKeyboard(work, settings),
    [work, settings],
  );
  const fittedRange = useMemo(() => fitKeyboardRange(work, settings), [work, settings]);

  function isCurrentRange(range: PitchRange): boolean {
    return range.lowestPitch === lowestPitch && range.highestPitch === highestPitch;
  }

  function changeRange(change: Partial<PitchRange>) {
    editor.apply((currentSettings) => changeKeyboardRange(currentSettings, change));
  }

  return (
    <div className="flex items-center gap-2 text-sm">
      <p className="text-content-muted">Keyboard</p>
      <PitchRangeInputs
        ownerName="the keyboard"
        lowestPitch={lowestPitch}
        highestPitch={highestPitch}
        // The keyboard always has two ends, so an empty field changes nothing.
        onLowestPitchChange={(newPitch) => {
          if (newPitch !== null) {
            changeRange({ lowestPitch: newPitch });
          }
        }}
        onHighestPitchChange={(newPitch) => {
          if (newPitch !== null) {
            changeRange({ highestPitch: newPitch });
          }
        }}
      />
      <button
        type="button"
        className={BUTTON_CLASSES}
        disabled={fittedRange === null || isCurrentRange(fittedRange)}
        onClick={() => changeRange(fittedRange ?? {})}
      >
        Fit to notes
      </button>
      <button
        type="button"
        aria-label="Show the 88 keys of a piano"
        className={BUTTON_CLASSES}
        disabled={isCurrentRange(PIANO_RANGE)}
        onClick={() => changeRange(PIANO_RANGE)}
      >
        88 keys
      </button>
      {/* Always present, so that screen readers announce the warning when it appears. */}
      <p role="status" className="min-w-0 truncate text-warning-content">
        {noteCountOutside > 0 && describeNotesOutside(noteCountOutside)}
      </p>
    </div>
  );
}

function describeNotesOutside(noteCount: number): string {
  return noteCount === 1
    ? "1 note is outside the keyboard range"
    : `${noteCount} notes are outside the keyboard range`;
}
