/** Checks the names that new projects get from their MIDI files. */

import { expect, it } from "vitest";
import { createProjectName } from "./create-project-name";

it.each([
  ["quartet.mid", "quartet"],
  ["Quartet.MIDI", "Quartet"],
  ["quartet.v2.mid", "quartet.v2"],
  ["quartet", "quartet"],
  [".mid", "Untitled"],
])("names the project of %s", (midiFileName, projectName) => {
  expect(createProjectName(midiFileName)).toBe(projectName);
});
