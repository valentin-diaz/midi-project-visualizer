/** Checks the text that tells how big a work is. */

import { expect, it } from "vitest";
import { describeWorkSize } from "./describe-work-size";

it.each([
  [1, 10, "1 track · 0:10"],
  [100, 600, "100 tracks · 10:00"],
])("describes a work with %i tracks", (trackCount, durationSeconds, description) => {
  expect(describeWorkSize(trackCount, durationSeconds)).toBe(description);
});
