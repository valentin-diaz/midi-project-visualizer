/** Browser journeys for choosing which notes are shown: those of each track and the keyboard's. */

import { expect, type Page, test } from "@playwright/test";
import {
  createMidiFileBytes,
  createNoteOff,
  createNoteOn,
  createTrackName,
} from "../test-support/midi-file-builder";
import { BACKGROUND_COLOR, expectNoteColorInPreview } from "../test-support/note-colors";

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

test("hides the keyswitches of one track, and brings them back", async ({ page }) => {
  const lowestInput = getLowestNoteInput(page, "Violins");
  const highestInput = getHighestNoteInput(page, "Violins");
  const showAllNotesButton = page.getByRole("button", { name: "Show all notes of Violins" });
  await page.getByLabel("Color of Violins").fill("#ff0000");
  await page.getByLabel("Color of Cellos").fill("#0000ff");
  await expect(lowestInput).toHaveValue("C0");
  await expect(highestInput).toHaveValue("C4");
  await expectNoteColorInPreview(page, VIOLIN_KEYSWITCH, [255, 0, 0]);
  await expect(showAllNotesButton).toBeHidden();

  await lowestInput.fill("g2");
  await lowestInput.press("Enter");

  await expect(lowestInput).toHaveValue("G2");
  await expect(highestInput).toHaveValue("C4");
  await expect(page.getByText("1 note left out")).toBeVisible();
  await expectNoteColorInPreview(page, VIOLIN_KEYSWITCH, BACKGROUND_COLOR);
  await expectNoteColorInPreview(page, VIOLIN_PITCH, [255, 0, 0]);
  await expectNoteColorInPreview(page, CELLO_KEYSWITCH, [0, 0, 255]);

  // Leaving the field empty removes only its limit.
  await lowestInput.fill("");
  await lowestInput.press("Enter");
  await expect(lowestInput).toHaveValue("C0");
  await expect(showAllNotesButton).toBeHidden();

  await page.getByRole("button", { name: "Undo" }).click();
  await expect(lowestInput).toHaveValue("G2");
  await showAllNotesButton.dblclick();
  await expect(lowestInput).toHaveValue("C0");
  await expectNoteColorInPreview(page, VIOLIN_KEYSWITCH, [255, 0, 0]);
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(lowestInput).toHaveValue("G2");
});

test("responds to a click that also confirms a note", async ({ page }) => {
  // Confirming adds a line to the first row, which moves the second one.
  await getLowestNoteInput(page, "Violins").fill("G2");
  await page.getByRole("button", { name: "Hide Cellos" }).click();

  await expect(page.getByText("1 note left out")).toBeVisible();
  await expect(page.getByRole("button", { name: "Show Cellos" })).toBeVisible();
});

test("fits the keyboard without the keyswitches", async ({ page }) => {
  await getLowestNoteInput(page, "Violins").fill("G2");
  await getLowestNoteInput(page, "Cellos").fill("C2");
  await page.getByRole("button", { name: "Fit to notes" }).click();

  await expect(getLowestNoteInput(page, "the keyboard")).toHaveValue("C2");
  await expect(getHighestNoteInput(page, "the keyboard")).toHaveValue("B7");
  await expect(page.getByText("outside the keyboard range")).toBeHidden();
});

test("gives the selected tracks the same range in one step", async ({ page }) => {
  const undoButton = page.getByRole("button", { name: "Undo" });
  const violinsCheckbox = page.getByRole("checkbox", { name: "Select Violins" });
  await violinsCheckbox.check();
  await page.getByRole("checkbox", { name: "Select Cellos" }).check();
  await page.getByRole("button", { name: "Notes…" }).click();
  await expect(getLowestNoteInput(page, "the selected tracks")).toBeFocused();
  await page.keyboard.type("c2");

  await page.getByRole("button", { name: "Apply" }).dblclick();

  await expect(getLowestNoteInput(page, "the selected tracks")).toBeHidden();
  await expect(getLowestNoteInput(page, "Violins")).toHaveValue("C2");
  await expect(getLowestNoteInput(page, "Cellos")).toHaveValue("C2");
  // The empty field left the highest notes alone.
  await expect(getHighestNoteInput(page, "Violins")).toHaveValue("C4");
  await expect(getLowestNoteInput(page, "Piccolo")).toHaveValue("D7");
  await expect(page.getByText("1 note left out")).toHaveCount(2);
  await expect(violinsCheckbox).toBeChecked();

  await undoButton.click();
  await expect(getLowestNoteInput(page, "Violins")).toHaveValue("C0");
  await expect(getLowestNoteInput(page, "Cellos")).toHaveValue("C1");
  await expect(undoButton).toBeDisabled();

  await page.getByRole("button", { name: "Redo" }).click();
  await expect(page.getByText("1 note left out")).toHaveCount(2);
  await page.getByRole("button", { name: "Notes…" }).click();
  await page.getByRole("button", { name: "Show all notes", exact: true }).click();
  await expect(page.getByText("1 note left out")).toHaveCount(0);
});

test("changes nothing when the window of the notes is closed or applied empty", async ({
  page,
}) => {
  await page.getByRole("checkbox", { name: "Select all" }).check();
  const notesButton = page.getByRole("button", { name: "Notes…" });

  await notesButton.click();
  await page.keyboard.type("c2");
  await page.keyboard.press("Escape");
  await expect(getLowestNoteInput(page, "the selected tracks")).toBeHidden();
  await expect(notesButton).toBeFocused();

  await notesButton.click();
  await expect(getLowestNoteInput(page, "the selected tracks")).toHaveValue("");
  await page.getByRole("button", { name: "Apply" }).click();
  await expect(page.getByRole("button", { name: "Undo" })).toBeDisabled();
});

test("shows an end that nobody chose in a softer color", async ({ page }) => {
  const lowestInput = getLowestNoteInput(page, "Violins");
  const highestInput = getHighestNoteInput(page, "Violins");
  const readTextColor = (input: typeof lowestInput) =>
    input.evaluate((element) => getComputedStyle(element).color);
  const automaticColor = await readTextColor(lowestInput);
  expect(await readTextColor(highestInput)).toBe(automaticColor);

  await lowestInput.fill("G2");
  await lowestInput.press("Enter");

  await expect(lowestInput).toHaveValue("G2");
  await expect(lowestInput).not.toHaveCSS("color", automaticColor);
  await expect(highestInput).toHaveCSS("color", automaticColor);
});

test("fits the keyboard with the click that also confirms a note", async ({ page }) => {
  const fitButton = page.getByRole("button", { name: "Fit to notes" });
  await fitButton.click();
  await expect(getLowestNoteInput(page, "the keyboard")).toHaveValue("C0");
  await expect(fitButton).toBeDisabled();
  await getLowestNoteInput(page, "Violins").fill("G2");

  // The button is enabled in the middle of this click. A locator would wait for it before.
  const buttonBox = await fitButton.boundingBox();
  if (!buttonBox) {
    throw new Error("The button is not on the screen.");
  }
  await page.mouse.click(buttonBox.x + buttonBox.width / 2, buttonBox.y + buttonBox.height / 2);

  await expect(getLowestNoteInput(page, "Violins")).toHaveValue("G2");
  await expect(getLowestNoteInput(page, "the keyboard")).toHaveValue("C1");
  await expect(getHighestNoteInput(page, "the keyboard")).toHaveValue("B7");
  await expect(fitButton).toBeDisabled();
});

for (const viewport of [
  { width: 1280, height: 720 },
  { width: 900, height: 600 },
]) {
  test(`fits the fullest row in the panel at ${viewport.width} pixels`, async ({ page }) => {
    const trackName = "First violins, long articulations";
    await page.setViewportSize(viewport);
    await page.getByLabel("MIDI file").setInputFiles({
      name: "long name.mid",
      mimeType: "audio/midi",
      buffer: Buffer.from(createMidiFileBytes([createHeldNotes(trackName, [24, 72])])),
    });
    await page.getByRole("checkbox", { name: `Select ${trackName}` }).check();
    await page.getByRole("button", { name: "Move to…" }).click();
    await page.getByRole("menuitem", { name: "New group" }).click();
    const row = page.getByRole("list", { name: "Tracks in Group 1" }).getByRole("listitem");
    await expect(row).toHaveCount(1);

    await page.getByLabel(`Color of ${trackName}`).fill("#ff0000");
    await page.getByRole("slider", { name: `Opacity of ${trackName}` }).focus();
    await page.keyboard.press("PageDown");
    await getLowestNoteInput(page, trackName).fill("G2");
    await getLowestNoteInput(page, trackName).press("Enter");

    await expect(row.getByText("1 note left out")).toBeVisible();
    await expect(row.getByRole("button", { name: "Use group color" })).toBeVisible();
    await expect(row.getByRole("button", { name: "Use group opacity" })).toBeVisible();
    const panel = page.getByRole("complementary", { name: "Tracks" });
    const overflowingBoxCount = await panel.evaluate(
      (element) =>
        [element, ...element.querySelectorAll("div, ul, li")].filter(
          ({ scrollWidth, clientWidth }) => scrollWidth > clientWidth,
        ).length,
    );
    expect(overflowingBoxCount).toBe(0);
  });
}

test("opens the window of the notes with the limits that the selected tracks share", async ({
  page,
}) => {
  const notesButton = page.getByRole("button", { name: "Notes…" });
  const applyButton = page.getByRole("button", { name: "Apply" });
  const lowestOfSelection = getLowestNoteInput(page, "the selected tracks");
  const highestOfSelection = getHighestNoteInput(page, "the selected tracks");
  for (const trackName of ["Violins", "Cellos"]) {
    await page.getByRole("checkbox", { name: `Select ${trackName}` }).check();
  }
  await notesButton.click();
  await lowestOfSelection.fill("C2");
  await applyButton.click();

  await notesButton.click();
  await expect(lowestOfSelection).toHaveValue("C2");
  await expect(highestOfSelection).toHaveValue("");

  // Emptying a field that had a note removes its limit.
  await lowestOfSelection.fill("");
  await applyButton.click();
  await expect(getLowestNoteInput(page, "Violins")).toHaveValue("C0");
  await expect(getLowestNoteInput(page, "Cellos")).toHaveValue("C1");
});

test("keeps the limits where the selected tracks differ, unless they are written", async ({
  page,
}) => {
  await getLowestNoteInput(page, "Violins").fill("G2");
  await getLowestNoteInput(page, "Violins").press("Enter");
  for (const trackName of ["Violins", "Cellos"]) {
    await page.getByRole("checkbox", { name: `Select ${trackName}` }).check();
  }

  await page.getByRole("button", { name: "Notes…" }).click();
  const lowestOfSelection = getLowestNoteInput(page, "the selected tracks");
  await expect(lowestOfSelection).toHaveValue("");
  await expect(lowestOfSelection).toHaveAttribute("placeholder", "Mixed");
  await getHighestNoteInput(page, "the selected tracks").fill("C3");
  await page.getByRole("button", { name: "Apply" }).click();

  await expect(getHighestNoteInput(page, "Violins")).toHaveValue("C3");
  await expect(getHighestNoteInput(page, "Cellos")).toHaveValue("C3");
  await expect(getLowestNoteInput(page, "Violins")).toHaveValue("G2");
  await expect(getLowestNoteInput(page, "Cellos")).toHaveValue("C1");
});

test("gives the selected tracks a range using only the keyboard", async ({ page }) => {
  const notesButton = page.getByRole("button", { name: "Notes…" });
  const lowestOfSelection = getLowestNoteInput(page, "the selected tracks");
  for (const trackName of ["Violins", "Cellos"]) {
    await page.getByRole("checkbox", { name: `Select ${trackName}` }).focus();
    await page.keyboard.press("Enter");
  }
  await notesButton.focus();
  await page.keyboard.press("Enter");
  await expect(lowestOfSelection).toBeFocused();

  // Enter only confirms the note: the window stays open, and the tracks don't change yet.
  await page.keyboard.type("c1");
  await page.keyboard.press("Enter");
  await expect(lowestOfSelection).toHaveValue("C1");
  await expect(getLowestNoteInput(page, "Violins")).toHaveValue("C0");

  await page.keyboard.press("Tab");
  await expect(getHighestNoteInput(page, "the selected tracks")).toBeFocused();
  await page.keyboard.type("c3");
  await page.keyboard.press("Tab");
  await expect(page.getByRole("button", { name: "Show all notes", exact: true })).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("button", { name: "Apply" })).toBeFocused();
  await page.keyboard.press("Enter");

  await expect(lowestOfSelection).toBeHidden();
  await expect(notesButton).toBeFocused();
  for (const trackName of ["Violins", "Cellos"]) {
    await expect(getLowestNoteInput(page, trackName)).toHaveValue("C1");
    await expect(getHighestNoteInput(page, trackName)).toHaveValue("C3");
    await expect(page.getByRole("checkbox", { name: `Select ${trackName}` })).toBeChecked();
  }
  await expect(page.getByText("2 notes left out")).toBeVisible();
  await expect(page.getByText("0 notes left out")).toBeVisible();
});

test("forgets the written range when a click on another control closes its window", async ({
  page,
}) => {
  const undoButton = page.getByRole("button", { name: "Undo" });
  await page.getByRole("checkbox", { name: "Select Violins" }).check();
  await page.getByRole("button", { name: "Notes…" }).click();
  await expect(getLowestNoteInput(page, "the selected tracks")).toBeFocused();
  await page.keyboard.type("c2");

  await page.getByRole("button", { name: "Hide Piccolo" }).click();

  await expect(getLowestNoteInput(page, "the selected tracks")).toBeHidden();
  await expect(page.getByRole("button", { name: "Show Piccolo" })).toBeVisible();
  await expect(getLowestNoteInput(page, "Violins")).toHaveValue("C0");
  await undoButton.click();
  await expect(page.getByRole("button", { name: "Hide Piccolo" })).toBeVisible();
  await expect(undoButton).toBeDisabled();
});

test("doesn't undo the project while the window of the notes is open", async ({ page }) => {
  const lowestOfSelection = getLowestNoteInput(page, "the selected tracks");
  const applyButton = page.getByRole("button", { name: "Apply" });
  await getLowestNoteInput(page, "Violins").fill("G2");
  await getLowestNoteInput(page, "Violins").press("Enter");
  await page.getByRole("checkbox", { name: "Select Violins" }).check();
  await page.getByRole("button", { name: "Notes…" }).click();
  await expect(lowestOfSelection).toBeFocused();

  // Enter takes the focus out of the field, so these keys no longer undo its text.
  await page.keyboard.type("c2");
  await page.keyboard.press("Enter");
  await page.keyboard.press("Control+z");
  await applyButton.focus();
  await page.keyboard.press("Control+z");

  await expect(lowestOfSelection).toHaveValue("C2");
  await expect(getLowestNoteInput(page, "Violins")).toHaveValue("G2");

  // Once it closes, the shortcut works again.
  await applyButton.press("Enter");
  await expect(getLowestNoteInput(page, "Violins")).toHaveValue("C2");
  await page.keyboard.press("Control+z");
  await expect(getLowestNoteInput(page, "Violins")).toHaveValue("G2");
});

test("keeps the selection bar on one line with 100 tracks, and its window on the screen", async ({
  page,
}) => {
  await page.setViewportSize({ width: 900, height: 600 });
  const tracks = Array.from({ length: 100 }, (_, index) =>
    createHeldNotes(`Track ${index + 1}`, [60]),
  );
  await page.getByLabel("MIDI file").setInputFiles({
    name: "orchestra.mid",
    mimeType: "audio/midi",
    buffer: Buffer.from(createMidiFileBytes(tracks)),
  });
  await page.getByRole("checkbox", { name: "Select all" }).check();

  const notesButton = page.getByRole("button", { name: "Notes…" });
  const centers: number[] = [];
  for (const part of [
    page.getByText("100 selected"),
    page.getByRole("button", { name: "Move to…" }),
    notesButton,
    page.getByRole("button", { name: "Clear" }),
  ]) {
    await expect(part).toBeVisible();
    const box = await part.boundingBox();
    // A text in two lines would be taller.
    expect(box?.height).toBeLessThan(30);
    centers.push((box?.y ?? 0) + (box?.height ?? 0) / 2);
  }
  expect(Math.max(...centers) - Math.min(...centers)).toBeLessThan(2);

  await notesButton.click();
  await expect(page.getByRole("dialog", { name: "Notes of the selected tracks" })).toBeInViewport({
    ratio: 1,
  });
});
