/** Browser journeys for what the automatic saving writes in the browser, and when. */

import { expect, type Page, test } from "@playwright/test";
import type { StoredProject } from "../src/project-storage/project-database";
import {
  createMidiFileBytes,
  createNoteOff,
  createNoteOn,
  createTrackName,
} from "../test-support/midi-file-builder";

const DUET_BYTES = createMidiFileBytes([
  [createTrackName("Violins"), createNoteOn(0, 72), createNoteOff(9600, 72)],
  [createTrackName("Cellos"), createNoteOn(0, 48), createNoteOff(9600, 48)],
]);

/** What the page offers to these tests, besides the app. */
interface PageWithTools extends Window {
  /** How many times each table was written, and the protection against deletion requested. */
  callCounts: { projects: number; projectFiles: number; persist: number };
  readStoredProjects: () => Promise<StoredProject[]>;
}

/** Runs in the page, before the app. */
function addTools() {
  const pageWithTools = window as unknown as PageWithTools;
  const callCounts = { projects: 0, projectFiles: 0, persist: 0 };
  pageWithTools.callCounts = callCounts;

  const originalPut = IDBObjectStore.prototype.put;
  IDBObjectStore.prototype.put = function (...putArguments) {
    callCounts[this.name as "projects" | "projectFiles"] += 1;
    return originalPut.apply(this, putArguments);
  };
  const originalPersist = StorageManager.prototype.persist;
  StorageManager.prototype.persist = function () {
    callCounts.persist += 1;
    return originalPersist.call(this);
  };

  function waitFor<Result>(request: IDBRequest<Result>): Promise<Result> {
    return new Promise((resolve, reject) => {
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }

  pageWithTools.readStoredProjects = async () => {
    // Opening a database that doesn't exist would create it.
    const databases = await indexedDB.databases();
    if (!databases.some(({ name }) => name === "midi-project-visualizer")) {
      return [];
    }
    const database = await waitFor(indexedDB.open("midi-project-visualizer"));
    const projects = await waitFor(
      database.transaction("projects").objectStore("projects").getAll(),
    );
    database.close();
    return projects;
  };
}

function getCallCounts(page: Page) {
  return page.evaluate(() => (window as unknown as PageWithTools).callCounts);
}

/** Whether each track of the only saved project is hidden. */
function readSavedVisibility(page: Page) {
  return page.evaluate(async () => {
    const projects = await (window as unknown as PageWithTools).readStoredProjects();
    return projects.map(({ settings }) => settings.tracks.map(({ isHidden }) => isHidden));
  });
}

test.beforeEach(async ({ page }) => {
  await page.addInitScript(addTools);
  await page.goto("/");
  await page.getByLabel("MIDI file").setInputFiles({
    name: "duet.mid",
    mimeType: "audio/midi",
    buffer: Buffer.from(DUET_BYTES),
  });
});

test("writes the MIDI file once, and asks the browser to keep it", async ({ page }) => {
  await expect
    .poll(() => getCallCounts(page))
    .toEqual({ projects: 1, projectFiles: 1, persist: 1 });

  await page.getByRole("button", { name: "Hide Cellos" }).click();

  await expect.poll(() => readSavedVisibility(page)).toEqual([[false, true]]);
  expect(await getCallCounts(page)).toEqual({ projects: 2, projectFiles: 1, persist: 1 });
});

test("saves at once when the tab is hidden", async ({ page }) => {
  await expect.poll(() => readSavedVisibility(page)).toEqual([[false, false]]);

  const savedVisibility = await page.evaluate(async () => {
    document.querySelector<HTMLButtonElement>('[aria-label="Hide Cellos"]')?.click();
    Object.defineProperty(document, "visibilityState", { value: "hidden" });
    document.dispatchEvent(new Event("visibilitychange"));
    // Less than the usual delay, which would save the change anyway.
    await new Promise((resolve) => setTimeout(resolve, 400));
    const projects = await (window as unknown as PageWithTools).readStoredProjects();
    return projects.map(({ settings }) => settings.tracks.map(({ isHidden }) => isHidden));
  });

  expect(savedVisibility).toEqual([[false, true]]);
});
