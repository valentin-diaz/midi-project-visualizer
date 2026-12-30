/** The whole screen: the header, the notices, the dialogs, and the open project or the list. */

import { UnsupportedBrowserNotice } from "../browser-support/UnsupportedBrowserNotice";
import { useVideoExport } from "../export/use-video-export";
import { VideoExportDialog } from "../export/VideoExportDialog";
import { useVideoExportAvailability } from "../export/video-export-availability";
import { ProjectList } from "../project-list/ProjectList";
import { UndoRedoButtons } from "../project-settings/UndoRedoButtons";
import { describeWorkSize } from "../shared/describe-work-size";
import { ImportMidiButton } from "./ImportMidiButton";
import type { OpenProject } from "./open-project";
import { useMidiFileDrop } from "./use-midi-file-drop";
import { useOpenProject } from "./use-open-project";
import { Workspace } from "./Workspace";

export function App() {
  const isExportAvailable = useVideoExportAvailability();
  const videoExport = useVideoExport();
  // A dialog covers the app, but a file can still be dropped on it.
  const isDialogOpen = videoExport.state !== null;
  const {
    openProject,
    errorMessage,
    setErrorMessage,
    importMidiFile,
    openStoredProject,
    goToProjectList,
  } = useOpenProject(isDialogOpen);

  useMidiFileDrop(importMidiFile);

  function handleExportClick({ clock, work, settingsEditor, name }: OpenProject) {
    clock.pause();
    void videoExport.start(work, settingsEditor.getSettings(), name);
  }

  return (
    <div className="flex h-dvh flex-col bg-surface text-content">
      <header className="flex items-center gap-4 border-b border-outline px-4 py-3">
        <h1 className="shrink-0 font-semibold">MIDI Project Visualizer</h1>
        <ImportMidiButton onFileSelected={importMidiFile} />
        {openProject && (
          <button
            type="button"
            // As in UndoRedoButtons, less padding makes up for the border.
            className="shrink-0 cursor-pointer rounded border border-outline px-3 py-1.25"
            onClick={goToProjectList}
          >
            Projects
          </button>
        )}
        {openProject && <ProjectSummary project={openProject} />}
        {openProject && (
          <div className="ml-auto flex shrink-0 items-center gap-2">
            <UndoRedoButtons editor={openProject.settingsEditor} />
            <button
              type="button"
              className="cursor-pointer rounded bg-accent px-3 py-1.5 font-medium text-accent-content disabled:cursor-not-allowed disabled:opacity-50"
              disabled={!isExportAvailable}
              onClick={() => handleExportClick(openProject)}
            >
              Export video
            </button>
          </div>
        )}
      </header>
      <UnsupportedBrowserNotice />
      {openProject && isExportAvailable === false && (
        <p role="status" className="bg-warning-surface px-4 py-2 text-warning-content">
          This browser can't export video. Use an up-to-date Chrome or Edge on a computer.
        </p>
      )}
      {errorMessage && (
        <p role="alert" className="bg-danger-surface px-4 py-2 text-danger-content">
          {errorMessage}
        </p>
      )}
      {openProject?.isIncomplete && (
        <p role="status" className="bg-warning-surface px-4 py-2 text-warning-content">
          This MIDI file is incomplete. Some notes may be missing.
        </p>
      )}
      <main className="flex min-h-0 flex-1 flex-col gap-4 p-4">
        {openProject ? (
          <Workspace project={openProject} areShortcutsEnabled={!isDialogOpen} />
        ) : (
          <ProjectList onOpen={openStoredProject} onErrorChange={setErrorMessage} />
        )}
      </main>
      {videoExport.state && (
        <VideoExportDialog
          state={videoExport.state}
          onCancel={videoExport.cancel}
          onDismiss={videoExport.dismiss}
        />
      )}
    </div>
  );
}

function ProjectSummary({ project }: { project: OpenProject }) {
  const { name, work } = project;
  return (
    <p className="truncate text-content-muted">
      {`${name} · ${describeWorkSize(work.tracks.length, work.durationSeconds)}`}
    </p>
  );
}
