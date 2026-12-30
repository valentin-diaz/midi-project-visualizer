/**
 * Knows which project is on the screen and changes it for another. The app uses it for
 * everything that opens or closes a project.
 */

import { useRef, useState } from "react";
import { MidiImportError } from "../midi/read-musical-work";
import { describeProjectFailure } from "../project-storage/project-reservation";
import { closeProject, createProject, type OpenProject, openStoredProject } from "./open-project";

/** While it is blocked, for example by an export, requests to change the project do nothing. */
export function useOpenProject(isBlocked: boolean) {
  const [openProject, setOpenProject] = useState<OpenProject | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const isChangingRef = useRef(false);

  function showProject(nextProject: OpenProject | null) {
    if (openProject) {
      closeProject(openProject);
    }
    setOpenProject(nextProject);
    // Saves a new project for the first time. One already saved stays as it is.
    void nextProject?.autosave.saveNow();
  }

  async function changeProject(
    loadNextProject: () => Promise<OpenProject | null>,
    describeError: (error: unknown) => string,
  ) {
    // Two changes at once, as on a double click, would leave one project open and unseen.
    if (isBlocked || isChangingRef.current) {
      return;
    }
    isChangingRef.current = true;
    try {
      const nextProject = await loadNextProject();
      setErrorMessage(null);
      await openProject?.autosave.saveNow();
      showProject(nextProject);
    } catch (error) {
      setErrorMessage(describeError(error));
    } finally {
      isChangingRef.current = false;
    }
  }

  return {
    /** Null while the project list is shown. */
    openProject,
    errorMessage,
    setErrorMessage,
    importMidiFile: (file: File) => changeProject(() => createProject(file), describeImportError),
    openStoredProject: (projectId: string) =>
      changeProject(() => openStoredProject(projectId), describeOpenError),
    goToProjectList: () => changeProject(async () => null, describeOpenError),
  };
}

function describeImportError(error: unknown): string {
  return error instanceof MidiImportError ? error.message : "The file could not be read.";
}

function describeOpenError(error: unknown): string {
  console.error(error);
  return describeProjectFailure(
    error,
    "This project can't be opened. It was not deleted, and your other projects are not affected.",
  );
}
