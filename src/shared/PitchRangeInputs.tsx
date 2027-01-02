/**
 * The two text fields that choose a range of notes by their names. The track panel uses them
 * for the notes of the tracks, and the project screen for the keyboard.
 */

import { type FocusEvent, type KeyboardEvent, useState } from "react";
import { formatNoteName, parseNoteName } from "./note-names";

interface PitchRangeInputsProps {
  /** What has the range, such as "Violins". Screen readers say it. */
  ownerName: string;
  /** Null leaves the field empty. */
  lowestPitch: number | null;
  highestPitch: number | null;
  /** Whether nobody chose that end, so it looks softer. */
  isLowestAutomatic?: boolean;
  isHighestAutomatic?: boolean;
  /** What an empty field says. */
  lowestPlaceholder?: string;
  highestPlaceholder?: string;
  /** Gets null when the field was left empty. */
  onLowestPitchChange: (newPitch: number | null) => void;
  onHighestPitchChange: (newPitch: number | null) => void;
}

export function PitchRangeInputs({
  ownerName,
  lowestPitch,
  highestPitch,
  isLowestAutomatic = false,
  isHighestAutomatic = false,
  lowestPlaceholder,
  highestPlaceholder,
  onLowestPitchChange,
  onHighestPitchChange,
}: PitchRangeInputsProps) {
  return (
    <div className="flex shrink-0 items-center gap-2">
      <PitchInput
        label={`Lowest note of ${ownerName}`}
        pitch={lowestPitch}
        isAutomatic={isLowestAutomatic}
        placeholder={lowestPlaceholder}
        onPitchChange={onLowestPitchChange}
      />
      <span className="text-content-muted">to</span>
      <PitchInput
        label={`Highest note of ${ownerName}`}
        pitch={highestPitch}
        isAutomatic={isHighestAutomatic}
        placeholder={highestPlaceholder}
        onPitchChange={onHighestPitchChange}
      />
    </div>
  );
}

interface PitchInputProps {
  label: string;
  pitch: number | null;
  isAutomatic: boolean;
  placeholder?: string;
  onPitchChange: (newPitch: number | null) => void;
}

/** Changes the pitch when the field loses the focus, so that a whole name is one change. */
function PitchInput({ label, pitch, isAutomatic, placeholder, onPitchChange }: PitchInputProps) {
  /** Null unless the user is writing. */
  const [writtenText, setWrittenText] = useState<string | null>(null);
  const noteName = pitch === null ? "" : formatNoteName(pitch);

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Escape") {
      event.currentTarget.value = noteName;
    }
    if (event.key === "Escape" || event.key === "Enter") {
      event.currentTarget.blur();
    }
  }

  function handleBlur(event: FocusEvent<HTMLInputElement>) {
    const text = event.currentTarget.value.trim();
    // From here on the field shows the current pitch again. A text that is no note is forgotten.
    setWrittenText(null);
    const newPitch = parseNoteName(text);
    if (text === "") {
      onPitchChange(null);
    } else if (newPitch !== null && newPitch !== pitch) {
      onPitchChange(newPitch);
    }
  }

  return (
    <input
      type="text"
      aria-label={label}
      value={writtenText ?? noteName}
      placeholder={placeholder}
      spellCheck={false}
      className={`w-14 rounded border border-outline bg-surface px-1.5 py-0.5 text-center placeholder:text-content-muted ${isAutomatic ? "text-content-muted" : ""}`}
      // A click would leave the cursor inside the old name, and mix it with the new one.
      onFocus={(event) => event.currentTarget.select()}
      onChange={(event) => setWrittenText(event.target.value)}
      onKeyDown={handleKeyDown}
      onBlur={handleBlur}
    />
  );
}
