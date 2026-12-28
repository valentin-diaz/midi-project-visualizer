import { expect, type Page, test } from "@playwright/test";
import {
  createMidiFileBytes,
  createNoteOff,
  createNoteOn,
  createTrackName,
} from "../test-support/midi-file-builder";

const NOTE_COUNT = 20;
const TICKS_PER_SECOND = 960;

/** Two tracks of 20 seconds, with one note per second. */
const TWENTY_SECOND_WORK_BYTES = createMidiFileBytes(
  [72, 48].map((firstPitch) => [
    createTrackName(`Track from ${firstPitch}`),
    ...Array.from({ length: NOTE_COUNT }, (_, noteIndex) => [
      createNoteOn(0, firstPitch + (noteIndex % 5)),
      createNoteOff(TICKS_PER_SECOND, firstPitch + (noteIndex % 5)),
    ]).flat(),
  ]),
);

async function readPositionSeconds(page: Page): Promise<number> {
  return Number(await page.getByRole("slider", { name: "Position" }).getAttribute("aria-valuenow"));
}

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await page.getByLabel("MIDI file").setInputFiles({
    name: "scale.mid",
    mimeType: "audio/midi",
    buffer: Buffer.from(TWENTY_SECOND_WORK_BYTES),
  });
  await expect(page.getByText("0:00 / 0:20")).toBeVisible();
});

test("plays, moves the notes and pauses", async ({ page }) => {
  const preview = page.getByRole("img", { name: "Piano roll preview" });
  // Gives the renderer time to draw the first frame, so the images differ only by movement.
  await page.waitForTimeout(500);
  const imageAtStart = await preview.screenshot();

  await page.getByRole("button", { name: "Play" }).click();
  await expect.poll(() => readPositionSeconds(page)).toBeGreaterThan(1);
  await page.getByRole("button", { name: "Pause" }).click();
  await expect(page.getByRole("button", { name: "Play" })).toBeVisible();

  const pausedPosition = await readPositionSeconds(page);
  await page.waitForTimeout(300);
  expect(await readPositionSeconds(page)).toBe(pausedPosition);
  expect((await preview.screenshot()).equals(imageAtStart)).toBe(false);
});

test("jumps to the clicked point of the bar", async ({ page }) => {
  await page.getByTestId("seek-bar").click();

  const positionSeconds = await readPositionSeconds(page);
  expect(positionSeconds).toBeGreaterThan(9.5);
  expect(positionSeconds).toBeLessThan(10.5);
});

test("responds to the keyboard, whatever has the focus", async ({ page }) => {
  await page.getByRole("slider", { name: "Position" }).focus();
  await page.keyboard.press("ArrowRight");
  await expect(page.getByText("0:05 / 0:20")).toBeVisible();
  await page.keyboard.press("ArrowLeft");
  await expect(page.getByText("0:00 / 0:20")).toBeVisible();

  await page.getByRole("button", { name: "Play" }).focus();
  await page.keyboard.press("Space");
  await expect(page.getByRole("button", { name: "Pause" })).toBeVisible();
  await page.keyboard.press("Space");
  await expect(page.getByRole("button", { name: "Play" })).toBeVisible();

  await page.keyboard.press("Home");
  await expect.poll(() => readPositionSeconds(page)).toBe(0);
});

test("stops at the end and starts over", async ({ page }) => {
  for (let jumpCount = 0; jumpCount < 4; jumpCount += 1) {
    await page.keyboard.press("ArrowRight");
  }
  await expect(page.getByText("0:20 / 0:20")).toBeVisible();

  await page.getByRole("button", { name: "Play" }).click();

  await expect(page.getByRole("button", { name: "Pause" })).toBeVisible();
  expect(await readPositionSeconds(page)).toBeLessThan(5);
});
