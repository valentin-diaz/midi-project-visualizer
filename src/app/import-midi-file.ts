import type { MusicalWork } from "../midi/musical-work";
import { readMusicalWork } from "../midi/read-musical-work";

export interface ImportedWork {
  fileName: string;
  work: MusicalWork;
}

export async function importMidiFile(file: File): Promise<ImportedWork> {
  const fileBytes = new Uint8Array(await file.arrayBuffer());
  const work = readMusicalWork(fileBytes);
  return { fileName: file.name, work };
}
