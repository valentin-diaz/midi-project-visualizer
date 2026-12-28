import { useState } from "react";
import { UnsupportedBrowserNotice } from "../browser-support/UnsupportedBrowserNotice";
import { FrameTimingOverlay, isFrameTimingRequested } from "../frame-timing/FrameTimingOverlay";
import { MidiImportError } from "../midi/read-musical-work";
import { PlaybackControls } from "../playback/PlaybackControls";
import { formatPlaybackTime } from "../shared/format-playback-time";
import { PianoRollPreview } from "../video/PianoRollPreview";
import { ImportMidiButton } from "./ImportMidiButton";
import { type ImportedWork, importMidiFile } from "./import-midi-file";
import { useMidiFileDrop } from "./use-midi-file-drop";

export function App() {
  const [importedWork, setImportedWork] = useState<ImportedWork | null>(null);
  const [importErrorMessage, setImportErrorMessage] = useState<string | null>(null);

  async function handleMidiFile(file: File) {
    try {
      setImportedWork(await importMidiFile(file));
      setImportErrorMessage(null);
    } catch (error) {
      setImportErrorMessage(
        error instanceof MidiImportError ? error.message : "The file could not be read.",
      );
    }
  }

  useMidiFileDrop(handleMidiFile);

  return (
    <div className="flex h-dvh flex-col bg-surface text-content">
      <header className="flex items-center gap-4 border-b border-outline px-4 py-3">
        <h1 className="shrink-0 font-semibold">MIDI Project Visualizer</h1>
        <ImportMidiButton onFileSelected={handleMidiFile} />
        {importedWork && <WorkSummary importedWork={importedWork} />}
      </header>
      <UnsupportedBrowserNotice />
      {importErrorMessage && (
        <p role="alert" className="bg-danger-surface px-4 py-2 text-danger-content">
          {importErrorMessage}
        </p>
      )}
      {importedWork?.isIncomplete && (
        <p role="status" className="bg-warning-surface px-4 py-2 text-warning-content">
          This MIDI file is incomplete. Some notes may be missing.
        </p>
      )}
      <main className="flex min-h-0 flex-1 flex-col gap-4 p-4">
        {importedWork ? (
          <>
            <PianoRollPreview
              work={importedWork.work}
              getPositionSeconds={() => importedWork.clock.getPositionSeconds()}
            />
            <PlaybackControls clock={importedWork.clock} />
            {isFrameTimingRequested() && <FrameTimingOverlay clock={importedWork.clock} />}
          </>
        ) : (
          <p className="m-auto text-content-muted">Import a MIDI file, or drop it here.</p>
        )}
      </main>
    </div>
  );
}

function WorkSummary({ importedWork }: { importedWork: ImportedWork }) {
  const { fileName, work } = importedWork;
  const trackCount = work.tracks.length;
  const trackCountText = trackCount === 1 ? "1 track" : `${trackCount} tracks`;
  return (
    <p className="truncate text-content-muted">
      {`${fileName} · ${trackCountText} · ${formatPlaybackTime(work.durationSeconds)}`}
    </p>
  );
}
