import { expect, it } from "vitest";
import { formatPlaybackTime } from "./format-playback-time";

it.each([
  { totalSeconds: 0, expectedText: "0:00" },
  { totalSeconds: 59.9, expectedText: "0:59" },
  { totalSeconds: 75.9, expectedText: "1:15" },
  { totalSeconds: 600, expectedText: "10:00" },
])("writes $totalSeconds seconds as $expectedText", ({ totalSeconds, expectedText }) => {
  expect(formatPlaybackTime(totalSeconds)).toBe(expectedText);
});
