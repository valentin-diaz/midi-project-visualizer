import { describe, expect, it } from "vitest";
import {
  createMidiFileBytes,
  createNoteOff,
  createNoteOn,
} from "../../test-support/midi-file-builder";
import { isMidiFileIncomplete } from "./is-midi-file-incomplete";

const HEADER_BYTES = 14;

describe("isMidiFileIncomplete", () => {
  const firstTrack = [createNoteOn(0, 60), createNoteOff(480, 60)];
  const secondTrack = [createNoteOn(0, 72), createNoteOff(480, 72)];
  const completeFile = createMidiFileBytes([firstTrack, secondTrack]);
  const firstTrackEnd = createMidiFileBytes([firstTrack]).length;

  it("accepts a complete file", () => {
    expect(isMidiFileIncomplete(completeFile)).toBe(false);
  });

  it("accepts extra bytes after the last track", () => {
    expect(isMidiFileIncomplete(Uint8Array.from([...completeFile, 0, 0, 0]))).toBe(false);
  });

  it.each([
    { missingPart: "every track", byteCount: HEADER_BYTES },
    { missingPart: "a whole track", byteCount: firstTrackEnd },
    { missingPart: "part of a track's header", byteCount: firstTrackEnd + 5 },
    { missingPart: "the last byte", byteCount: completeFile.length - 1 },
  ])("detects that $missingPart is missing", ({ byteCount }) => {
    expect(isMidiFileIncomplete(completeFile.slice(0, byteCount))).toBe(true);
  });
});
