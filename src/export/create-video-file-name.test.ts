/** Checks the names suggested for exported videos. */

import { expect, it } from "vitest";
import { createVideoFileName } from "./create-video-file-name";

it.each([
  ["quartet", "quartet.mp4"],
  ["quartet.v2", "quartet.v2.mp4"],
  ["Quartet: I/II?", "Quartet- I-II-.mp4"],
])("suggests a video name for %s", (projectName, videoFileName) => {
  expect(createVideoFileName(projectName)).toBe(videoFileName);
});
