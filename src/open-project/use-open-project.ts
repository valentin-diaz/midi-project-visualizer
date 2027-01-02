/**
 * Knows which project is on the screen and changes it for another. The app uses it for
 * everything that opens or closes a project, and to go back to it after a reload.
 */

import { useEffect, useEffectEvent, useRef, useState } from "react";
import { MidiImportError } from "../midi/read-musical-work";
import { describeProjectFailure } from "../project-storage/project-reservation";
import { readRememberedProjectId, rememberProject } from "../project-storage/remembered-project";
import { closeProject, createProject, type OpenProject, openStoredProject } from "./open-project";

/** While it is blocked, for example by an export, requests to change the project do nothing. */
export function useOpenProject(isBlocked: boolean) {
  const [openProject, setOpenProject] = useState<OpenProject | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  /** What to show if the user accepts losing changes. Its project is null for the list. */
  const [leaveRequest, setLeaveRequest] = useState<{ nextProject: OpenProject | null } | null>(
    null,
  );
  /** The project that was on the screen before a reload, until it opens or fails. */
  const [reopeningProjectId, setReopeningProjectId] = useState(readRememberedProjectId);
  const isChangingRef = useRef(false);

  const reopenProject = useEffectEvent(() => {
    if (reopeningProjectId !== null) {
      void changeProject(() => loadReopeningProject(reopeningProjectId), describeOpenError);
    }
  });

  useEffect(() => reopenProject(), []);

  /**
   * Ends the reopening here when it fails, and not after `changeProject`: in development,
   * React runs the effect twice, and the second call returns while the first one still loads.
   */
  async function loadReopeningProject(projectId: string): Promise<OpenProject> {
    try {
      return await openStoredProject(projectId);
    } catch (error) {
      rememberProject(null);
      setReopeningProjectId(null);
      throw error;
    }
  }

  function showProject(nextProject: OpenProject | null) {
    if (openProject) {
      closeProject(openProject);
    }
    setOpenProject(nextProject);
    setReopeningProjectId(null);
    rememberProject(nextProject?.id ?? null);
    // Saves a new project for the first time. One already saved stays as it is.
    void nextProject?.autosave.saveNow();
  }

  async function changeProject(
    loadNextProject: () => Promise<OpenProject | null>,
    describeError: (error: unknown) => string,
  ) {
    // Two changes at once, as on a double click, would leave one project open and unseen.
    if (isBlocked || leaveRequest || isChangingRef.current) {
      return;
    }
    isChangingRef.current = true;
    try {
      const nextProject = await loadNextProject();
      setErrorMessage(null);
      if (openProject && !(await openProject.autosave.saveNow())) {
        setLeaveRequest({ nextProject });
      } else {
        showProject(nextProject);
      }
    } catch (error) {
      setErrorMessage(describeError(error));
    } finally {
      isChangingRef.current = false;
    }
  }

  function leaveWithoutSaving() {
    if (leaveRequest) {
      setLeaveRequest(null);
      showProject(leaveRequest.nextProject);
    }
  }

  function stayInProject() {
    if (leaveRequest?.nextProject) {
      closeProject(leaveRequest.nextProject);
    }
    setLeaveRequest(null);
  }

  return {
    /** Null while the project list is shown. */
    openProject,
    /** Whether the project shown before a reload is still opening. */
    isReopeningProject: reopeningProjectId !== null,
    errorMessage,
    setErrorMessage,
    /** Whether to ask the user, because leaving the project would lose changes. */
    isLeaveQuestionOpen: leaveRequest !== null,
    leaveWithoutSaving,
    stayInProject,
    importMidiFile: (file: File) => changeProject(() => createProject(file), describeImportError),
    openStoredProject: (projectId: string) =>
      changeProject(() => openStoredProject(projectId), describeOpenError),
    goToProjectList: () => changeProject(async () => null, describeOpenError),
  };
}

function describeImportError(error: unknown): string {
  if (error instanceof MidiImportError) {
    return error.message;
  }
  console.error(error);
  return "The file could not be read.";
}

function describeOpenError(error: unknown): string {
  console.error(error);
  return describeProjectFailure(
    error,
    "This project can't be opened. It was not deleted, and your other projects are not affected.",
  );
}
