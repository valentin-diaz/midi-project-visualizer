/** Browser journeys for grouping tracks and giving each group a common look. */

import { expect, type Page, test } from "@playwright/test";
import {
  createMidiFileBytes,
  createNoteOff,
  createNoteOn,
  createTrackName,
} from "../test-support/midi-file-builder";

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

async function createEmptyGroup(page: Page, groupName: string) {
  await page.getByRole("button", { name: "New group" }).click();
  await expect(page.getByRole("textbox", { name: "Name of group" }).last()).toBeFocused();
  await page.keyboard.type(groupName);
  await page.keyboard.press("Enter");
  await expect(getGroupNameInput(page, groupName)).toBeVisible();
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
