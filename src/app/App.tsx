import { useState } from "react";
import { UnsupportedBrowserNotice } from "../browser-support/UnsupportedBrowserNotice";
import { useVideoExport } from "../export/use-video-export";
import { VideoExportDialog } from "../export/VideoExportDialog";
import { useVideoExportAvailability } from "../export/video-export-availability";
import { MidiImportError } from "../midi/read-musical-work";
import { UndoRedoButtons } from "../project-settings/UndoRedoButtons";
import { formatPlaybackTime } from "../shared/format-playback-time";
import { ImportMidiButton } from "./ImportMidiButton";
import { type ImportedWork, importMidiFile } from "./import-midi-file";
import { ReplaceWorkDialog } from "./ReplaceWorkDialog";
import { useMidiFileDrop } from "./use-midi-file-drop";
import { Workspace } from "./Workspace";

export function App() {
  const [importedWork, setImportedWork] = useState<ImportedWork | null>(null);
  const [workToConfirm, setWorkToConfirm] = useState<ImportedWork | null>(null);
  const [importErrorMessage, setImportErrorMessage] = useState<string | null>(null);
  const isExportAvailable = useVideoExportAvailability();
  const videoExport = useVideoExport();
  const areShortcutsEnabled = videoExport.state === null && workToConfirm === null;

  async function handleMidiFile(file: File) {
    // A dialog covers the app, but a file can still be dropped on it.
    if (videoExport.state || workToConfirm) {
      return;
    }
    try {
      const newWork = await importMidiFile(file);
      setImportErrorMessage(null);
      if (importedWork?.settingsEditor.hasChanges()) {
        setWorkToConfirm(newWork);
      } else {
        setImportedWork(newWork);
      }
    } catch (error) {
      setImportErrorMessage(
        error instanceof MidiImportError ? error.message : "The file could not be read.",
      );
    }
  }

  useMidiFileDrop(handleMidiFile);

  function handleExportClick({ clock, work, settingsEditor, fileName }: ImportedWork) {
    clock.pause();
    void videoExport.start(work, settingsEditor.getSettings(), fileName);
  }

  return (
    <div className="flex h-dvh flex-col bg-surface text-content">
      <header className="flex items-center gap-4 border-b border-outline px-4 py-3">
        <h1 className="shrink-0 font-semibold">MIDI Project Visualizer</h1>
        <ImportMidiButton onFileSelected={handleMidiFile} />
        {importedWork && <WorkSummary importedWork={importedWork} />}
        {importedWork && (
          <div className="ml-auto flex shrink-0 items-center gap-2">
            <UndoRedoButtons editor={importedWork.settingsEditor} />
            <button
              type="button"
              className="cursor-pointer rounded bg-accent px-3 py-1.5 font-medium text-accent-content disabled:cursor-not-allowed disabled:opacity-50"
              disabled={!isExportAvailable}
              onClick={() => handleExportClick(importedWork)}
            >
              Export video
            </button>
          </div>
        )}
      </header>
      <UnsupportedBrowserNotice />
      {importedWork && isExportAvailable === false && (
        <p role="status" className="bg-warning-surface px-4 py-2 text-warning-content">
          This browser can't export video. Use an up-to-date Chrome or Edge on a computer.
        </p>
      )}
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
          <Workspace importedWork={importedWork} areShortcutsEnabled={areShortcutsEnabled} />
        ) : (
          <p className="m-auto text-content-muted">Import a MIDI file, or drop it here.</p>
        )}
      </main>
      {videoExport.state && (
        <VideoExportDialog
          state={videoExport.state}
          onCancel={videoExport.cancel}
          onDismiss={videoExport.dismiss}
        />
      )}
      {workToConfirm && (
        <ReplaceWorkDialog
          fileName={workToConfirm.fileName}
          onReplace={() => setImportedWork(workToConfirm)}
          onClose={() => setWorkToConfirm(null)}
        />
      )}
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
