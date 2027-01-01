/** The text field that renames something. The track panel and the project list use it. */

import { type FocusEvent, type KeyboardEvent, useEffect, useRef } from "react";

interface NameInputProps {
  name: string;
  /** Used when the field is left empty. */
  nameWhenEmpty: string;
  /** What screen readers say. */
  label?: string;
  /** Whether it appears ready to be written over, as for something just created. */
  isSelectedAtStart?: boolean;
  onRename: (newName: string) => void;
}

/** Renames when the field loses the focus, so that a whole name is one change. */
export function NameInput({
  name,
  nameWhenEmpty,
  label = `Name of ${name}`,
  isSelectedAtStart = false,
  onRename,
}: NameInputProps) {
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isSelectedAtStart) {
      inputRef.current?.focus();
      inputRef.current?.select();
    }
  }, [isSelectedAtStart]);

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    // While composing a character, as in Japanese, these keys belong to the composition.
    if (event.nativeEvent.isComposing) {
      return;
    }
    if (event.key === "Escape") {
      event.currentTarget.value = name;
    }
    if (event.key === "Escape" || event.key === "Enter") {
      event.currentTarget.blur();
    }
  }

  function handleBlur(event: FocusEvent<HTMLInputElement>) {
    const newName = event.currentTarget.value.trim() || nameWhenEmpty;
    event.currentTarget.value = newName;
    onRename(newName);
  }

  return (
    <input
      // The field keeps its own text while typing. A new key replaces it, as after undoing.
      key={name}
      ref={inputRef}
      type="text"
      aria-label={label}
      defaultValue={name}
      className="min-w-0 flex-1 truncate rounded border border-transparent bg-transparent px-1.5 py-0.5 hover:border-outline focus:border-outline"
      onKeyDown={handleKeyDown}
      onBlur={handleBlur}
    />
  );
}
