import { type ChangeEvent, useRef } from "react";

interface ImportMidiButtonProps {
  onFileSelected: (file: File) => void;
}

export function ImportMidiButton({ onFileSelected }: ImportMidiButtonProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);

  function handleFileInputChange(event: ChangeEvent<HTMLInputElement>) {
    const selectedFile = event.target.files?.[0];
    if (selectedFile) {
      onFileSelected(selectedFile);
    }
    // Without this, choosing the same file again would not fire a change event.
    event.target.value = "";
  }

  return (
    <>
      <button
        type="button"
        className="shrink-0 cursor-pointer rounded bg-accent px-3 py-1.5 font-medium text-accent-content"
        onClick={() => fileInputRef.current?.click()}
      >
        Import MIDI
      </button>
      <input
        ref={fileInputRef}
        type="file"
        accept=".mid,.midi"
        aria-label="MIDI file"
        className="hidden"
        onChange={handleFileInputChange}
      />
    </>
  );
}
