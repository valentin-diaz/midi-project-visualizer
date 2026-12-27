/** Writes stress-test.mid: 100 tracks and 10 minutes, always identical. */
import { writeFileSync } from "node:fs";
import { type MidiEvent, writeMidi } from "midi-file";

const OUTPUT_FILE = "stress-test.mid";
const TRACK_COUNT = 100;
const TICKS_PER_BEAT = 480;
/** Ten minutes at 120 beats per minute, the default MIDI tempo. */
const TOTAL_TICKS = 1200 * TICKS_PER_BEAT;
/** Eighths, quarters, whole notes and eighths again: moving lines and sustained ones. */
const NOTE_DURATIONS_IN_TICKS = [240, 480, 1920, 240];
const SCALE_INTERVALS = [0, 2, 4, 5, 7, 9, 11, 12];

function createTrackEvents(trackIndex: number): MidiEvent[] {
  const noteDuration = NOTE_DURATIONS_IN_TICKS[trackIndex % NOTE_DURATIONS_IN_TICKS.length];
  const lowestPitch = 24 + (trackIndex % 72);
  const channel = trackIndex % 16;
  const events: MidiEvent[] = [
    { type: "trackName", deltaTime: 0, text: `Track ${trackIndex + 1}`, meta: true },
  ];
  for (let noteIndex = 0; noteIndex < TOTAL_TICKS / noteDuration; noteIndex += 1) {
    const noteNumber = lowestPitch + SCALE_INTERVALS[noteIndex % SCALE_INTERVALS.length];
    events.push(
      { type: "noteOn", deltaTime: 0, channel, noteNumber, velocity: 100 },
      { type: "noteOff", deltaTime: noteDuration, channel, noteNumber, velocity: 0 },
    );
  }
  events.push({ type: "endOfTrack", deltaTime: 0, meta: true });
  return events;
}

const midiBytes = writeMidi({
  header: { format: 1, numTracks: TRACK_COUNT, ticksPerBeat: TICKS_PER_BEAT },
  tracks: Array.from({ length: TRACK_COUNT }, (_, trackIndex) => createTrackEvents(trackIndex)),
});
writeFileSync(OUTPUT_FILE, Uint8Array.from(midiBytes));
console.log(`Created ${OUTPUT_FILE}`);
