/** The whole screen: the header, the notices, the dialogs, and the current page. */

import { UnsupportedBrowserNotice } from "../browser-support/UnsupportedBrowserNotice";
import { useVideoExport } from "../export/use-video-export";
import { VideoExportDialog } from "../export/VideoExportDialog";
import { useVideoExportAvailability } from "../export/video-export-availability";
import type { OpenProject } from "../open-project/open-project";
import { useOpenProject } from "../open-project/use-open-project";
import { ProjectListPage } from "../pages/project-list/ProjectListPage";
import { WorkspacePage } from "../pages/workspace/WorkspacePage";
import { SaveFailureNotice } from "../project-storage/SaveFailureNotice";
import { ConfirmationDialog } from "../shared/ConfirmationDialog";
import { AppHeader } from "./AppHeader";
import { useMidiFileDrop } from "./use-midi-file-drop";

export function App() {
  const isExportAvailable = useVideoExportAvailability();
  const videoExport = useVideoExport();
  // A dialog covers the app, but a file can still be dropped on it.
  const isExportDialogOpen = videoExport.state !== null;
  const {
    openProject,
    isReopeningProject,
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
      <AppHeader
        project={openProject}
        canExport={isExportAvailable === true}
        onFileSelected={importMidiFile}
        onGoToProjectList={goToProjectList}
        onExport={handleExportClick}
      />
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
        {openProject && (
          <WorkspacePage
            project={openProject}
            areShortcutsEnabled={!isExportDialogOpen && !isLeaveQuestionOpen}
          />
        )}
        {!openProject && !isReopeningProject && (
          <ProjectListPage onOpen={openStoredProject} onErrorChange={setErrorMessage} />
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
