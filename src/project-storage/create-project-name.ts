/** Chooses the first name of a project from its MIDI file. It is used when importing one. */

/** For example, "quartet.mid" gives "quartet". */
export function createProjectName(midiFileName: string): string {
  return midiFileName.replace(/\.midi?$/i, "").trim() || "Untitled";
}
