/**
 * Translates between MIDI note numbers and names such as "C3". The fields that choose a range
 * of notes use it, so that the user writes the names of their music software.
 */

const PITCH_CLASS_NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
const PITCHES_PER_OCTAVE = 12;
/** Makes middle C, the note 60, "C3", as in Cubase, Logic and Kontakt. Others call it "C4". */
const LOWEST_OCTAVE = -2;
const HIGHEST_MIDI_PITCH = 127;
/** A letter, an optional sharp or flat, and the octave. */
const NOTE_NAME_PATTERN = /^([a-g])([#♯b♭]?)(-?\d)$/i;

/** Always uses sharps: a pitch alone doesn't tell whether it was written as a flat. */
export function formatNoteName(pitch: number): string {
  const octave = Math.floor(pitch / PITCHES_PER_OCTAVE) + LOWEST_OCTAVE;
  return `${PITCH_CLASS_NAMES[pitch % PITCHES_PER_OCTAVE]}${octave}`;
}

/** Returns null when the text is not the name of a MIDI note, from C-2 to G8. */
export function parseNoteName(text: string): number | null {
  const match = NOTE_NAME_PATTERN.exec(text.trim());
  if (!match) {
    return null;
  }
  const [, letter, accidental, octaveText] = match;
  const pitchOfOctave = (Number(octaveText) - LOWEST_OCTAVE) * PITCHES_PER_OCTAVE;
  const pitch =
    pitchOfOctave +
    PITCH_CLASS_NAMES.indexOf(letter.toUpperCase()) +
    getAccidentalOffset(accidental);
  return pitch >= 0 && pitch <= HIGHEST_MIDI_PITCH ? pitch : null;
}

function getAccidentalOffset(accidental: string): number {
  if (accidental === "") {
    return 0;
  }
  return accidental === "#" || accidental === "♯" ? 1 : -1;
}
