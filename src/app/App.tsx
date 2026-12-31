/** The whole screen: the header, the notices, the dialogs, and the open project or the list. */

import { UnsupportedBrowserNotice } from "../browser-support/UnsupportedBrowserNotice";
import { useVideoExport } from "../export/use-video-export";
import { VideoExportDialog } from "../export/VideoExportDialog";
import { useVideoExportAvailability } from "../export/video-export-availability";
import { ProjectList } from "../project-list/ProjectList";
import { UndoRedoButtons } from "../project-settings/UndoRedoButtons";
import { SaveFailureNotice } from "../project-storage/SaveFailureNotice";
import { SaveStatusIndicator } from "../project-storage/SaveStatusIndicator";
import { ConfirmationDialog } from "../shared/ConfirmationDialog";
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
  const isExportDialogOpen = videoExport.state !== null;
  const {
    openProject,
    errorMessage,
    setErrorMessage,
    isLeaveQuestionOpen,
    leaveWithoutSaving,
    stayInProject,
    importMidiFile,
    openStoredProject,
    goToProjectList,
  } = useOpenProject(isExportDialogOpen);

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
            <SaveStatusIndicator autosave={openProject.autosave} />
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
      {openProject && <SaveFailureNotice autosave={openProject.autosave} />}
      {openProject?.isIncomplete && (
        <p role="status" className="bg-warning-surface px-4 py-2 text-warning-content">
          This MIDI file is incomplete. Some notes may be missing.
        </p>
      )}
      <main className="flex min-h-0 flex-1 flex-col gap-4 p-4">
        {openProject ? (
          <Workspace
            project={openProject}
            areShortcutsEnabled={!isExportDialogOpen && !isLeaveQuestionOpen}
          />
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
      {openProject && isLeaveQuestionOpen && (
        <ConfirmationDialog
          title="Leave without saving?"
          description={`The last changes to ${openProject.name} could not be saved, and will be lost.`}
          confirmLabel="Leave without saving"
          onConfirm={leaveWithoutSaving}
          onCancel={stayInProject}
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
