/**
 * Defines the browser database that keeps the projects: its tables and what each row
 * holds. Only the other files of this folder use it.
 */

import { Dexie, type Table } from "dexie";
import type { ProjectSettings } from "../project-settings/project-settings";

export interface StoredProject {
  id: string;
  name: string;
  /** Milliseconds since 1970. Renaming doesn't count as a change. */
  lastChangedAt: number;
  /** The track count and the duration let the list describe a project without its MIDI. */
  trackCount: number;
  durationSeconds: number;
  settings: ProjectSettings;
}

/** Files live apart from the projects, so that changing a color doesn't write them again. */
export interface StoredProjectFile {
  projectId: string;
  /** What the file is for. A project has at most one of each kind. */
  kind: "midi";
  content: Blob;
}

type ProjectDatabase = Dexie & {
  projects: Table<StoredProject, string>;
  projectFiles: Table<StoredProjectFile, [projectId: string, kind: string]>;
};

export const projectDatabase = new Dexie("midi-project-visualizer") as ProjectDatabase;

// These texts list only the keys and indexes. A new field needs no change here;
// a new index does, in a new version, without touching this one.
projectDatabase.version(1).stores({
  projects: "id, lastChangedAt",
  projectFiles: "[projectId+kind], projectId",
});
