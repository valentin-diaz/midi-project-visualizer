import { isMidiFileIncomplete } from "../midi/is-midi-file-incomplete";
import type { MusicalWork } from "../midi/musical-work";
import { readMusicalWork } from "../midi/read-musical-work";
import { PlaybackClock } from "../playback/playback-clock";

export interface ImportedWork {
  fileName: string;
  work: MusicalWork;
  clock: PlaybackClock;
  /** The file was cut short, so the work may lack notes. */
  isIncomplete: boolean;
}

export async function importMidiFile(file: File): Promise<ImportedWork> {
  const fileBytes = new Uint8Array(await file.arrayBuffer());
  const work = readMusicalWork(fileBytes);
  return {
    fileName: file.name,
    work,
    clock: new PlaybackClock(work.durationSeconds),
    isIncomplete: isMidiFileIncomplete(fileBytes),
  };
}
