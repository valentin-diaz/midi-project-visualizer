import { expect, test } from "@playwright/test";
import {
  createMidiFileBytes,
  createNoteOff,
  createNoteOn,
} from "../test-support/midi-file-builder";

test("explains that the browser can't export video", async ({ page }) => {
  await page.addInitScript(() => {
    Reflect.deleteProperty(window, "VideoEncoder");
  });
  await page.goto("/");
  await page.getByLabel("MIDI file").setInputFiles({
    name: "note.mid",
    mimeType: "audio/midi",
    buffer: Buffer.from(createMidiFileBytes([[createNoteOn(0, 60), createNoteOff(960, 60)]])),
  });

  await expect(
    page.getByText(
      "This browser can't export video. Use an up-to-date Chrome or Edge on a computer.",
    ),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: "Export video" })).toBeDisabled();
});
