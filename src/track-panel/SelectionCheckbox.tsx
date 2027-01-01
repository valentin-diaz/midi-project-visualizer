/** The checkbox that selects tracks in the track panel, one by one or all at once. */

import { type KeyboardEvent, useEffect, useRef } from "react";

interface SelectionCheckboxProps {
  /** What screen readers say. */
  label: string;
  isChecked: boolean;
  /** Shows a dash: only some of the tracks are selected. */
  isPartlyChecked?: boolean;
  isDisabled?: boolean;
  onCheckedChange: (isChecked: boolean) => void;
}

export function SelectionCheckbox({
  label,
  isChecked,
  isPartlyChecked = false,
  isDisabled = false,
  onCheckedChange,
}: SelectionCheckboxProps) {
  const inputRef = useRef<HTMLInputElement>(null);

  // HTML has no attribute for it.
  useEffect(() => {
    if (inputRef.current) {
      inputRef.current.indeterminate = isPartlyChecked;
    }
  }, [isPartlyChecked]);

  // In this app the space bar always plays the work, so Enter does its job.
  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Enter" && !event.repeat) {
      onCheckedChange(!isChecked);
    }
  }

  return (
    <input
      ref={inputRef}
      type="checkbox"
      aria-label={label}
      checked={isChecked}
      disabled={isDisabled}
      className="size-4 shrink-0 cursor-pointer accent-accent disabled:cursor-not-allowed"
      onChange={(event) => onCheckedChange(event.target.checked)}
      onKeyDown={handleKeyDown}
    />
  );
}
