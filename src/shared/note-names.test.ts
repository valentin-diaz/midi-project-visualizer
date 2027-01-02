/** Checks the names of the notes, and the texts accepted as one. */

import { expect, it } from "vitest";
import { formatNoteName, parseNoteName } from "./note-names";

it.each([
  [0, "C-2"],
  [21, "A-1"],
  [60, "C3"],
  [61, "C#3"],
  [108, "C7"],
  [127, "G8"],
])("names the pitch %i as %s, and reads it back", (pitch, noteName) => {
  expect(formatNoteName(pitch)).toBe(noteName);
  expect(parseNoteName(noteName)).toBe(pitch);
});

it.each([
  [" c#2 ", 49],
  ["Db2", 49],
  ["d♭2", 49],
  ["b2", 59],
  ["bb2", 58],
  // These two belong to the octave of their letter, not to the one where they sound.
  ["Cb3", 59],
  ["B#2", 60],
])("reads %j", (text, pitch) => {
  expect(parseNoteName(text)).toBe(pitch);
});

it.each(["", "C", "3", "H2", "C##2", "C10", "G#8", "Cb-2", "60"])("rejects %j", (text) => {
  expect(parseNoteName(text)).toBeNull();
});
