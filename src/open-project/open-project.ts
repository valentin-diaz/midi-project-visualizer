/**
 * Builds the project shown on the screen: the work, its settings, its playback position
 * and its automatic saving. The app uses it to import a MIDI file, and to open and close
 * projects.
 */

import { isMidiFileIncomplete } from "../midi/is-midi-file-incomplete";
import type { MusicalWork } from "../midi/musical-work";
import { readMusicalWork } from "../midi/read-musical-work";
import { PlaybackClock } from "../playback/playback-clock";
import { completeProjectSettings } from "../project-settings/complete-project-settings";
import { createDefaultProjectSettings } from "../project-settings/create-default-project-settings";
import type { ProjectSettings } from "../project-settings/project-settings";
import { ProjectSettingsEditor } from "../project-settings/project-settings-editor";
import { createProjectName } from "../project-storage/create-project-name";
import { ProjectAutosave } from "../project-storage/project-autosave";
import { reserveNewProject, reserveProject } from "../project-storage/project-reservation";
import { isMidiFileSaved, readProject, saveProject } from "../project-storage/project-storage";
import { createTrackColor } from "../video/track-colors";
import { videoTheme } from "../video/video-theme";

export interface OpenProject {
  id: string;
  name: string;
  work: MusicalWork;
  clock: PlaybackClock;
  settingsEditor: ProjectSettingsEditor;
  autosave: ProjectAutosave;
  /** The file was cut short, so the work may lack notes. */
  isIncomplete: boolean;
  /** Lets other tabs open the project. */
  releaseProject: () => void;
}

/** Doesn't save the project yet: the first `autosave.saveNow()` does. */
export async function createProject(file: File): Promise<OpenProject> {
  const fileBytes = new Uint8Array(await file.arrayBuffer());
  const work = readMusicalWork(fileBytes);
  const id = crypto.randomUUID();
  const name = createProjectName(file.name);
  const settingsEditor = new ProjectSettingsEditor(createDefaultSettings(work));
  return {
    id,
    name,
    work,
    clock: new PlaybackClock(work.durationSeconds),
    settingsEditor,
    autosave: new ProjectAutosave({
      editor: settingsEditor,
      savedSettings: null,
      saveSettings: createSettingsSaver(id, name, work, fileBytes, false),
    }),
    isIncomplete: isMidiFileIncomplete(fileBytes),
    releaseProject: await reserveNewProject(id),
  };
}

/** Fails with a ProjectInUseError when another tab has the project open. */
export async function openStoredProject(id: string): Promise<OpenProject> {
  const releaseProject = await reserveProject(id);
  try {
    const { project, midiFile } = await readProject(id);
    const fileBytes = new Uint8Array(await midiFile.arrayBuffer());
    const work = readMusicalWork(fileBytes);
    const settings = completeProjectSettings(project.settings, createDefaultSettings(work));
    const settingsEditor = new ProjectSettingsEditor(settings);
    return {
      id,
      name: project.name,
      work,
      clock: new PlaybackClock(work.durationSeconds),
      settingsEditor,
      autosave: new ProjectAutosave({
        editor: settingsEditor,
        savedSettings: settings,
        saveSettings: createSettingsSaver(id, project.name, work, fileBytes, true),
      }),
      isIncomplete: isMidiFileIncomplete(fileBytes),
      releaseProject,
    };
  } catch (error) {
    releaseProject();
    throw error;
  }
}

export function closeProject(project: OpenProject) {
  project.autosave.stop();
  project.releaseProject();
}

/** The settings don't know the video's theme, so the default colors are chosen here. */
function createDefaultSettings(work: MusicalWork): ProjectSettings {
  return createDefaultProjectSettings(work, (trackIndex) =>
    createTrackColor(trackIndex, videoTheme.trackColors),
  );
}

function createSettingsSaver(
  id: string,
  name: string,
  { tracks, durationSeconds }: MusicalWork,
  fileBytes: Uint8Array<ArrayBuffer>,
  isAlreadySaved: boolean,
) {
  // A copy in memory: a file read from the browser is lost if the user clears its data.
  const midiFile = new Blob([fileBytes]);
  let isFirstSave = !isAlreadySaved;
  return async (settings: ProjectSettings) => {
    const trackCount = tracks.length;
    const lastChangedAt = Date.now();
    const project = { id, name, lastChangedAt, trackCount, durationSeconds, settings };
    await saveProject(project, isFirstSave ? midiFile : null);
    isFirstSave = false;
    // Checked after saving: a tab that is closing may only have time for one quick write.
    if (!(await isMidiFileSaved(id))) {
      await saveProject(project, midiFile);
    }
  };
}
