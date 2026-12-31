/** The screen shown while no project is open: the saved projects, or how to start one. */

import { useState } from "react";
import type { StoredProject } from "../../project-storage/project-database";
import { ProjectInUseError } from "../../project-storage/project-reservation";
import { deleteProject, renameProject } from "../../project-storage/project-storage";
import { useStoredProjects } from "../../project-storage/use-stored-projects";
import { ConfirmationDialog } from "../../shared/ConfirmationDialog";
import { ProjectRow } from "./ProjectRow";

interface ProjectListPageProps {
  onOpen: (projectId: string) => void;
  /** Receives the message for the user, or null when the last problem is over. */
  onErrorChange: (errorMessage: string | null) => void;
}

export function ProjectListPage({ onOpen, onErrorChange }: ProjectListPageProps) {
  const storedProjects = useStoredProjects();
  const [projectToDelete, setProjectToDelete] = useState<StoredProject | null>(null);

  /** Tells whether the change was made. */
  async function tryChange(makeChange: () => Promise<void>, failureMessage: string) {
    try {
      await makeChange();
      onErrorChange(null);
      return true;
    } catch (error) {
      console.error(error);
      // The message names the project: it may arrive when another one is already open.
      onErrorChange(
        error instanceof ProjectInUseError
          ? `${failureMessage} It is open in another tab.`
          : failureMessage,
      );
      return false;
    }
  }

  function handleDeleteConfirmed({ id, name }: StoredProject) {
    setProjectToDelete(null);
    void tryChange(() => deleteProject(id), `${name} could not be deleted.`);
  }

  if (storedProjects.status === "loading") {
    return null;
  }
  if (storedProjects.status === "failed") {
    return (
      <p role="alert" className="m-auto text-content-muted">
        The saved projects could not be read.
      </p>
    );
  }
  if (storedProjects.projects.length === 0) {
    return <p className="m-auto text-content-muted">Import a MIDI file, or drop it here.</p>;
  }
  return (
    <section
      aria-labelledby="project-list-title"
      className="mx-auto flex min-h-0 w-full max-w-3xl flex-col rounded border border-outline bg-surface-raised"
    >
      <h2 id="project-list-title" className="p-3 font-semibold">
        Projects
      </h2>
      <ul className="min-h-0 overflow-y-auto">
        {storedProjects.projects.map((project) => (
          <ProjectRow
            key={project.id}
            project={project}
            onOpen={() => onOpen(project.id)}
            onRename={(newName) =>
              tryChange(
                () => renameProject(project.id, newName),
                `${project.name} could not be renamed.`,
              )
            }
            onDelete={() => setProjectToDelete(project)}
          />
        ))}
      </ul>
      {projectToDelete && (
        <ConfirmationDialog
          title="Delete this project?"
          description={`${projectToDelete.name} will be deleted forever, with its MIDI file and settings.`}
          confirmLabel="Delete"
          onConfirm={() => handleDeleteConfirmed(projectToDelete)}
          onCancel={() => setProjectToDelete(null)}
        />
      )}
    </section>
  );
}
