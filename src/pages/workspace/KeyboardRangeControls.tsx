/**
 * The line under the playback controls that chooses which part of the keyboard the video shows,
 * and warns about the notes left out. The project screen uses it.
 */

import { useMemo } from "react";
import type { MusicalWork } from "../../midi/musical-work";
import {
  changeKeyboardRange,
  countNotesOutsideKeyboard,
  fitKeyboardRange,
} from "../../project-settings/note-ranges";
import type { PitchRange, ProjectSettings } from "../../project-settings/project-settings";
import type { ProjectSettingsEditor } from "../../project-settings/project-settings-editor";
import { PitchRangeInputs } from "../../shared/PitchRangeInputs";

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
  const canFit =
    fittedRange !== null &&
    (fittedRange.lowestPitch !== lowestPitch || fittedRange.highestPitch !== highestPitch);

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
        className="shrink-0 cursor-pointer rounded border border-outline px-2 py-0.5 disabled:cursor-not-allowed disabled:opacity-50"
        disabled={!canFit}
        onClick={() => changeRange(fittedRange ?? {})}
      >
        Fit to notes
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
