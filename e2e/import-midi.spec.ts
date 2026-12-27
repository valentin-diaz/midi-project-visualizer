import { expect, type Page, test } from "@playwright/test";
import {
  createMidiFileBytes,
  createNoteOff,
  createNoteOn,
  createTrackName,
} from "../test-support/midi-file-builder";

const VALID_MIDI_BYTES = createMidiFileBytes([
  [createTrackName("Violins"), createNoteOn(0, 72), createNoteOff(9600, 72)],
  [createTrackName("Cellos"), createNoteOn(0, 48), createNoteOff(9600, 48)],
]);

async function importFile(page: Page, name: string, bytes: Uint8Array) {
  await page
    .getByLabel("MIDI file")
    .setInputFiles({ name, mimeType: "audio/midi", buffer: Buffer.from(bytes) });
}

test("shows a summary of the imported work", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByText("Import a MIDI file, or drop it here.")).toBeVisible();

  await importFile(page, "quartet.mid", VALID_MIDI_BYTES);

  await expect(page.getByText("quartet.mid · 2 tracks · 0:10")).toBeVisible();
});

test("explains an invalid file and keeps the current work", async ({ page }) => {
  await page.goto("/");
  await importFile(page, "quartet.mid", VALID_MIDI_BYTES);

  await importFile(page, "notes.mid", new TextEncoder().encode("This is plain text."));

  await expect(page.getByRole("alert")).toHaveText("This file is not a valid MIDI file.");
  await expect(page.getByText("quartet.mid · 2 tracks · 0:10")).toBeVisible();

  await importFile(page, "quartet.mid", VALID_MIDI_BYTES);
  await expect(page.getByRole("alert")).toBeHidden();
});

test("imports a file dropped on the window", async ({ page }) => {
  await page.goto("/");
  const dataTransfer = await page.evaluateHandle((bytes) => {
    const transfer = new DataTransfer();
    transfer.items.add(new File([new Uint8Array(bytes)], "dropped.mid"));
    return transfer;
  }, Array.from(VALID_MIDI_BYTES));

  await page.dispatchEvent("main", "drop", { dataTransfer });

  await expect(page.getByText("dropped.mid · 2 tracks · 0:10")).toBeVisible();
});
