import { type MidiData, type MidiEvent, parseMidi } from "midi-file";
import type { MusicalNote, MusicalTrack, MusicalWork } from "./musical-work";
import {
  createTickToSecondsConverter,
  type TempoChange,
  type TickToSecondsConverter,
} from "./tick-to-seconds";

/** A problem with the file whose message can be shown to the user as is. */
export class MidiImportError extends Error {
  override name = "MidiImportError";
}

interface NoteWithChannel extends MusicalNote {
  /** From 0 to 15, as stored in the file. */
  channel: number;
}

interface TrackContent {
  name: string;
  notes: NoteWithChannel[];
}

export function readMusicalWork(fileBytes: Uint8Array): MusicalWork {
  const midiData = parseMidiOrExplainFailure(fileBytes);
  const convertTickToSeconds = createConverterForFile(midiData);
  const tracksWithNotes = midiData.tracks
    .map((events) => readTrackContent(events, convertTickToSeconds))
    .filter((track) => track.notes.length > 0);

  if (tracksWithNotes.length === 0) {
    throw new MidiImportError("This MIDI file has no notes.");
  }

  const tracks =
    tracksWithNotes.length === 1
      ? splitByChannelWhenItHasSeveral(tracksWithNotes[0])
      : tracksWithNotes.map(removeChannels);
  return { tracks, durationSeconds: findEndOfLastNote(tracks) };
}

function parseMidiOrExplainFailure(fileBytes: Uint8Array): MidiData {
  try {
    return parseMidi(fileBytes);
  } catch {
    throw new MidiImportError("This file is not a valid MIDI file.");
  }
}

function createConverterForFile({ header, tracks }: MidiData): TickToSecondsConverter {
  if (header.framesPerSecond && header.ticksPerFrame) {
    return createConverterForTimecode(header.framesPerSecond, header.ticksPerFrame);
  }
  if (!header.ticksPerBeat) {
    throw new MidiImportError("This file is not a valid MIDI file.");
  }
  return createTickToSecondsConverter(header.ticksPerBeat, tracks.flatMap(readTempoChanges));
}

/** Some files count video frames instead of beats. Tempo doesn't affect them. */
function createConverterForTimecode(
  framesPerSecond: number,
  ticksPerFrame: number,
): TickToSecondsConverter {
  // The standard writes 29 to mean 29.97 frames per second.
  const exactFramesPerSecond = framesPerSecond === 29 ? 30_000 / 1001 : framesPerSecond;
  return (tick) => tick / (exactFramesPerSecond * ticksPerFrame);
}

function readTempoChanges(events: readonly MidiEvent[]): TempoChange[] {
  const tempoChanges: TempoChange[] = [];
  let currentTick = 0;
  for (const event of events) {
    currentTick += event.deltaTime;
    // In a file cut short, midi-file fills the values it could not read with NaN or undefined.
    if (event.type === "setTempo" && !Number.isNaN(event.microsecondsPerBeat)) {
      tempoChanges.push({
        tick: currentTick,
        microsecondsPerQuarterNote: event.microsecondsPerBeat,
      });
    }
  }
  return tempoChanges;
}

function readTrackContent(
  events: readonly MidiEvent[],
  convertTickToSeconds: TickToSecondsConverter,
): TrackContent {
  let name: string | undefined;
  const notes: NoteWithChannel[] = [];
  const startTicksOfSoundingNotes = new Map<string, number[]>();
  let currentTick = 0;

  function addNote(channel: number, pitch: number, startTick: number) {
    const startSeconds = convertTickToSeconds(startTick);
    const durationSeconds = convertTickToSeconds(currentTick) - startSeconds;
    notes.push({ channel, pitch, startSeconds, durationSeconds });
  }

  for (const event of events) {
    currentTick += event.deltaTime;
    if (event.type === "trackName") {
      name ??= decodeMidiText(event.text);
    } else if (event.type === "noteOn" && event.velocity !== undefined) {
      const soundingNoteKey = `${event.channel}:${event.noteNumber}`;
      const startTicks = startTicksOfSoundingNotes.get(soundingNoteKey) ?? [];
      startTicks.push(currentTick);
      startTicksOfSoundingNotes.set(soundingNoteKey, startTicks);
    } else if (event.type === "noteOff") {
      const soundingNoteKey = `${event.channel}:${event.noteNumber}`;
      const startTick = startTicksOfSoundingNotes.get(soundingNoteKey)?.shift();
      if (startTick !== undefined) {
        addNote(event.channel, event.noteNumber, startTick);
      }
    }
  }

  // Notes the file never ends last until the end of their track.
  for (const [soundingNoteKey, startTicks] of startTicksOfSoundingNotes) {
    const [channel, pitch] = soundingNoteKey.split(":").map(Number);
    for (const startTick of startTicks) {
      addNote(channel, pitch, startTick);
    }
  }

  notes.sort((first, second) => first.startSeconds - second.startSeconds);
  return { name: name ?? "", notes };
}

/** midi-file maps each byte to one character, which garbles UTF-8 names such as "Violín". */
function decodeMidiText(textWithOneCharacterPerByte: string): string {
  const bytes = Uint8Array.from(textWithOneCharacterPerByte, (character) =>
    character.charCodeAt(0),
  );
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return textWithOneCharacterPerByte;
  }
}

function splitByChannelWhenItHasSeveral(track: TrackContent): MusicalTrack[] {
  const usedChannels = [...new Set(track.notes.map((note) => note.channel))].sort(
    (first, second) => first - second,
  );
  if (usedChannels.length === 1) {
    return [removeChannels(track)];
  }
  return usedChannels.map((channel) =>
    removeChannels({
      // Musicians count channels from 1.
      name: `Channel ${channel + 1}`,
      notes: track.notes.filter((note) => note.channel === channel),
    }),
  );
}

function removeChannels({ name, notes }: TrackContent): MusicalTrack {
  return {
    name,
    notes: notes.map(({ pitch, startSeconds, durationSeconds }) => ({
      pitch,
      startSeconds,
      durationSeconds,
    })),
  };
}

function findEndOfLastNote(tracks: readonly MusicalTrack[]): number {
  let endOfLastNote = 0;
  for (const track of tracks) {
    for (const note of track.notes) {
      endOfLastNote = Math.max(endOfLastNote, note.startSeconds + note.durationSeconds);
    }
  }
  return endOfLastNote;
}
