/** Browser journeys for choosing which notes are shown: those of each track and the keyboard's. */

import { expect, type Page, test } from "@playwright/test";
import {
  createMidiFileBytes,
  createNoteOff,
  createNoteOn,
  createTrackName,
} from "../test-support/midi-file-builder";
import { expectNoteColorInPreview } from "../test-support/note-colors";

const VIOLIN_KEYSWITCH = 24;
const VIOLIN_PITCH = 72;
const CELLO_KEYSWITCH = 36;
const CELLO_PITCH = 48;
/** Above the last key of a piano. */
const PICCOLO_PITCH = 110;

/** Every note lasts the whole work, ten seconds. */
function createHeldNotes(trackName: string, pitches: number[]) {
  return [
    createTrackName(trackName),
    ...pitches.map((pitch) => createNoteOn(0, pitch)),
    ...pitches.map((pitch, index) => createNoteOff(index === 0 ? 9600 : 0, pitch)),
  ];
}

const TRIO_BYTES = createMidiFileBytes([
  createHeldNotes("Violins", [VIOLIN_KEYSWITCH, VIOLIN_PITCH]),
  createHeldNotes("Cellos", [CELLO_KEYSWITCH, CELLO_PITCH]),
  createHeldNotes("Piccolo", [PICCOLO_PITCH]),
]);

function getLowestNoteInput(page: Page, ownerName: string) {
  return page.getByRole("textbox", { name: `Lowest note of ${ownerName}` });
}

function getHighestNoteInput(page: Page, ownerName: string) {
  return page.getByRole("textbox", { name: `Highest note of ${ownerName}` });
}

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await page.getByLabel("MIDI file").setInputFiles({
    name: "trio.mid",
    mimeType: "audio/midi",
    buffer: Buffer.from(TRIO_BYTES),
  });
  await expect(page.getByText("trio · 3 tracks · 0:10")).toBeVisible();
});

test("warns about the notes outside the keyboard, and fits it to them", async ({ page }) => {
  const lowestInput = getLowestNoteInput(page, "the keyboard");
  const highestInput = getHighestNoteInput(page, "the keyboard");
  const fitButton = page.getByRole("button", { name: "Fit to notes" });
  await page.getByLabel("Color of Piccolo").fill("#ff0000");
  await expect(lowestInput).toHaveValue("A-1");
  await expect(highestInput).toHaveValue("C7");
  await expect(page.getByText("1 note is outside the keyboard range")).toBeVisible();

  await fitButton.click();

  await expect(lowestInput).toHaveValue("C0");
  await expect(highestInput).toHaveValue("B7");
  await expect(page.getByText("outside the keyboard range")).toBeHidden();
  await expect(fitButton).toBeDisabled();
  await expectNoteColorInPreview(page, PICCOLO_PITCH, [255, 0, 0], {
    lowestPitch: 24,
    highestPitch: 119,
  });

  await page.getByRole("button", { name: "Undo" }).click();
  await expect(lowestInput).toHaveValue("A-1");
  await expect(highestInput).toHaveValue("C7");
});

test("brings back the 88 keys of a piano in one step", async ({ page }) => {
  const lowestInput = getLowestNoteInput(page, "the keyboard");
  const highestInput = getHighestNoteInput(page, "the keyboard");
  const pianoButton = page.getByRole("button", { name: "Show the 88 keys of a piano" });
  await page.getByLabel("Color of Cellos").fill("#ff0000");
  await expect(pianoButton).toBeDisabled();
  await page.getByRole("button", { name: "Fit to notes" }).click();
  await expect(lowestInput).toHaveValue("C0");

  await pianoButton.click();

  await expect(lowestInput).toHaveValue("A-1");
  await expect(highestInput).toHaveValue("C7");
  await expect(page.getByText("1 note is outside the keyboard range")).toBeVisible();
  await expect(pianoButton).toBeDisabled();
  await expectNoteColorInPreview(page, CELLO_PITCH, [255, 0, 0]);

  await page.getByRole("button", { name: "Undo" }).click();
  await expect(lowestInput).toHaveValue("C0");
  await expect(highestInput).toHaveValue("B7");
});

test("shows the part of the keyboard that is written", async ({ page }) => {
  const lowestInput = getLowestNoteInput(page, "the keyboard");
  const highestInput = getHighestNoteInput(page, "the keyboard");
  await page.getByLabel("Color of Cellos").fill("#ff0000");

  await lowestInput.fill("c2");
  await lowestInput.press("Enter");

  await expect(lowestInput).toHaveValue("C2");
  await expect(page.getByText("3 notes are outside the keyboard range")).toBeVisible();
  await expectNoteColorInPreview(page, CELLO_PITCH, [255, 0, 0], {
    lowestPitch: 48,
    highestPitch: 108,
  });

  for (const ignoredText of ["violin", "G#8", ""]) {
    await lowestInput.fill(ignoredText);
    await lowestInput.press("Enter");
    await expect(lowestInput).toHaveValue("C2");
  }
  await lowestInput.fill("D2");
  await lowestInput.press("Escape");
  await expect(lowestInput).toHaveValue("C2");

  // The other end follows, and keeps the focus that Tab gives it.
  await lowestInput.fill("C8");
  await lowestInput.press("Tab");
  await expect(highestInput).toHaveValue("C8");
  await expect(highestInput).toBeFocused();
});

test("replaces the note of a field with what is typed after a click", async ({ page }) => {
  const lowestInput = getLowestNoteInput(page, "the keyboard");
  await expect(lowestInput).toHaveValue("A-1");

  await lowestInput.click();
  await page.keyboard.type("c2");
  await page.keyboard.press("Enter");

  await expect(lowestInput).toHaveValue("C2");
  await expect(page.getByText("3 notes are outside the keyboard range")).toBeVisible();
});

test("doesn't count the notes of hidden tracks", async ({ page }) => {
  await expect(page.getByText("1 note is outside the keyboard range")).toBeVisible();

  await page.getByRole("button", { name: "Hide Piccolo" }).click();
  await expect(page.getByText("outside the keyboard range")).toBeHidden();
  for (const trackName of ["Violins", "Cellos"]) {
    await page.getByRole("button", { name: `Hide ${trackName}` }).click();
  }

  await expect(page.getByRole("button", { name: "Fit to notes" })).toBeDisabled();
});
