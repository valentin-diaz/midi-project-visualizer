/** Suggests a video name from the MIDI's, for example "quartet.mid" as "quartet.mp4". */
export function createVideoFileName(midiFileName: string): string {
  return `${midiFileName.replace(/\.midi?$/i, "")}.mp4`;
}
