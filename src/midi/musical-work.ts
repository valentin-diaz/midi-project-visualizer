export interface MusicalNote {
  /** MIDI note number, from 0 to 127. Middle C is 60. */
  pitch: number;
  startSeconds: number;
  durationSeconds: number;
}

export interface MusicalTrack {
  /** The name stored in the MIDI file, or an empty string when it has none. */
  name: string;
  /** Sorted by start time. */
  notes: MusicalNote[];
}

export interface MusicalWork {
  /** Only tracks with notes, in the order of the file. */
  tracks: MusicalTrack[];
  /** When the last note ends. */
  durationSeconds: number;
}
