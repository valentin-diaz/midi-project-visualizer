/** Browser journeys for the projects that the app saves on its own, and for their list. */

import { expect, type Page, test } from "@playwright/test";
import {
  createMidiFileBytes,
  createNoteOff,
  createNoteOn,
  createTrackName,
} from "../test-support/midi-file-builder";
import { expectNoteColorInPreview } from "../test-support/note-colors";

const EMPTY_LIST_TEXT = "Import a MIDI file, or drop it here.";

const DUET_BYTES = createMidiFileBytes([
  [createTrackName("Violins"), createNoteOn(0, 72), createNoteOff(9600, 72)],
  [createTrackName("Cellos"), createNoteOn(0, 48), createNoteOff(9600, 48)],
]);

async function importDuet(page: Page, projectName: string) {
  await page.getByLabel("MIDI file").setInputFiles({
    name: `${projectName}.mid`,
    mimeType: "audio/midi",
    buffer: Buffer.from(DUET_BYTES),
  });
  await expect(page.getByText(`${projectName} · 2 tracks · 0:10`)).toBeVisible();
}

async function goToProjectList(page: Page) {
  await page.getByRole("button", { name: "Projects" }).click();
  await expect(page.getByRole("heading", { name: "Projects" })).toBeVisible();
}

async function openProject(page: Page, projectName: string) {
  await page.getByRole("button", { name: `Open ${projectName}` }).click();
  await expect(page.getByText(`${projectName} · 2 tracks · 0:10`)).toBeVisible();
}

async function expectProjectNames(page: Page, projectNames: string[]) {
  const nameInputs = page.getByRole("textbox", { name: /^Name of / });
  await expect(nameInputs).toHaveCount(projectNames.length);
  for (const [index, projectName] of projectNames.entries()) {
    await expect(nameInputs.nth(index)).toHaveValue(projectName);
  }
}

/** Removes the MIDI file of a project, as if the browser had lost it. */
async function loseMidiFile(page: Page, projectName: string) {
  await page.evaluate(async (nameToFind) => {
    function waitFor<Result>(request: IDBRequest<Result>): Promise<Result> {
      return new Promise((resolve, reject) => {
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      });
    }
    const database = await waitFor(indexedDB.open("midi-project-visualizer"));
    const transaction = database.transaction(["projects", "projectFiles"], "readwrite");
    const projects = await waitFor(transaction.objectStore("projects").getAll());
    const project = projects.find(({ name }) => name === nameToFind);
    await waitFor(transaction.objectStore("projectFiles").delete([project.id, "midi"]));
    database.close();
  }, projectName);
}

/** Leaves the first track of a project as an older version, with fewer settings, would save it. */
async function forgetNewerSettings(page: Page, projectName: string) {
  await page.evaluate(async (nameToFind) => {
    function waitFor<Result>(request: IDBRequest<Result>): Promise<Result> {
      return new Promise((resolve, reject) => {
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      });
    }
    const database = await waitFor(indexedDB.open("midi-project-visualizer"));
    const store = database.transaction("projects", "readwrite").objectStore("projects");
    const projects = await waitFor(store.getAll());
    const project = projects.find(({ name }) => name === nameToFind);
    delete project.settings.tracks[0].opacityPercentage;
    delete project.settings.tracks[0].isHidden;
    await waitFor(store.put(project));
    database.close();
  }, projectName);
}

async function dropDuet(page: Page, fileName: string) {
  const dataTransfer = await page.evaluateHandle(
    ({ bytes, name }) => {
      const transfer = new DataTransfer();
      transfer.items.add(new File([new Uint8Array(bytes)], name));
      return transfer;
    },
    { bytes: Array.from(DUET_BYTES), name: fileName },
  );
  await page.dispatchEvent("main", "drop", { dataTransfer });
}

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await expect(page.getByText(EMPTY_LIST_TEXT)).toBeVisible();
});

test("keeps a project as it was after reloading", async ({ page }) => {
  await importDuet(page, "duet");
  await page.getByLabel("Color of Violins").fill("#ff0000");
  await page.getByRole("textbox", { name: "Name of Violins" }).fill("Solo");
  await page.keyboard.press("Enter");
  await page.getByRole("button", { name: "Hide Cellos" }).click();
  await page.getByRole("slider", { name: "Opacity of Solo" }).focus();
  await page.keyboard.press("PageDown");
  await page.keyboard.press("Home");
  // Longer than the delay of the automatic saving.
  await page.waitForTimeout(1000);

  await page.reload();
  await openProject(page, "duet");

  await expect(page.getByLabel("Color of Solo")).toHaveValue("#ff0000");
  await expect(page.getByText("Originally Violins")).toBeVisible();
  await expect(page.getByRole("button", { name: "Show Cellos" })).toBeVisible();
  await expect(page.getByRole("slider", { name: "Opacity of Solo" })).toHaveAttribute(
    "aria-valuenow",
    "0",
  );
  await expect(page.getByText("0:00 / 0:10")).toBeVisible();
  await expect(page.getByRole("button", { name: "Undo" })).toBeDisabled();
});

test("saves at once when going back to the list, and puts the last changed first", async ({
  page,
}) => {
  await importDuet(page, "first");
  await importDuet(page, "second");
  await goToProjectList(page);
  await expectProjectNames(page, ["second", "first"]);

  // Opening changes nothing, so the order stays.
  await openProject(page, "first");
  await goToProjectList(page);
  await expectProjectNames(page, ["second", "first"]);

  await openProject(page, "first");
  await page.getByRole("button", { name: "Hide Cellos" }).click();
  await goToProjectList(page);
  await expectProjectNames(page, ["first", "second"]);

  await openProject(page, "first");
  await expect(page.getByRole("button", { name: "Show Cellos" })).toBeVisible();
});

test("renames a project from the list", async ({ page }) => {
  await importDuet(page, "duet");
  await goToProjectList(page);

  await page.getByRole("textbox", { name: "Name of duet" }).fill("Discarded");
  await page.keyboard.press("Escape");
  await expectProjectNames(page, ["duet"]);
  await page.getByRole("textbox", { name: "Name of duet" }).fill(" ");
  await page.keyboard.press("Enter");
  await expectProjectNames(page, ["duet"]);

  // The same click confirms the name and opens the project.
  await page.getByRole("textbox", { name: "Name of duet" }).fill("Sonata");
  await page.getByRole("button", { name: "Open duet" }).click();
  await expect(page.getByText("Sonata · 2 tracks · 0:10")).toBeVisible();

  await page.getByRole("button", { name: "Hide Cellos" }).click();
  await goToProjectList(page);
  await page.reload();
  await expectProjectNames(page, ["Sonata"]);
});

test("asks before deleting a project", async ({ page }) => {
  const dialog = page.getByRole("alertdialog", { name: "Delete this project?" });
  await importDuet(page, "duet");
  await goToProjectList(page);

  await page.getByRole("button", { name: "Delete duet" }).click();
  await dialog.getByRole("button", { name: "Cancel" }).click();
  await expect(dialog).toBeHidden();
  await expectProjectNames(page, ["duet"]);

  await page.getByRole("button", { name: "Delete duet" }).click();
  await dialog.getByRole("button", { name: "Delete" }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByText(EMPTY_LIST_TEXT)).toBeVisible();
  await page.reload();
  await expect(page.getByText(EMPTY_LIST_TEXT)).toBeVisible();
});

test("lets only one tab work with a project", async ({ page, context }) => {
  const otherPage = await context.newPage();
  await otherPage.goto("/");
  await importDuet(page, "duet");
  // The list of the other tab learns about it without reloading.
  await expectProjectNames(otherPage, ["duet"]);
  const alert = otherPage.getByRole("alert");

  await otherPage.getByRole("button", { name: "Open duet" }).click();
  await expect(alert).toHaveText("This project is open in another tab.");

  await otherPage.getByRole("textbox", { name: "Name of duet" }).fill("Stolen");
  await otherPage.keyboard.press("Enter");
  await expect(alert).toHaveText("duet could not be renamed. It is open in another tab.");
  await expectProjectNames(otherPage, ["duet"]);

  await otherPage.getByRole("button", { name: "Delete duet" }).click();
  await otherPage.getByRole("alertdialog").getByRole("button", { name: "Delete" }).click();
  await expect(alert).toHaveText("duet could not be deleted. It is open in another tab.");
  await expectProjectNames(otherPage, ["duet"]);

  await goToProjectList(page);
  await openProject(otherPage, "duet");
  await expect(alert).toBeHidden();
});

test("explains that a project can't be opened, and opens the others", async ({ page }) => {
  await importDuet(page, "broken");
  await importDuet(page, "healthy");
  await goToProjectList(page);
  await loseMidiFile(page, "broken");

  await page.getByRole("button", { name: "Open broken" }).click();
  await expect(page.getByRole("alert")).toHaveText(
    "This project can't be opened. It was not deleted, and your other projects are not affected.",
  );
  await expectProjectNames(page, ["healthy", "broken"]);

  await openProject(page, "healthy");
  await expect(page.getByRole("alert")).toBeHidden();
});

test("completes the settings of a project saved by an older version", async ({ page }) => {
  await importDuet(page, "duet");
  await page.getByLabel("Color of Violins").fill("#ff0000");
  await goToProjectList(page);
  await forgetNewerSettings(page, "duet");

  await openProject(page, "duet");

  const opacitySlider = page.getByRole("slider", { name: "Opacity of Violins" });
  await expect(page.getByLabel("Color of Violins")).toHaveValue("#ff0000");
  await expect(opacitySlider).toHaveAttribute("aria-valuenow", "100");
  await expect(page.getByRole("button", { name: "Hide Violins" })).toBeVisible();
  await expectNoteColorInPreview(page, 72, [255, 0, 0]);

  await opacitySlider.focus();
  await page.keyboard.press("PageDown");
  await expect(opacitySlider).toHaveAttribute("aria-valuenow", "90");
});

test("creates a separate project each time the same file is dropped", async ({ page }) => {
  await dropDuet(page, "duet.mid");
  await page.getByRole("button", { name: "Hide Cellos" }).click();
  await expect(page.getByRole("button", { name: "Show Cellos" })).toBeVisible();
  await dropDuet(page, "duet.mid");
  await expect(page.getByRole("button", { name: "Hide Cellos" })).toBeVisible();

  await goToProjectList(page);
  await expectProjectNames(page, ["duet", "duet"]);
  await page.getByRole("button", { name: "Delete duet" }).first().click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Delete" }).click();
  await expectProjectNames(page, ["duet"]);

  await openProject(page, "duet");
  await expect(page.getByRole("button", { name: "Show Cellos" })).toBeVisible();
});

test("warns again about an incomplete file when its project is opened", async ({ page }) => {
  const warning = page.getByText("This MIDI file is incomplete. Some notes may be missing.");
  await page.getByLabel("MIDI file").setInputFiles({
    name: "cut.mid",
    mimeType: "audio/midi",
    buffer: Buffer.from(DUET_BYTES.slice(0, 45)),
  });
  await expect(page.getByText("cut · 1 track · 0:10")).toBeVisible();

  await goToProjectList(page);
  await expectProjectNames(page, ["cut"]);
  await expect(warning).toBeHidden();

  await page.getByRole("button", { name: "Open cut" }).click();
  await expect(page.getByText("cut · 1 track · 0:10")).toBeVisible();
  await expect(warning).toBeVisible();
});

test("draws a project again each time it is opened, from the start", async ({ page }) => {
  const pageErrors: Error[] = [];
  page.on("pageerror", (error) => pageErrors.push(error));
  await importDuet(page, "duet");
  await page.getByLabel("Color of Violins").fill("#ff0000");
  await page.getByRole("button", { name: "Play", exact: true }).click();
  await expect(page.getByText(/^0:0[1-9] \/ 0:10$/)).toBeVisible();

  for (let openCount = 0; openCount < 2; openCount += 1) {
    await goToProjectList(page);
    await openProject(page, "duet");
    await expect(page.getByText("0:00 / 0:10")).toBeVisible();
    await expect(page.getByRole("button", { name: "Play", exact: true })).toBeVisible();
    await expectNoteColorInPreview(page, 72, [255, 0, 0]);
  }
  expect(pageErrors).toEqual([]);
});

test("opens a project once when it is clicked twice", async ({ page }) => {
  await importDuet(page, "duet");
  await goToProjectList(page);
  await expectProjectNames(page, ["duet"]);

  await page.evaluate(() => {
    const openButton = document.querySelector<HTMLButtonElement>('[aria-label="Open duet"]');
    openButton?.click();
    openButton?.click();
  });
  // Longer than the wait for a project that another tab has open.
  await page.waitForTimeout(1000);
  await expect(page.getByText("duet · 2 tracks · 0:10")).toBeVisible();
  await expect(page.getByRole("alert")).toBeHidden();

  await goToProjectList(page);
  await openProject(page, "duet");
});

test("names the project that could not be renamed, even with another one open", async ({
  page,
  context,
}) => {
  await importDuet(page, "free");
  await importDuet(page, "busy");
  const otherPage = await context.newPage();
  await otherPage.goto("/");

  // The same click tries to rename one project and opens the other.
  await otherPage.getByRole("textbox", { name: "Name of busy" }).fill("Stolen");
  await otherPage.getByRole("button", { name: "Open free" }).click();

  await expect(otherPage.getByRole("alert")).toHaveText(
    "busy could not be renamed. It is open in another tab.",
  );
  await expect(otherPage.getByText("free · 2 tracks · 0:10")).toBeVisible();
  await goToProjectList(otherPage);
  await expectProjectNames(otherPage, ["busy", "free"]);
});

test("deletes a project that could not be opened", async ({ page }) => {
  await importDuet(page, "broken");
  await goToProjectList(page);
  await loseMidiFile(page, "broken");
  await page.getByRole("button", { name: "Open broken" }).click();
  await expect(page.getByRole("alert")).toContainText("This project can't be opened.");

  await page.getByRole("button", { name: "Delete broken" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Delete" }).click();

  await expect(page.getByText(EMPTY_LIST_TEXT)).toBeVisible();
  await expect(page.getByRole("alert")).toBeHidden();
});
