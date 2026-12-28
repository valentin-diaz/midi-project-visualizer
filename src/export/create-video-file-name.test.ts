import { expect, it } from "vitest";
import { createVideoFileName } from "./create-video-file-name";

it.each([
  ["quartet.mid", "quartet.mp4"],
  ["Quartet.MIDI", "Quartet.mp4"],
  ["quartet.v2.mid", "quartet.v2.mp4"],
  ["quartet", "quartet.mp4"],
])("suggests a video name for %s", (midiFileName, videoFileName) => {
  expect(createVideoFileName(midiFileName)).toBe(videoFileName);
});
