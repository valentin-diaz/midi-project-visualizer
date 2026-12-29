import { isMidiFileIncomplete } from "../midi/is-midi-file-incomplete";
import type { MusicalWork } from "../midi/musical-work";
import { readMusicalWork } from "../midi/read-musical-work";
import { PlaybackClock } from "../playback/playback-clock";
import { createDefaultProjectSettings } from "../project-settings/create-default-project-settings";
import { ProjectSettingsEditor } from "../project-settings/project-settings-editor";
import { videoTheme } from "../video/video-theme";

export interface ImportedWork {
  /** Different on each import, even of the same file. */
  importId: string;
  fileName: string;
  work: MusicalWork;
  clock: PlaybackClock;
  settingsEditor: ProjectSettingsEditor;
  /** The file was cut short, so the work may lack notes. */
  isIncomplete: boolean;
}

export async function importMidiFile(file: File): Promise<ImportedWork> {
  const fileBytes = new Uint8Array(await file.arrayBuffer());
  const work = readMusicalWork(fileBytes);
  return {
    importId: crypto.randomUUID(),
    fileName: file.name,
    work,
    clock: new PlaybackClock(work.durationSeconds),
    settingsEditor: new ProjectSettingsEditor(createDefaultProjectSettings(work, videoTheme)),
    isIncomplete: isMidiFileIncomplete(fileBytes),
  };
}
