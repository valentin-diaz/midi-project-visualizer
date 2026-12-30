/**
 * Saves, reads, lists, renames and deletes the projects kept in the browser. The app
 * uses it to open projects and save them, and the project list to manage them.
 */

import { projectDatabase, type StoredProject } from "./project-database";
import { reserveProject } from "./project-reservation";

const { projects, projectFiles } = projectDatabase;

/** `newMidiFile` is null when the file is already saved. Saves everything or nothing. */
export async function saveProject(project: StoredProject, newMidiFile: Blob | null) {
  await projectDatabase.transaction("rw", projects, projectFiles, async () => {
    await projects.put(project);
    if (newMidiFile) {
      await projectFiles.put({ projectId: project.id, kind: "midi", content: newMidiFile });
    }
  });
  if (newMidiFile) {
    // Without this, the browser may delete the projects when the disk is almost full.
    void navigator.storage.persist();
  }
}

/** False when the project was never saved, or the user cleared the browser's data. */
export async function isMidiFileSaved(projectId: string): Promise<boolean> {
  // Counts, because reading the file could be slow.
  const count = await projectFiles.where("[projectId+kind]").equals([projectId, "midi"]).count();
  return count > 0;
}

/** The last changed goes first. */
export function listProjects(): Promise<StoredProject[]> {
  return projects.orderBy("lastChangedAt").reverse().toArray();
}

export async function readProject(projectId: string) {
  const [project, midiFile] = await Promise.all([
    projects.get(projectId),
    projectFiles.get([projectId, "midi"]),
  ]);
  if (!project || !midiFile) {
    throw new Error("The project or its MIDI file is missing.");
  }
  return { project, midiFile: midiFile.content };
}

export async function renameProject(projectId: string, name: string) {
  const releaseProject = await reserveProject(projectId);
  try {
    await projects.update(projectId, { name });
  } finally {
    releaseProject();
  }
}

export async function deleteProject(projectId: string) {
  const releaseProject = await reserveProject(projectId);
  try {
    await projectDatabase.transaction("rw", projects, projectFiles, async () => {
      await projects.delete(projectId);
      await projectFiles.where("projectId").equals(projectId).delete();
    });
  } finally {
    releaseProject();
  }
}
