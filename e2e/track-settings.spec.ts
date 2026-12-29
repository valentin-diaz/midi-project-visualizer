import { expect, type Page, test } from "@playwright/test";
import {
  createMidiFileBytes,
  createNoteOff,
  createNoteOn,
  createTrackName,
} from "../test-support/midi-file-builder";
import { BACKGROUND_COLOR, expectNoteColorInPreview } from "../test-support/note-colors";

const VIOLIN_PITCH = 72;
const CELLO_PITCH = 48;

const DUET_BYTES = createMidiFileBytes([
  [createTrackName("Violins"), createNoteOn(0, VIOLIN_PITCH), createNoteOff(9600, VIOLIN_PITCH)],
  [createTrackName("Cellos"), createNoteOn(0, CELLO_PITCH), createNoteOff(9600, CELLO_PITCH)],
]);

async function importDuet(page: Page, fileName: string) {
  await page.getByLabel("MIDI file").setInputFiles({
    name: fileName,
    mimeType: "audio/midi",
    buffer: Buffer.from(DUET_BYTES),
  });
}

function getNameInput(page: Page, trackName: string) {
  return page.getByRole("textbox", { name: `Name of ${trackName}` });
}

function getOpacitySlider(page: Page, trackName: string) {
  return page.getByRole("slider", { name: `Opacity of ${trackName}` });
}

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await importDuet(page, "duet.mid");
  await expect(page.getByText("duet.mid · 2 tracks · 0:10")).toBeVisible();
});

test("shows a new color and opacity in the preview", async ({ page }) => {
  await page.getByLabel("Color of Violins").fill("#ff0000");
  await expectNoteColorInPreview(page, VIOLIN_PITCH, [255, 0, 0]);

  const opacitySlider = getOpacitySlider(page, "Violins");
  await opacitySlider.focus();
  for (let pressCount = 0; pressCount < 5; pressCount += 1) {
    await page.keyboard.press("PageDown");
  }

  await expect(opacitySlider).toHaveAttribute("aria-valuenow", "50");
  // Halfway between red and the background.
  await expectNoteColorInPreview(page, VIOLIN_PITCH, [133, 7, 9]);
});

test("uses the arrows for the opacity while its slider has the focus", async ({ page }) => {
  const opacitySlider = getOpacitySlider(page, "Violins");
  await opacitySlider.focus();
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("ArrowRight");

  await expect(opacitySlider).toHaveAttribute("aria-valuenow", "99");
  await expect(page.getByText("0:00 / 0:10")).toBeVisible();

  await page.keyboard.press("Space");
  await expect(page.getByRole("button", { name: "Pause" })).toBeVisible();
});

test("hides a track, shows only one and shows all", async ({ page }) => {
  const showAllButton = page.getByRole("button", { name: "Show all" });
  await expect(showAllButton).toBeDisabled();

  await page.getByRole("button", { name: "Hide Violins" }).click();
  await expectNoteColorInPreview(page, VIOLIN_PITCH, BACKGROUND_COLOR);

  await page.getByRole("button", { name: "Show only Violins" }).click();
  await expectNoteColorInPreview(page, CELLO_PITCH, BACKGROUND_COLOR);
  await expect(page.getByRole("button", { name: "Hide Violins" })).toBeVisible();

  await showAllButton.click();
  await expect(page.getByRole("button", { name: "Hide Cellos" })).toBeVisible();
  await expect(showAllButton).toBeDisabled();
});

test("renames a track and keeps its original name", async ({ page }) => {
  await getNameInput(page, "Violins").click();
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.type("First violins");
  await page.keyboard.press("Enter");

  await expect(getNameInput(page, "First violins")).toHaveValue("First violins");
  await expect(page.getByText("Originally Violins")).toBeVisible();
  // The space was written, not used to play the work.
  await expect(page.getByRole("button", { name: "Play" })).toBeVisible();

  await getNameInput(page, "First violins").fill("Discarded");
  await page.keyboard.press("Escape");
  await expect(getNameInput(page, "First violins")).toHaveValue("First violins");

  await getNameInput(page, "First violins").fill("");
  await page.keyboard.press("Enter");
  await expect(getNameInput(page, "Violins")).toHaveValue("Violins");
  await expect(page.getByText("Originally Violins")).toBeHidden();
});

test("responds to a click that also confirms a name", async ({ page }) => {
  // Confirming adds a line to the first row, which moves the second one.
  await getNameInput(page, "Violins").fill("First violins");
  await page.getByRole("button", { name: "Hide Cellos" }).click();
  await expect(page.getByText("Originally Violins")).toBeVisible();
  await expect(page.getByRole("button", { name: "Show Cellos" })).toBeVisible();

  // Confirming takes the row out of the search.
  const searchInput = page.getByRole("searchbox", { name: "Search tracks" });
  await searchInput.fill("first");
  await getNameInput(page, "First violins").fill("Solo");
  await page.getByRole("button", { name: "Hide First violins" }).click();
  await expect(page.getByText("No tracks match.")).toBeVisible();
  await searchInput.fill("");
  await expect(page.getByRole("button", { name: "Show Solo" })).toBeVisible();
});

test("finds tracks by name, and starts over with another work", async ({ page }) => {
  const searchInput = page.getByRole("searchbox", { name: "Search tracks" });

  await searchInput.fill("cell");
  await expect(getNameInput(page, "Cellos")).toBeVisible();
  await expect(getNameInput(page, "Violins")).toBeHidden();

  await searchInput.fill("timpani");
  await expect(page.getByText("No tracks match.")).toBeVisible();

  await importDuet(page, "other.mid");
  await expect(searchInput).toHaveValue("");
  await expect(getNameInput(page, "Violins")).toBeVisible();
});

test("undoes a whole drag in one step", async ({ page }) => {
  const undoButton = page.getByRole("button", { name: "Undo" });
  const redoButton = page.getByRole("button", { name: "Redo" });
  const opacitySlider = getOpacitySlider(page, "Violins");
  await expect(undoButton).toBeDisabled();
  await expect(redoButton).toBeDisabled();

  const thumbBox = await opacitySlider.boundingBox();
  if (!thumbBox) {
    throw new Error("The opacity slider is not visible.");
  }
  const startX = thumbBox.x + thumbBox.width / 2;
  const startY = thumbBox.y + thumbBox.height / 2;
  await page.mouse.move(startX, startY);
  await page.mouse.down();
  await page.mouse.move(startX - 100, startY, { steps: 10 });
  await page.mouse.up();
  const draggedOpacity = await opacitySlider.getAttribute("aria-valuenow");
  expect(Number(draggedOpacity)).toBeLessThan(80);

  await undoButton.click();
  await expect(opacitySlider).toHaveAttribute("aria-valuenow", "100");
  await expect(undoButton).toBeDisabled();

  await redoButton.click();
  await expect(opacitySlider).toHaveAttribute("aria-valuenow", String(draggedOpacity));
  await expect(redoButton).toBeDisabled();
});

test("undoes a drag in one step, even after playing the work in the middle", async ({ page }) => {
  const opacitySlider = getOpacitySlider(page, "Violins");
  const thumbBox = await opacitySlider.boundingBox();
  if (!thumbBox) {
    throw new Error("The opacity slider is not visible.");
  }
  const startX = thumbBox.x + thumbBox.width / 2;
  const startY = thumbBox.y + thumbBox.height / 2;
  await page.mouse.move(startX, startY);
  await page.mouse.down();
  await page.mouse.move(startX - 50, startY, { steps: 5 });
  await page.keyboard.press("Space");
  await expect(page.getByRole("button", { name: "Pause" })).toBeVisible();
  await page.mouse.move(startX - 100, startY, { steps: 5 });
  await page.mouse.up();
  await expect(opacitySlider).not.toHaveAttribute("aria-valuenow", "100");

  await page.getByRole("button", { name: "Undo" }).click();

  await expect(opacitySlider).toHaveAttribute("aria-valuenow", "100");
  await expect(page.getByRole("button", { name: "Undo" })).toBeDisabled();
});

test("undoes and redoes every kind of change with the keyboard", async ({ page }) => {
  await page.getByLabel("Color of Violins").fill("#ff0000");
  await getNameInput(page, "Violins").fill("Solo");
  await page.keyboard.press("Enter");
  await page.getByRole("button", { name: "Show only Cellos" }).click();
  await expectNoteColorInPreview(page, VIOLIN_PITCH, BACKGROUND_COLOR);

  await page.keyboard.press("ControlOrMeta+z");
  await expectNoteColorInPreview(page, VIOLIN_PITCH, [255, 0, 0]);
  await page.keyboard.press("ControlOrMeta+z");
  await expect(getNameInput(page, "Violins")).toHaveValue("Violins");
  await page.keyboard.press("ControlOrMeta+z");
  await expect(page.getByLabel("Color of Violins")).not.toHaveValue("#ff0000");
  await expect(page.getByRole("button", { name: "Undo" })).toBeDisabled();

  await page.keyboard.press("ControlOrMeta+Shift+z");
  await expect(page.getByLabel("Color of Violins")).toHaveValue("#ff0000");
  await page.keyboard.press("ControlOrMeta+y");
  await expect(getNameInput(page, "Solo")).toHaveValue("Solo");
});

test("undoes the text, not the settings, while writing a name", async ({ page }) => {
  await page.getByRole("button", { name: "Hide Cellos" }).click();
  await getNameInput(page, "Violins").click();
  await page.keyboard.type("x");

  await page.keyboard.press("ControlOrMeta+z");

  await expect(getNameInput(page, "Violins")).toHaveValue("Violins");
  await expect(page.getByRole("button", { name: "Show Cellos" })).toBeVisible();
});

test("asks before replacing a work with changes", async ({ page }) => {
  const dialog = page.getByRole("alertdialog", { name: "Replace the current work?" });
  await page.getByRole("button", { name: "Hide Violins" }).click();

  await importDuet(page, "other.mid");
  await expect(dialog).toBeVisible();
  await page.keyboard.press("ControlOrMeta+z");
  await dialog.getByRole("button", { name: "Cancel" }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByText("duet.mid · 2 tracks · 0:10")).toBeVisible();
  await expect(page.getByRole("button", { name: "Show Violins" })).toBeVisible();

  await importDuet(page, "other.mid");
  await dialog.getByRole("button", { name: "Replace" }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByText("other.mid · 2 tracks · 0:10")).toBeVisible();
  await expect(page.getByRole("button", { name: "Hide Violins" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Undo" })).toBeDisabled();

  // Nothing has changed in the new work, so there is nothing to lose.
  await importDuet(page, "third.mid");
  await expect(page.getByText("third.mid · 2 tracks · 0:10")).toBeVisible();
  await expect(dialog).toBeHidden();
});
