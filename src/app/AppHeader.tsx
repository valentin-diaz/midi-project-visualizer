/** The bar at the top: importing a file and, with a project open, what can be done with it. */

import type { OpenProject } from "../open-project/open-project";
import { UndoRedoButtons } from "../project-settings/UndoRedoButtons";
import { SaveStatusIndicator } from "../project-storage/SaveStatusIndicator";
import { describeWorkSize } from "../shared/describe-work-size";
import { ImportMidiButton } from "./ImportMidiButton";

interface AppHeaderProps {
  /** Null while the project list is shown. */
  project: OpenProject | null;
  canExport: boolean;
  onFileSelected: (file: File) => void;
  onGoToProjectList: () => void;
  onExport: (project: OpenProject) => void;
}

export function AppHeader({
  project,
  canExport,
  onFileSelected,
  onGoToProjectList,
  onExport,
}: AppHeaderProps) {
  return (
    <header className="flex items-center gap-4 border-b border-outline px-4 py-3">
      <h1 className="shrink-0 font-semibold">MIDI Project Visualizer</h1>
      <ImportMidiButton onFileSelected={onFileSelected} />
      {project && (
        <>
          <button
            type="button"
            // As in UndoRedoButtons, less padding makes up for the border.
            className="shrink-0 cursor-pointer rounded border border-outline px-3 py-1.25"
            onClick={onGoToProjectList}
          >
            Projects
          </button>
          <ProjectSummary project={project} />
          <div className="ml-auto flex shrink-0 items-center gap-2">
            <SaveStatusIndicator autosave={project.autosave} />
            <UndoRedoButtons editor={project.settingsEditor} />
            <button
              type="button"
              className="cursor-pointer rounded bg-accent px-3 py-1.5 font-medium text-accent-content disabled:cursor-not-allowed disabled:opacity-50"
              disabled={!canExport}
              onClick={() => onExport(project)}
            >
              Export video
            </button>
          </div>
        </>
      )}
    </header>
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
