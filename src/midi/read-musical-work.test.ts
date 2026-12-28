import { describe, expect, it } from "vitest";
import {
  createMidiFileBytes,
  createNoteOff,
  createNoteOn,
  createProgramChange,
  createTrackName,
} from "../../test-support/midi-file-builder";
import { MidiImportError, readMusicalWork } from "./read-musical-work";

describe("readMusicalWork", () => {
  it("reads names, notes and duration, and skips tracks without notes", () => {
    const work = readMusicalWork(
      createMidiFileBytes([
        [createTrackName("Conductor")],
        [createTrackName("Violins"), createNoteOn(480, 60), createNoteOff(960, 60)],
        [createTrackName("Cellos"), createNoteOn(0, 48), createNoteOff(480, 48)],
      ]),
    );

    expect(work).toEqual({
      tracks: [
        { name: "Violins", notes: [{ pitch: 60, startSeconds: 0.5, durationSeconds: 1 }] },
        { name: "Cellos", notes: [{ pitch: 48, startSeconds: 0, durationSeconds: 0.5 }] },
      ],
      durationSeconds: 1.5,
    });
  });

  it("applies the tempo of the first track to the notes of the others", () => {
    const work = readMusicalWork(
      createMidiFileBytes([
        [{ type: "setTempo", deltaTime: 0, microsecondsPerBeat: 1_000_000, meta: true }],
        [createNoteOn(480, 60), createNoteOff(480, 60)],
      ]),
    );

    expect(work.tracks[0].notes).toEqual([{ pitch: 60, startSeconds: 1, durationSeconds: 1 }]);
  });

  it("keeps a track whole when its program changes while a note sounds", () => {
    const work = readMusicalWork(
      createMidiFileBytes([
        [
          createTrackName("Violins"),
          createProgramChange(1),
          createNoteOn(0, 60),
          createProgramChange(2),
          createNoteOff(480, 60),
          createNoteOn(0, 62),
          createNoteOff(480, 62),
        ],
      ]),
    );

    expect(work.tracks).toHaveLength(1);
    expect(work.tracks[0].name).toBe("Violins");
    expect(work.tracks[0].notes.map((note) => note.pitch)).toEqual([60, 62]);
  });

  it("splits by channel when a single track holds every note", () => {
    const work = readMusicalWork(
      createMidiFileBytes([
        [
          createTrackName("Whole song"),
          createNoteOn(0, 60, 0),
          createNoteOn(0, 36, 9),
          createNoteOff(480, 60, 0),
          createNoteOff(0, 36, 9),
        ],
      ]),
    );

    expect(work.tracks.map((track) => track.name)).toEqual(["Channel 1", "Channel 10"]);
  });

  it("does not split by channel when several tracks have notes", () => {
    const work = readMusicalWork(
      createMidiFileBytes([
        [
          createTrackName("Violins"),
          createNoteOn(0, 60, 0),
          createNoteOff(480, 60, 0),
          createNoteOn(0, 62, 1),
          createNoteOff(480, 62, 1),
        ],
        [createTrackName("Cellos"), createNoteOn(0, 48), createNoteOff(480, 48)],
      ]),
    );

    expect(work.tracks.map((track) => track.name)).toEqual(["Violins", "Cellos"]);
  });

  it("ends a repeated pitch in the order in which it started", () => {
    const work = readMusicalWork(
      createMidiFileBytes([
        [
          createNoteOn(0, 60),
          createNoteOn(480, 60),
          createNoteOff(480, 60),
          createNoteOff(480, 60),
        ],
      ]),
    );

    expect(work.tracks[0].notes).toEqual([
      { pitch: 60, startSeconds: 0, durationSeconds: 1 },
      { pitch: 60, startSeconds: 0.5, durationSeconds: 1 },
    ]);
  });

  it("extends a note without an ending to the end of its track", () => {
    const work = readMusicalWork(
      createMidiFileBytes([[createNoteOn(0, 60), createNoteOn(0, 64), createNoteOff(960, 64)]]),
    );

    expect(work.tracks[0].notes).toContainEqual({
      pitch: 60,
      startSeconds: 0,
      durationSeconds: 1,
    });
  });

  it("decodes track names written in UTF-8", () => {
    const nameWithOneCharacterPerByte = String.fromCharCode(...new TextEncoder().encode("Violín"));
    const work = readMusicalWork(
      createMidiFileBytes([
        [createTrackName(nameWithOneCharacterPerByte), createNoteOn(0, 60), createNoteOff(480, 60)],
      ]),
    );

    expect(work.tracks[0].name).toBe("Violín");
  });

  describe("with a file cut short", () => {
    const completeFile = createMidiFileBytes([
      [
        createNoteOn(0, 60),
        { type: "setTempo", deltaTime: 480, microsecondsPerBeat: 1_000_000, meta: true },
        createNoteOff(480, 60),
      ],
    ]);

    it.each([
      { cutPart: "the value of a tempo change", byteCount: 32, expectedSeconds: 0.5 },
      { cutPart: "the end of a note", byteCount: 37, expectedSeconds: 1.5 },
    ])("keeps the time up to $cutPart", ({ byteCount, expectedSeconds }) => {
      expect(readMusicalWork(completeFile.slice(0, byteCount))).toEqual({
        tracks: [
          { name: "", notes: [{ pitch: 60, startSeconds: 0, durationSeconds: expectedSeconds }] },
        ],
        durationSeconds: expectedSeconds,
      });
    });

    it.each([24, 25])("ignores a note that starts in its last bytes, cut at %i", (byteCount) => {
      expect(() => readMusicalWork(completeFile.slice(0, byteCount))).toThrow(
        "This MIDI file has no notes.",
      );
    });
  });

  it("explains that a file is not MIDI", () => {
    const readTextFile = () => readMusicalWork(new TextEncoder().encode("This is plain text."));

    expect(readTextFile).toThrow(MidiImportError);
    expect(readTextFile).toThrow("This file is not a valid MIDI file.");
  });

  it("explains that a file has no notes", () => {
    expect(() => readMusicalWork(createMidiFileBytes([[createTrackName("Empty")]]))).toThrow(
      "This MIDI file has no notes.",
    );
  });
});
