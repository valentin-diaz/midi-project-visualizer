import { type MidiEvent, writeMidi } from "midi-file";

export const TICKS_PER_BEAT = 480;

export function createNoteOn(deltaTime: number, noteNumber: number, channel = 0): MidiEvent {
  return { type: "noteOn", deltaTime, noteNumber, channel, velocity: 100 };
}

export function createNoteOff(deltaTime: number, noteNumber: number, channel = 0): MidiEvent {
  return { type: "noteOff", deltaTime, noteNumber, channel, velocity: 0 };
}

export function createTrackName(text: string): MidiEvent {
  return { type: "trackName", deltaTime: 0, text, meta: true };
}

export function createProgramChange(programNumber: number): MidiEvent {
  return { type: "programChange", deltaTime: 0, channel: 0, programNumber };
}

/** Builds a format 1 file at 120 beats per minute, unless a track sets another tempo. */
export function createMidiFileBytes(tracks: MidiEvent[][]): Uint8Array {
  const tracksWithEnding = tracks.map((events): MidiEvent[] => [
    ...events,
    { type: "endOfTrack", deltaTime: 0, meta: true },
  ]);
  return Uint8Array.from(
    writeMidi({
      header: { format: 1, numTracks: tracks.length, ticksPerBeat: TICKS_PER_BEAT },
      tracks: tracksWithEnding,
    }),
  );
}
