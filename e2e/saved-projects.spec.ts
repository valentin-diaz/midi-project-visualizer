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

/** What `holdProjectReading` and `watchForProjectList` add to the page. */
interface PageWithTools {
  isReading?: boolean;
  finishReading: () => void;
  wasListShown?: boolean;
}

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

async function importAndSaveDuet(page: Page, projectName: string) {
  await importDuet(page, projectName);
  await expect(page.getByText("Saved", { exact: true })).toBeVisible();
}

async function expectProjectShown(page: Page, projectName: string) {
  await expect(page.getByText(`${projectName} · 2 tracks · 0:10`)).toBeVisible();
  await expect(page.getByRole("alert")).toBeHidden();
}

async function expectListShown(page: Page, projectNames: string[]) {
  await expect(page.getByRole("heading", { name: "Projects", level: 2 })).toBeVisible();
  await expectProjectNames(page, projectNames);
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
    delete project.settings.tracks[0].groupId;
    delete project.settings.tracks[0].validRange;
    delete project.settings.groups;
    delete project.settings.keyboardRange;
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

/** Makes every save fail as if the disk were full, or work again. */
async function setStorageFull(page: Page, isStorageFull: boolean) {
  await page.evaluate((isFull) => {
    const storePrototype = IDBObjectStore.prototype as IDBObjectStore & {
      originalPut?: IDBObjectStore["put"];
    };
    storePrototype.originalPut ??= storePrototype.put;
    storePrototype.put = isFull
      ? () => {
          throw new DOMException("No space left.", "QuotaExceededError");
        }
      : storePrototype.originalPut;
  }, isStorageFull);
}

/** Makes only some saves fail as if there were no space. `setStorageFull` ends it. */
async function failSomeSaves(page: Page, tableName: string, projectName?: string) {
  await page.evaluate(
    ({ failingTable, failingProject }) => {
      const storePrototype = IDBObjectStore.prototype as IDBObjectStore & {
        originalPut?: IDBObjectStore["put"];
      };
      storePrototype.originalPut ??= storePrototype.put;
      const originalPut = storePrototype.originalPut;
      storePrototype.put = function (...putArguments) {
        const isFailingProject = !failingProject || putArguments[0].name === failingProject;
        if (this.name === failingTable && isFailingProject) {
          throw new DOMException("No space left.", "QuotaExceededError");
        }
        return originalPut.apply(this, putArguments);
      };
    },
    { failingTable: tableName, failingProject: projectName },
  );
}

/**
 * From the next load on, every file the app reads waits for `finishReading`, so that opening
 * a project lasts as long as the test needs.
 */
async function holdProjectReading(page: Page) {
  await page.addInitScript(() => {
    const pageWithTools = window as unknown as PageWithTools;
    const readBytes = Blob.prototype.arrayBuffer;
    const readingAllowed = new Promise<void>((resolve) => {
      pageWithTools.finishReading = resolve;
    });
    Blob.prototype.arrayBuffer = async function () {
      pageWithTools.isReading = true;
      await readingAllowed;
      return readBytes.call(this);
    };
  });
}

async function expectProjectBeingRead(page: Page) {
  await expect
    .poll(() => page.evaluate(() => (window as unknown as PageWithTools).isReading))
    .toBe(true);
}

async function finishReading(page: Page) {
  await page.evaluate(() => (window as unknown as PageWithTools).finishReading());
}

/** From the next load on, notes whether the list appears, even for an instant. */
async function watchForProjectList(page: Page) {
  await page.addInitScript((emptyListText) => {
    const pageWithTools = window as unknown as PageWithTools;
    pageWithTools.wasListShown = false;
    new MutationObserver(() => {
      const hasListTitle = [...document.querySelectorAll("h2")].some(
        ({ textContent }) => textContent === "Projects",
      );
      if (hasListTitle || document.body?.textContent?.includes(emptyListText)) {
        pageWithTools.wasListShown = true;
      }
    }).observe(document, { childList: true, subtree: true, characterData: true });
  }, EMPTY_LIST_TEXT);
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

  await expectProjectShown(page, "duet");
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

test("shows after reloading what was last on the screen", async ({ page }) => {
  await importDuet(page, "first");
  await importAndSaveDuet(page, "second");
  await page.reload();
  await expectProjectShown(page, "second");

  await goToProjectList(page);
  await page.reload();
  await expectListShown(page, ["second", "first"]);
  await expect(page.getByRole("alert")).toBeHidden();

  await openProject(page, "first");
  await page.reload();
  await expectProjectShown(page, "first");
});

test("explains once that the project can't be opened after reloading", async ({ page }) => {
  await importAndSaveDuet(page, "duet");
  await loseMidiFile(page, "duet");

  await page.reload();
  await expectListShown(page, ["duet"]);
  await expect(page.getByRole("alert")).toHaveText(
    "This project can't be opened. It was not deleted, and your other projects are not affected.",
  );

  await page.reload();
  await expectListShown(page, ["duet"]);
  await expect(page.getByRole("alert")).toBeHidden();
});

test("starts a new tab in the list, and leaves the project to the tab that was duplicated", async ({
  page,
  context,
}) => {
  await importAndSaveDuet(page, "duet");
  const otherPage = await context.newPage();
  await otherPage.goto("/");
  await expectListShown(otherPage, ["duet"]);
  await expect(otherPage.getByRole("alert")).toBeHidden();

  // The browser gives a duplicated tab a copy of the session storage.
  const sessionEntries = await page.evaluate(() => Object.entries(sessionStorage));
  await otherPage.evaluate((entries) => {
    for (const [key, value] of entries) {
      sessionStorage.setItem(key, value);
    }
  }, sessionEntries);
  await otherPage.reload();
  await expectListShown(otherPage, ["duet"]);
  await expect(otherPage.getByRole("alert")).toHaveText("This project is open in another tab.");

  await page.reload();
  await expectProjectShown(page, "duet");
});

test("stays in the list after reloading when the project was left without saving", async ({
  page,
}) => {
  await importAndSaveDuet(page, "duet");
  await setStorageFull(page, true);
  await page.getByRole("button", { name: "Hide Cellos" }).click();
  await expect(page.getByRole("alert")).toContainText("There is no space left");
  await page.getByRole("button", { name: "Projects" }).click();
  await page
    .getByRole("alertdialog", { name: "Leave without saving?" })
    .getByRole("button", { name: "Leave without saving" })
    .click();
  await expectListShown(page, ["duet"]);

  await page.reload();

  await expectListShown(page, ["duet"]);
  await expect(page.getByRole("alert")).toBeHidden();
});

test("stays in the project after reloading when an import was canceled", async ({ page }) => {
  const notice = page.getByRole("alert").filter({ hasText: "There is no space left" });
  await importAndSaveDuet(page, "duet");
  await setStorageFull(page, true);
  await page.getByRole("button", { name: "Hide Cellos" }).click();
  await expect(notice).toBeVisible();
  await page.getByLabel("MIDI file").setInputFiles({
    name: "canceled.mid",
    mimeType: "audio/midi",
    buffer: Buffer.from(DUET_BYTES),
  });
  await page
    .getByRole("alertdialog", { name: "Leave without saving?" })
    .getByRole("button", { name: "Cancel" })
    .click();
  await setStorageFull(page, false);
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.getByText("Saved", { exact: true })).toBeVisible();

  await page.reload();

  await expectProjectShown(page, "duet");
  await expect(page.getByRole("button", { name: "Show Cellos" })).toBeVisible();
});

test("stays in the project after reloading when an import failed", async ({ page }) => {
  await importAndSaveDuet(page, "duet");
  await page.getByLabel("MIDI file").setInputFiles({
    name: "broken.mid",
    mimeType: "audio/midi",
    buffer: Buffer.from("not a midi file"),
  });
  await expect(page.getByRole("alert")).toBeVisible();
  await expect(page.getByText("duet · 2 tracks · 0:10")).toBeVisible();

  await page.reload();

  await expectProjectShown(page, "duet");
});

test("never shows the list while it opens the project again", async ({ page }) => {
  await importAndSaveDuet(page, "duet");
  await holdProjectReading(page);
  await watchForProjectList(page);

  await page.reload();
  await expectProjectBeingRead(page);
  // Gives the list time to read the projects and appear, if it were there.
  await page.waitForTimeout(500);
  await expect(page.locator("main > *")).toHaveCount(0);

  await finishReading(page);
  await expectProjectShown(page, "duet");
  expect(await page.evaluate(() => (window as unknown as PageWithTools).wasListShown)).toBe(false);
});

test("opens the project again when reloading before it finished opening", async ({ page }) => {
  await importAndSaveDuet(page, "duet");
  await holdProjectReading(page);

  await page.reload();
  await expectProjectBeingRead(page);
  await page.reload();
  await expectProjectBeingRead(page);
  await finishReading(page);

  await expectProjectShown(page, "duet");
});

test("ignores an import while it opens the project again", async ({ page }) => {
  await importAndSaveDuet(page, "duet");
  await holdProjectReading(page);

  await page.reload();
  await expectProjectBeingRead(page);
  await expect(page.getByRole("button", { name: "Import MIDI" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Projects" })).toBeHidden();
  await expect(page.getByRole("button", { name: "Export video" })).toBeHidden();
  await page.getByLabel("MIDI file").setInputFiles({
    name: "ignored.mid",
    mimeType: "audio/midi",
    buffer: Buffer.from(DUET_BYTES),
  });
  await finishReading(page);
  await expectProjectShown(page, "duet");

  await goToProjectList(page);
  await expectProjectNames(page, ["duet"]);
});

test("works without remembering the project when the browser blocks the session storage", async ({
  page,
}) => {
  const pageErrors: Error[] = [];
  page.on("pageerror", (error) => pageErrors.push(error));
  await page.addInitScript(() => {
    Object.defineProperty(window, "sessionStorage", {
      get() {
        throw new DOMException("Blocked.", "SecurityError");
      },
    });
  });
  await page.reload();
  await expect(page.getByText(EMPTY_LIST_TEXT)).toBeVisible();

  await importAndSaveDuet(page, "duet");
  await expectProjectShown(page, "duet");
  await page.reload();

  await expectListShown(page, ["duet"]);
  await expect(page.getByRole("alert")).toBeHidden();
  expect(pageErrors).toEqual([]);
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

test("imports a file even when the browser is slow to reserve its project", async ({ page }) => {
  await page.addInitScript(() => {
    const requestLock = navigator.locks.request.bind(navigator.locks);
    navigator.locks.request = async (...parameters: unknown[]) => {
      // Longer than the app waits for a project that another tab may have open.
      await new Promise((resolve) => setTimeout(resolve, 600));
      return Reflect.apply(requestLock, null, parameters);
    };
  });
  await page.reload();

  await importDuet(page, "duet");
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
  await expect(page.getByRole("textbox", { name: "Lowest note of Violins" })).toHaveValue("C4");
  await expect(page.getByRole("textbox", { name: "Lowest note of the keyboard" })).toHaveValue(
    "A-1",
  );
  await expect(page.getByRole("textbox", { name: "Highest note of the keyboard" })).toHaveValue(
    "C7",
  );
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

test("warns when there is no space, and asks before losing changes", async ({ page }) => {
  const dialog = page.getByRole("alertdialog", { name: "Leave without saving?" });
  const notice = page.getByRole("alert").filter({ hasText: "There is no space left" });
  await importDuet(page, "duet");
  // The first save must finish before the disk is full.
  await page.waitForTimeout(500);
  await setStorageFull(page, true);

  await page.getByRole("button", { name: "Hide Cellos" }).click();
  await expect(notice).toBeVisible();
  await page.getByRole("button", { name: "Hide Violins" }).click();
  await expect(page.getByRole("button", { name: "Show Violins" })).toBeVisible();

  await page.getByRole("button", { name: "Projects" }).click();
  await dialog.getByRole("button", { name: "Cancel" }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByRole("button", { name: "Show Cellos" })).toBeVisible();

  const leaveQuestion = page.waitForEvent("dialog");
  await page.evaluate(() => {
    setTimeout(() => window.location.reload(), 0);
  });
  const browserDialog = await leaveQuestion;
  expect(browserDialog.type()).toBe("beforeunload");
  await browserDialog.dismiss();

  await setStorageFull(page, false);
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(notice).toBeHidden();
  await goToProjectList(page);
  await openProject(page, "duet");
  await expect(page.getByRole("button", { name: "Show Cellos" })).toBeVisible();
});

test("tells whether the changes are saved, except when saving fails", async ({ page }) => {
  const savingText = page.getByText("Saving", { exact: true });
  const savedText = page.getByText("Saved", { exact: true });
  await expect(savedText).toBeHidden();
  await importDuet(page, "duet");
  await expect(savedText).toBeVisible();

  await page.getByRole("button", { name: "Hide Cellos" }).click();
  await expect(savingText).toBeVisible();
  await expect(savedText).toBeVisible();

  await setStorageFull(page, true);
  await page.getByRole("button", { name: "Hide Violins" }).click();
  await expect(page.getByRole("alert")).toContainText("There is no space left");
  await expect(savingText).toBeHidden();
  await expect(savedText).toBeHidden();

  await setStorageFull(page, false);
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(savedText).toBeVisible();
});

test("opens a work that doesn't fit, and leaves no trace of a canceled import", async ({
  page,
}) => {
  const dialog = page.getByRole("alertdialog", { name: "Leave without saving?" });
  await setStorageFull(page, true);
  await importDuet(page, "unsaved");
  await expect(page.getByRole("alert")).toContainText("There is no space left");

  await page.getByLabel("MIDI file").setInputFiles({
    name: "canceled.mid",
    mimeType: "audio/midi",
    buffer: Buffer.from(DUET_BYTES),
  });
  await dialog.getByRole("button", { name: "Cancel" }).click();
  await expect(page.getByText("unsaved · 2 tracks · 0:10")).toBeVisible();

  await page.getByRole("button", { name: "Projects" }).click();
  await dialog.getByRole("button", { name: "Leave without saving" }).click();
  await expect(page.getByText(EMPTY_LIST_TEXT)).toBeVisible();
});

test("saves the whole project later when only its file didn't fit", async ({ page, context }) => {
  const notice = page.getByRole("alert").filter({ hasText: "There is no space left" });
  await failSomeSaves(page, "projectFiles");
  await importDuet(page, "duet");
  await expect(notice).toBeVisible();

  // Without its file, the project could not be opened, so no list must show it.
  const otherPage = await context.newPage();
  await otherPage.goto("/");
  await expect(otherPage.getByText(EMPTY_LIST_TEXT)).toBeVisible();

  await setStorageFull(page, false);
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(notice).toBeHidden();
  await expectProjectNames(otherPage, ["duet"]);

  await goToProjectList(page);
  await openProject(page, "duet");
});

test("saves the whole project again when the browser's data was cleared", async ({
  page,
  context,
}) => {
  const browserSession = await context.newCDPSession(page);
  async function clearSavedProjects() {
    await browserSession.send("Storage.clearDataForOrigin", {
      origin: new URL(page.url()).origin,
      storageTypes: "indexeddb",
    });
  }
  await importDuet(page, "duet");
  // The first save must finish before its data is cleared.
  await page.waitForTimeout(500);

  await clearSavedProjects();
  await page.getByRole("button", { name: "Hide Cellos" }).click();
  await goToProjectList(page);
  await openProject(page, "duet");
  await expect(page.getByRole("button", { name: "Show Cellos" })).toBeVisible();

  // The project was read from the browser this time, not imported.
  await clearSavedProjects();
  await page.getByRole("button", { name: "Hide Violins" }).click();
  await goToProjectList(page);
  await openProject(page, "duet");
  await expect(page.getByRole("button", { name: "Show Violins" })).toBeVisible();
});

test("changes nothing behind the question, and leaving loses only what was not saved", async ({
  page,
}) => {
  const dialog = page.getByRole("alertdialog", { name: "Leave without saving?" });
  await importDuet(page, "duet");
  await page.getByRole("button", { name: "Hide Cellos" }).click();
  // Longer than the delay of the automatic saving.
  await page.waitForTimeout(1000);
  await setStorageFull(page, true);
  await page.getByRole("button", { name: "Hide Violins" }).click();
  await expect(page.getByRole("alert")).toContainText("There is no space left");
  await page.getByRole("button", { name: "Projects" }).click();
  await expect(dialog).toBeVisible();

  await page.keyboard.press("ControlOrMeta+z");
  await page.keyboard.press("ArrowRight");
  await dropDuet(page, "dropped.mid");
  // Gives an import or a jump the chance to happen, if it were not blocked.
  await page.waitForTimeout(500);
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText("The last changes to duet could not be saved");

  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(page.getByText("duet · 2 tracks · 0:10")).toBeVisible();
  await expect(page.getByText("0:00 / 0:10")).toBeVisible();
  await expect(page.getByRole("button", { name: "Show Violins" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Show Cellos" })).toBeVisible();

  await page.getByRole("button", { name: "Projects" }).click();
  await dialog.getByRole("button", { name: "Leave without saving" }).click();
  await openProject(page, "duet");
  await expect(page.getByRole("button", { name: "Show Cellos" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Hide Violins" })).toBeVisible();
});

test("doesn't save a canceled import, even when it would fit", async ({ page }) => {
  const notice = page.getByRole("alert").filter({ hasText: "There is no space left" });
  await importDuet(page, "duet");
  // The first save must finish before the next ones fail.
  await page.waitForTimeout(500);
  await failSomeSaves(page, "projects", "duet");
  await page.getByRole("button", { name: "Hide Cellos" }).click();
  await expect(notice).toBeVisible();

  await page.getByLabel("MIDI file").setInputFiles({
    name: "canceled.mid",
    mimeType: "audio/midi",
    buffer: Buffer.from(DUET_BYTES),
  });
  await page
    .getByRole("alertdialog", { name: "Leave without saving?" })
    .getByRole("button", { name: "Cancel" })
    .click();

  await setStorageFull(page, false);
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(notice).toBeHidden();
  await goToProjectList(page);
  await expectProjectNames(page, ["duet"]);
});

test("lets the user work when the browser can't open the database", async ({ page }) => {
  await page.addInitScript(() => {
    IDBFactory.prototype.open = () => {
      throw new DOMException("Blocked.", "InvalidStateError");
    };
  });
  await page.reload();
  await expect(page.getByText("The saved projects could not be read.")).toBeVisible();

  await importDuet(page, "duet");
  await page.getByRole("button", { name: "Hide Cellos" }).click();

  await expect(page.getByRole("button", { name: "Show Cellos" })).toBeVisible();
  await expect(page.getByRole("alert")).toContainText(
    "Something went wrong, so your last changes are not saved.",
  );
  await expect(page.getByRole("button", { name: "Try again" })).toBeVisible();
});

test("keeps the groups of a project, and what its tracks have of their own", async ({ page }) => {
  await page.goto("/");
  await importDuet(page, "grouped");
  await page.getByRole("checkbox", { name: "Select all" }).check();
  await page.getByRole("button", { name: "Move to…" }).click();
  await page.getByRole("menuitem", { name: "New group" }).click();
  await expect(page.getByRole("textbox", { name: "Name of group Group 1" })).toBeFocused();
  await page.keyboard.type("Strings");
  await page.keyboard.press("Enter");
  await page.getByLabel("Color of group Strings").fill("#ff0000");
  await page.getByLabel("Color of Cellos").fill("#0000ff");

  await goToProjectList(page);
  await page.reload();
  await openProject(page, "grouped");

  await expect(
    page.getByRole("list", { name: "Tracks in Strings" }).getByRole("listitem"),
  ).toHaveCount(2);
  await expectNoteColorInPreview(page, 72, [255, 0, 0]);
  await expectNoteColorInPreview(page, 48, [0, 0, 255]);
  await expect(page.getByRole("button", { name: "Use group color for Cellos" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Use group color for Violins" })).toBeHidden();
});

test("keeps the ranges of notes of a project", async ({ page }) => {
  await importDuet(page, "ranges");
  const lowestOfViolins = page.getByRole("textbox", { name: "Lowest note of Violins" });
  const highestOfKeyboard = page.getByRole("textbox", { name: "Highest note of the keyboard" });
  await lowestOfViolins.fill("D4");
  await lowestOfViolins.press("Enter");
  await highestOfKeyboard.fill("C5");
  await highestOfKeyboard.press("Enter");

  await goToProjectList(page);
  await page.reload();
  await openProject(page, "ranges");

  await expect(lowestOfViolins).toHaveValue("D4");
  await expect(page.getByText("1 note left out")).toBeVisible();
  await expect(highestOfKeyboard).toHaveValue("C5");
});
