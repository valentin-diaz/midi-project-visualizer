import type { MusicalWork } from "../midi/musical-work";
import { readMusicalWork } from "../midi/read-musical-work";
import { PlaybackClock } from "../playback/playback-clock";

export interface ImportedWork {
  fileName: string;
  work: MusicalWork;
  clock: PlaybackClock;
}

export async function importMidiFile(file: File): Promise<ImportedWork> {
  const fileBytes = new Uint8Array(await file.arrayBuffer());
  const work = readMusicalWork(fileBytes);
  return { fileName: file.name, work, clock: new PlaybackClock(work.durationSeconds) };
}
