/** Browser journeys for grouping tracks and giving each group a common look. */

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
const FLUTE_PITCH = 60;

const TRIO_BYTES = createMidiFileBytes(
  [
    { name: "Violins", pitch: VIOLIN_PITCH },
    { name: "Cellos", pitch: CELLO_PITCH },
    { name: "Flute", pitch: FLUTE_PITCH },
  ].map(({ name, pitch }) => [
    createTrackName(name),
    createNoteOn(0, pitch),
    createNoteOff(9600, pitch),
  ]),
);

function getGroupNameInput(page: Page, groupName: string) {
  return page.getByRole("textbox", { name: `Name of group ${groupName}` });
}

/** Selects the tracks and chooses an option of the "Move to…" menu. */
async function moveTracks(page: Page, trackNames: string[], destination: string) {
  for (const trackName of trackNames) {
    await page.getByRole("checkbox", { name: `Select ${trackName}` }).check();
  }
  await page.getByRole("button", { name: "Move to…" }).click();
  await page.getByRole("menuitem", { name: destination }).click();
}

/** Puts violins and cellos in a red group called Strings. */
async function createRedStrings(page: Page) {
  await page.getByLabel("Color of Violins").fill("#ff0000");
  await moveTracks(page, ["Cellos", "Violins"], "New group");
  await expect(getGroupNameInput(page, "Group 1")).toBeFocused();
  await page.keyboard.type("Strings");
  await page.keyboard.press("Enter");
  await expect(getGroupNameInput(page, "Strings")).toBeVisible();
}

async function createEmptyGroup(page: Page, groupName: string) {
  await page.getByRole("button", { name: "New group" }).click();
  await expect(page.getByRole("textbox", { name: "Name of group" }).last()).toBeFocused();
  await page.keyboard.type(groupName);
  await page.keyboard.press("Enter");
  await expect(getGroupNameInput(page, groupName)).toBeVisible();
}

function getOpacitySlider(page: Page, ownerName: string) {
  return page.getByRole("slider", { name: `Opacity of ${ownerName}` });
}

/** Drags the slider to the left, and returns the opacity where it was released. */
async function dragOpacity(page: Page, ownerName: string): Promise<number> {
  const opacitySlider = getOpacitySlider(page, ownerName);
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
  return Number(await opacitySlider.getAttribute("aria-valuenow"));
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

test("creates, renames and deletes a group, and undoes each change", async ({ page }) => {
  const undoButton = page.getByRole("button", { name: "Undo" });

  await page.getByRole("button", { name: "New group" }).click();
  await expect(getGroupNameInput(page, "Group 1")).toBeFocused();
  // Written over the name, without deleting it first.
  await page.keyboard.type("Strings");
  await page.keyboard.press("Enter");
  await expect(getGroupNameInput(page, "Strings")).toHaveValue("Strings");

  await getGroupNameInput(page, "Strings").fill("");
  await page.keyboard.press("Enter");
  await expect(getGroupNameInput(page, "Strings")).toHaveValue("Strings");

  await page.getByRole("button", { name: "Delete group Strings" }).click();
  await expect(getGroupNameInput(page, "Strings")).toBeHidden();

  await undoButton.click();
  await expect(getGroupNameInput(page, "Strings")).toBeVisible();
  await undoButton.click();
  await expect(getGroupNameInput(page, "Group 1")).toBeVisible();
  await undoButton.click();
  await expect(getGroupNameInput(page, "Group 1")).toBeHidden();
  await expect(undoButton).toBeDisabled();
});

test("finds an empty group by name, and creates another during a search", async ({ page }) => {
  const searchInput = page.getByRole("searchbox", { name: "Search tracks" });
  await page.getByRole("button", { name: "New group" }).click();
  await expect(getGroupNameInput(page, "Group 1")).toBeFocused();
  await page.keyboard.type("Brass");
  await page.keyboard.press("Enter");

  await searchInput.fill("brass");
  await expect(getGroupNameInput(page, "Brass")).toBeVisible();
  await expect(page.getByRole("button", { name: "Hide Flute" })).toBeHidden();

  await page.getByRole("button", { name: "New group" }).click();
  await expect(searchInput).toHaveValue("");
  await expect(getGroupNameInput(page, "Group 2")).toBeFocused();
});

test("groups tracks with the look of the first one, and changes them together", async ({
  page,
}) => {
  await createRedStrings(page);
  await expect(page.getByRole("checkbox", { name: "Select Violins" })).not.toBeChecked();
  await expectNoteColorInPreview(page, CELLO_PITCH, [255, 0, 0]);

  await page.getByLabel("Color of group Strings").fill("#0000ff");
  await expectNoteColorInPreview(page, VIOLIN_PITCH, [0, 0, 255]);
  await expectNoteColorInPreview(page, CELLO_PITCH, [0, 0, 255]);

  await page.getByRole("button", { name: "Hide group Strings" }).click();
  await expectNoteColorInPreview(page, VIOLIN_PITCH, BACKGROUND_COLOR);
  await expectNoteColorInPreview(page, CELLO_PITCH, BACKGROUND_COLOR);

  await page.getByRole("button", { name: "Show only Cellos" }).click();
  await expectNoteColorInPreview(page, CELLO_PITCH, [0, 0, 255]);
  await expectNoteColorInPreview(page, VIOLIN_PITCH, BACKGROUND_COLOR);
});

test("keeps the selection between searches, and selects all that is found", async ({ page }) => {
  const searchInput = page.getByRole("searchbox", { name: "Search tracks" });
  const selectAllCheckbox = page.getByRole("checkbox", { name: "Select all" });

  await searchInput.fill("viol");
  await selectAllCheckbox.check();
  await searchInput.fill("cell");
  await expect(selectAllCheckbox).not.toBeChecked();
  await selectAllCheckbox.check();
  await expect(page.getByText("2 selected")).toBeVisible();

  await searchInput.fill("");
  await expect(page.getByRole("checkbox", { name: "Select Flute" })).not.toBeChecked();
  await expect(selectAllCheckbox).toHaveJSProperty("indeterminate", true);

  await page.getByRole("button", { name: "Clear" }).click();
  await expect(page.getByText("2 selected")).toBeHidden();
  await expect(page.getByRole("button", { name: "Undo" })).toBeDisabled();
});

test("shows what a search finds inside a collapsed group", async ({ page }) => {
  await createRedStrings(page);
  const hideCellosButton = page.getByRole("button", { name: "Hide Cellos" });
  await page.getByRole("button", { name: "Tracks of group Strings" }).click();
  await expect(hideCellosButton).toBeHidden();

  await page.getByRole("searchbox", { name: "Search tracks" }).fill("strings");
  await expect(hideCellosButton).toBeVisible();
  await expect(page.getByRole("button", { name: "Hide Flute" })).toBeHidden();

  await page.getByRole("searchbox", { name: "Search tracks" }).fill("");
  await expect(hideCellosButton).toBeHidden();
});

test("moves tracks out of a group and into another, one step at a time", async ({ page }) => {
  await createRedStrings(page);
  const strings = page.getByRole("list", { name: "Tracks in Strings" });
  const ungrouped = page.getByRole("list", { name: "Ungrouped tracks" });

  await moveTracks(page, ["Violins", "Cellos"], "Ungrouped");
  await expect(strings.getByRole("listitem")).toHaveCount(0);
  await expect(ungrouped.getByRole("listitem")).toHaveCount(3);
  await expectNoteColorInPreview(page, CELLO_PITCH, [255, 0, 0]);

  await page.getByRole("button", { name: "Undo" }).click();
  await expect(strings.getByRole("listitem")).toHaveCount(2);

  await moveTracks(page, ["Flute"], "Strings");
  await expect(strings.getByRole("listitem")).toHaveCount(3);
  await expectNoteColorInPreview(page, FLUTE_PITCH, [255, 0, 0]);

  await page.getByRole("button", { name: "Delete group Strings" }).click();
  await expect(ungrouped.getByRole("listitem")).toHaveCount(3);
  await expectNoteColorInPreview(page, FLUTE_PITCH, [255, 0, 0]);
});

test("groups tracks using only the keyboard", async ({ page }) => {
  await page.getByRole("checkbox", { name: "Select Cellos" }).focus();
  await page.keyboard.press("Enter");
  await page.getByRole("button", { name: "Move to…" }).focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("menuitem", { name: "New group" })).toBeFocused();
  await page.keyboard.press("Enter");

  await expect(getGroupNameInput(page, "Group 1")).toBeFocused();
  await expect(
    page.getByRole("list", { name: "Tracks in Group 1" }).getByRole("listitem"),
  ).toHaveCount(1);
});

test("keeps the own color and opacity of a track until it uses the group's again", async ({
  page,
}) => {
  await createRedStrings(page);
  const opacitySlider = page.getByRole("slider", { name: "Opacity of Cellos" });
  const useGroupColorButton = page.getByRole("button", { name: "Use group color for Cellos" });
  const useGroupOpacityButton = page.getByRole("button", { name: "Use group opacity for Cellos" });
  await expect(useGroupColorButton).toBeHidden();
  await expect(useGroupOpacityButton).toBeHidden();

  await page.getByLabel("Color of Cellos").fill("#00ff00");
  await opacitySlider.focus();
  await page.keyboard.press("PageDown");
  await expect(opacitySlider).toHaveAttribute("aria-valuenow", "90");
  await page.getByLabel("Color of group Strings").fill("#0000ff");
  await expectNoteColorInPreview(page, VIOLIN_PITCH, [0, 0, 255]);
  await expect(page.getByLabel("Color of Cellos")).toHaveValue("#00ff00");

  await useGroupOpacityButton.click();
  await expect(opacitySlider).toHaveAttribute("aria-valuenow", "100");
  await expect(useGroupOpacityButton).toBeHidden();
  await expectNoteColorInPreview(page, CELLO_PITCH, [0, 255, 0]);

  await useGroupColorButton.click();
  await expect(useGroupColorButton).toBeHidden();
  await expectNoteColorInPreview(page, CELLO_PITCH, [0, 0, 255]);

  await page.getByRole("button", { name: "Undo" }).click();
  await expectNoteColorInPreview(page, CELLO_PITCH, [0, 255, 0]);
});

test("deletes only one group with a double click", async ({ page }) => {
  await createEmptyGroup(page, "Brass");
  await createEmptyGroup(page, "Winds");

  await page.getByRole("button", { name: "Delete group Brass" }).dblclick();
  await expect(getGroupNameInput(page, "Brass")).toBeHidden();
  await expect(getGroupNameInput(page, "Winds")).toBeVisible();

  await page.getByRole("button", { name: "Undo" }).click();
  await expect(getGroupNameInput(page, "Brass")).toBeVisible();
  await expect(getGroupNameInput(page, "Winds")).toBeVisible();
});

test("leaves the focus in the search when a new group appears again", async ({ page }) => {
  const searchInput = page.getByRole("searchbox", { name: "Search tracks" });
  await createEmptyGroup(page, "Brass");

  await searchInput.fill("flute");
  await expect(getGroupNameInput(page, "Brass")).toBeHidden();
  await searchInput.fill("");

  await expect(getGroupNameInput(page, "Brass")).toBeVisible();
  await expect(searchInput).toBeFocused();
});

test("undoes a drag of the group opacity in one step, and doesn't undo collapsing", async ({
  page,
}) => {
  await createRedStrings(page);
  const collapseButton = page.getByRole("button", { name: "Tracks of group Strings" });

  const draggedOpacity = await dragOpacity(page, "group Strings");
  expect(draggedOpacity).toBeLessThan(80);
  await expect(getOpacitySlider(page, "Cellos")).toHaveAttribute(
    "aria-valuenow",
    String(draggedOpacity),
  );

  await collapseButton.click();
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(getOpacitySlider(page, "group Strings")).toHaveAttribute("aria-valuenow", "100");
  await expect(collapseButton).toHaveAttribute("aria-expanded", "false");

  await collapseButton.click();
  await expect(getOpacitySlider(page, "Cellos")).toHaveAttribute("aria-valuenow", "100");
});

test("shows only a group in one step, and shows everything after hiding it", async ({ page }) => {
  await createRedStrings(page);
  const showAllButton = page.getByRole("button", { name: "Show all" });

  await page.getByRole("button", { name: "Show only group Strings" }).click();
  await expectNoteColorInPreview(page, VIOLIN_PITCH, [255, 0, 0]);
  await expectNoteColorInPreview(page, CELLO_PITCH, [255, 0, 0]);
  await expectNoteColorInPreview(page, FLUTE_PITCH, BACKGROUND_COLOR);

  await page.getByRole("button", { name: "Undo" }).click();
  await expect(page.getByRole("button", { name: "Hide Flute" })).toBeVisible();
  await expect(showAllButton).toBeDisabled();

  await page.getByRole("button", { name: "Hide group Strings" }).click();
  await expect(showAllButton).toBeEnabled();
  await showAllButton.click();
  await expect(showAllButton).toBeDisabled();
  await expect(page.getByRole("button", { name: "Hide group Strings" })).toBeVisible();
  await expectNoteColorInPreview(page, VIOLIN_PITCH, [255, 0, 0]);
});

test("responds to a click on a track that also confirms the name of its group", async ({
  page,
}) => {
  await createRedStrings(page);
  const searchInput = page.getByRole("searchbox", { name: "Search tracks" });
  await searchInput.fill("strings");

  await getGroupNameInput(page, "Strings").fill("Brass");
  await page.getByRole("button", { name: "Hide Cellos" }).click();
  await expect(page.getByText("No tracks match.")).toBeVisible();

  await searchInput.fill("");
  await expect(getGroupNameInput(page, "Brass")).toBeVisible();
  await expect(page.getByRole("button", { name: "Show Cellos" })).toBeVisible();
});

test("only clears the selection with a double click", async ({ page }) => {
  const violinsCheckbox = page.getByRole("checkbox", { name: "Select Violins" });
  await violinsCheckbox.check();

  await page.getByRole("button", { name: "Clear" }).dblclick();

  await expect(violinsCheckbox).not.toBeChecked();
  await expect(page.getByRole("textbox", { name: "Name of group" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Undo" })).toBeDisabled();
});

test("moves through the menu without moving the playback, and closes it without changes", async ({
  page,
}) => {
  const moveButton = page.getByRole("button", { name: "Move to…" });
  await page.getByRole("checkbox", { name: "Select Violins" }).check();
  await page.keyboard.press("ArrowRight");
  await expect(page.getByText("0:05 / 0:10")).toBeVisible();

  await moveButton.click();
  await expect(page.getByRole("menu")).toBeVisible();
  // In this order: going to the start and then forward would end at the same place.
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Home");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("menu")).toBeHidden();

  await expect(page.getByText("0:05 / 0:10")).toBeVisible();
  await expect(moveButton).toBeFocused();
  await expect(page.getByText("1 selected")).toBeVisible();
  await expect(page.getByRole("button", { name: "Undo" })).toBeDisabled();
});

test("undoes a drag of the own opacity of a track, which takes the group's again", async ({
  page,
}) => {
  await createRedStrings(page);
  const cellosSlider = getOpacitySlider(page, "Cellos");
  const useGroupOpacityButton = page.getByRole("button", { name: "Use group opacity for Cellos" });

  expect(await dragOpacity(page, "Cellos")).toBeLessThan(80);
  await expect(useGroupOpacityButton).toBeVisible();

  await page.getByRole("button", { name: "Undo" }).click();
  await expect(cellosSlider).toHaveAttribute("aria-valuenow", "100");
  await expect(useGroupOpacityButton).toBeHidden();

  await getOpacitySlider(page, "group Strings").focus();
  await page.keyboard.press("PageDown");
  await expect(cellosSlider).toHaveAttribute("aria-valuenow", "90");
});

test("returns only the color with a double click", async ({ page }) => {
  await createRedStrings(page);
  const cellosSlider = getOpacitySlider(page, "Cellos");
  await page.getByLabel("Color of Cellos").fill("#00ff00");
  await cellosSlider.focus();
  await page.keyboard.press("PageDown");
  await expect(cellosSlider).toHaveAttribute("aria-valuenow", "90");

  await page.getByRole("button", { name: "Use group color for Cellos" }).dblclick();

  await expect(page.getByLabel("Color of Cellos")).toHaveValue("#ff0000");
  await expect(cellosSlider).toHaveAttribute("aria-valuenow", "90");
  await expect(page.getByRole("button", { name: "Use group opacity for Cellos" })).toBeVisible();
});

test("only moves the tracks with a double click in the menu", async ({ page }) => {
  await createRedStrings(page);
  await createEmptyGroup(page, "Brass");
  await page.getByRole("checkbox", { name: "Select Flute" }).check();
  await page.getByRole("button", { name: "Move to…" }).click();

  // The opacity of the group is under this option.
  await page.getByRole("menuitem", { name: "Strings" }).dblclick();

  const strings = page.getByRole("list", { name: "Tracks in Strings" });
  await expect(strings.getByRole("listitem")).toHaveCount(3);
  await expect(getOpacitySlider(page, "group Strings")).toHaveAttribute("aria-valuenow", "100");
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(strings.getByRole("listitem")).toHaveCount(2);
});

test("leaves the name of a new group ready after a double click in the menu", async ({ page }) => {
  await page.getByRole("checkbox", { name: "Select Violins" }).check();
  await page.getByRole("button", { name: "Move to…" }).click();
  await page.getByRole("menuitem", { name: "New group" }).dblclick();

  await expect(getGroupNameInput(page, "Group 1")).toBeFocused();
  await page.keyboard.type("Strings");
  await page.keyboard.press("Enter");
  await expect(getGroupNameInput(page, "Strings")).toBeVisible();
});

test("keeps the focus in the panel after moving tracks with the keyboard", async ({ page }) => {
  await createRedStrings(page);
  await page.getByRole("checkbox", { name: "Select Flute" }).focus();
  await page.keyboard.press("Enter");
  await page.getByRole("button", { name: "Move to…" }).focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("menuitem", { name: "New group" })).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await expect(page.getByRole("menuitem", { name: "Strings" })).toBeFocused();
  await page.keyboard.press("Enter");

  await expect(
    page.getByRole("list", { name: "Tracks in Strings" }).getByRole("listitem"),
  ).toHaveCount(3);
  const selectAllCheckbox = page.getByRole("checkbox", { name: "Select all" });
  await expect(selectAllCheckbox).toBeFocused();
  await expect(selectAllCheckbox).not.toBeChecked();
});
