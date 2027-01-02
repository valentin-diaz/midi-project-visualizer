/** Browser journeys for exporting a video. They need real Chrome, which can encode it. */

import { expect, type Page, test } from "@playwright/test";
import {
  createMidiFileBytes,
  createNoteOff,
  createNoteOn,
  createTrackName,
} from "../test-support/midi-file-builder";
import {
  BACKGROUND_COLOR,
  expectNoteColorInPreview,
  locateNoteAtStart,
  measureColorDistance,
  type RgbColor,
  readNoteColorInPreview,
} from "../test-support/note-colors";

const TICKS_PER_SECOND = 960;
const PREVIOUS_VIDEO_TEXT = "previous video";

// Without a graphics card, drawing and encoding are slow.
test.setTimeout(180_000);

/** Two tracks with one note per second. */
function createWorkBytes(durationSeconds: number): Uint8Array {
  return createMidiFileBytes(
    [72, 48].map((firstPitch) => [
      createTrackName(`Track from ${firstPitch}`),
      ...Array.from({ length: durationSeconds }, (_, noteIndex) => [
        createNoteOn(0, firstPitch + (noteIndex % 5)),
        createNoteOff(TICKS_PER_SECOND, firstPitch + (noteIndex % 5)),
      ]).flat(),
    ]),
  );
}

async function openWork(page: Page, durationSeconds: number) {
  // The system's "Save as" window can't be automated, so the video goes to the browser's storage.
  await page.addInitScript(() => {
    Object.assign(window, {
      showSaveFilePicker: async ({ suggestedName }: { suggestedName: string }) => {
        const storageFolder = await navigator.storage.getDirectory();
        return storageFolder.getFileHandle(suggestedName, { create: true });
      },
    });
  });
  await page.goto("/");
  await page.getByLabel("MIDI file").setInputFiles({
    name: "steady.mid",
    mimeType: "audio/midi",
    buffer: Buffer.from(createWorkBytes(durationSeconds)),
  });
  // The shortcuts don't work until the file has been imported.
  await expect(page.getByRole("button", { name: "Play" })).toBeVisible();
}

async function startExport(page: Page) {
  await page.getByRole("button", { name: "Export video" }).click();
  await expect(page.getByRole("alertdialog", { name: "Exporting video" })).toBeVisible();
}

async function listStoredFiles(page: Page): Promise<string[]> {
  return page.evaluate(async () => {
    const storageFolder = await navigator.storage.getDirectory();
    const entries = storageFolder as unknown as { keys: () => AsyncIterable<string> };
    const fileNames: string[] = [];
    for await (const fileName of entries.keys()) {
      fileNames.push(fileName);
    }
    return fileNames;
  });
}

async function readVideoProperties(page: Page) {
  return page.evaluate(async () => {
    const storageFolder = await navigator.storage.getDirectory();
    const file = await (await storageFolder.getFileHandle("steady.mp4")).getFile();
    const video = document.createElement("video");
    video.src = URL.createObjectURL(file);
    await new Promise((resolve, reject) => {
      video.onloadedmetadata = resolve;
      video.onerror = reject;
    });
    return { width: video.videoWidth, height: video.videoHeight, duration: video.duration };
  });
}

/** Reads the first frame of the video, where the note of that pitch sounds. */
async function readNoteColorInVideo(
  page: Page,
  pitch: number,
  keyboardRange?: Parameters<typeof locateNoteAtStart>[1],
): Promise<RgbColor> {
  return page.evaluate(
    async ({ horizontalFraction, verticalFraction }): Promise<RgbColor> => {
      const storageFolder = await navigator.storage.getDirectory();
      const file = await (await storageFolder.getFileHandle("steady.mp4")).getFile();
      const video = document.createElement("video");
      video.src = URL.createObjectURL(file);
      await new Promise((resolve, reject) => {
        video.onseeked = resolve;
        video.onerror = reject;
        video.currentTime = 0.5 / 60;
      });
      const context = new OffscreenCanvas(video.videoWidth, video.videoHeight).getContext("2d");
      if (!context) {
        throw new Error("The browser could not create a canvas.");
      }
      context.drawImage(video, 0, 0);
      const x = Math.floor(video.videoWidth * horizontalFraction);
      const y = Math.floor(video.videoHeight * verticalFraction);
      const [red, green, blue] = context.getImageData(x, y, 1, 1).data;
      return [red, green, blue];
    },
    locateNoteAtStart(pitch, keyboardRange),
  );
}

/** Average difference per color channel, from 0 to 255, between an image and a video frame. */
async function measureDifferenceFromVideo(page: Page, imageBytes: Buffer, timeSeconds: number) {
  return page.evaluate(
    async ({ imageUrl, videoTimeSeconds }) => {
      const width = 320;
      const height = 180;

      function readPixels(source: CanvasImageSource): Uint8ClampedArray {
        const context = new OffscreenCanvas(width, height).getContext("2d");
        if (!context) {
          throw new Error("The browser could not create a canvas.");
        }
        context.drawImage(source, 0, 0, width, height);
        return context.getImageData(0, 0, width, height).data;
      }

      const image = new Image();
      image.src = imageUrl;
      await image.decode();

      const storageFolder = await navigator.storage.getDirectory();
      const file = await (await storageFolder.getFileHandle("steady.mp4")).getFile();
      const video = document.createElement("video");
      video.src = URL.createObjectURL(file);
      await new Promise((resolve, reject) => {
        video.onseeked = resolve;
        video.onerror = reject;
        video.currentTime = videoTimeSeconds;
      });

      const imagePixels = readPixels(image);
      const videoPixels = readPixels(video);
      const totalDifference = imagePixels.reduce(
        (total, value, index) => total + Math.abs(value - videoPixels[index]),
        0,
      );
      return totalDifference / imagePixels.length;
    },
    {
      imageUrl: `data:image/png;base64,${imageBytes.toString("base64")}`,
      videoTimeSeconds: timeSeconds,
    },
  );
}

test("exports the whole work, and it looks like the preview", async ({ page }) => {
  await openWork(page, 6);
  await page.keyboard.press("ArrowRight");
  await expect(page.getByText("0:05 / 0:06")).toBeVisible();
  // Gives the renderer time to draw the new position.
  await page.waitForTimeout(500);
  const previewImage = await page.getByRole("img", { name: "Piano roll preview" }).screenshot();

  await startExport(page);
  await expect(page.getByRole("alertdialog", { name: "Video exported" })).toBeVisible({
    timeout: 150_000,
  });
  await expect(page.getByText("Saved as steady.mp4.")).toBeVisible();
  await page.getByRole("button", { name: "Close" }).click();
  await expect(page.getByRole("alertdialog")).toBeHidden();

  const properties = await readVideoProperties(page);
  expect(properties).toMatchObject({ width: 1920, height: 1080 });
  expect(properties.duration).toBeCloseTo(6, 1);

  // Half a frame later, so that rounding can't select the previous frame.
  const halfFrameSeconds = 0.5 / 60;
  const sameInstant = await measureDifferenceFromVideo(page, previewImage, 5 + halfFrameSeconds);
  const otherInstant = await measureDifferenceFromVideo(page, previewImage, 2.5);
  // Measured: 0.8 and 2.8. Most of the 0.8 is the background, one level off after encoding.
  expect(sameInstant).toBeLessThan(2);
  expect(sameInstant).toBeLessThan(otherInstant / 2);
});

test("leaves no file when canceled", async ({ page }) => {
  await openWork(page, 120);
  await startExport(page);
  await expect(page.getByText(/^[1-9]\d*% ·/)).toBeVisible({ timeout: 60_000 });

  await page.getByRole("button", { name: "Cancel" }).click();

  await expect(page.getByRole("alertdialog")).toBeHidden();
  expect(await listStoredFiles(page)).toEqual([]);
});

test("keeps the previous video when its replacement is canceled", async ({ page }) => {
  await openWork(page, 120);
  await page.evaluate(async (text) => {
    const storageFolder = await navigator.storage.getDirectory();
    const fileHandle = await storageFolder.getFileHandle("steady.mp4", { create: true });
    const fileStream = await fileHandle.createWritable();
    await fileStream.write(text);
    await fileStream.close();
  }, PREVIOUS_VIDEO_TEXT);
  await startExport(page);
  await expect(page.getByText(/^[1-9]\d*% ·/)).toBeVisible({ timeout: 60_000 });

  await page.getByRole("button", { name: "Cancel" }).click();

  await expect(page.getByRole("alertdialog")).toBeHidden();
  const keptText = await page.evaluate(async () => {
    const storageFolder = await navigator.storage.getDirectory();
    return (await (await storageFolder.getFileHandle("steady.mp4")).getFile()).text();
  });
  expect(keptText).toBe(PREVIOUS_VIDEO_TEXT);
});

test("blocks the app while exporting, and asks before leaving", async ({ page }) => {
  await openWork(page, 120);
  await startExport(page);

  await page.keyboard.press("Escape");
  await page.keyboard.press("ArrowRight");
  const dataTransfer = await page.evaluateHandle(
    (bytes) => {
      const transfer = new DataTransfer();
      transfer.items.add(new File([new Uint8Array(bytes)], "dropped.mid"));
      return transfer;
    },
    Array.from(createWorkBytes(3)),
  );
  await page.dispatchEvent("main", "drop", { dataTransfer });
  // Gives an import or a jump the chance to happen, if it were not blocked.
  await page.waitForTimeout(500);

  await expect(page.getByRole("alertdialog", { name: "Exporting video" })).toBeVisible();
  await expect(page.getByText("0:00 / 2:00")).toBeVisible();
  await expect(page.getByText("steady · 2 tracks · 2:00")).toBeVisible();

  const leaveQuestion = page.waitForEvent("dialog");
  await page.evaluate(() => {
    setTimeout(() => window.location.reload(), 0);
  });
  const dialog = await leaveQuestion;
  expect(dialog.type()).toBe("beforeunload");
  await dialog.dismiss();
  await page.getByRole("button", { name: "Cancel" }).click();
  await expect(page.getByRole("alertdialog")).toBeHidden();
});

test("explains a failure and leaves no file", async ({ page }) => {
  await page.route(/video-export-worker/, (route) => route.abort());
  await openWork(page, 6);

  await page.getByRole("button", { name: "Export video" }).click();

  await expect(page.getByRole("alertdialog", { name: "Export failed" })).toBeVisible();
  await expect(
    page.getByText("Something went wrong and no video was saved. Try again."),
  ).toBeVisible();
  expect(await listStoredFiles(page)).toEqual([]);
});

test("ignores a second click while the file is being chosen", async ({ page }) => {
  await openWork(page, 3);
  await page.evaluate(() => {
    let isChoosing = false;
    Object.assign(window, {
      choiceCount: 0,
      // Like Chrome's, it takes a while and can't be opened twice.
      showSaveFilePicker: async () => {
        if (isChoosing) {
          throw new DOMException("File picker already active.", "NotAllowedError");
        }
        isChoosing = true;
        (window as unknown as { choiceCount: number }).choiceCount += 1;
        await new Promise((resolve) => setTimeout(resolve, 1000));
        isChoosing = false;
        throw new DOMException("The user closed the window.", "AbortError");
      },
    });
  });
  const exportButton = page.getByRole("button", { name: "Export video" });

  await exportButton.dblclick();
  // Longer than the choice, so that a wrong message from either click would be visible.
  await page.waitForTimeout(1500);
  await expect(page.getByRole("alertdialog")).toBeHidden();

  // Closing the window must leave the button working.
  await exportButton.click();
  await expect
    .poll(() => page.evaluate(() => (window as unknown as { choiceCount: number }).choiceCount))
    .toBe(2);
});

test("suggests the current name of the project for the video", async ({ page }) => {
  await page.addInitScript(() => {
    Object.assign(window, {
      showSaveFilePicker: async ({ suggestedName }: { suggestedName: string }) => {
        Object.assign(window, { suggestedName });
        throw new DOMException("The user closed the window.", "AbortError");
      },
    });
  });
  await page.goto("/");
  await page.getByLabel("MIDI file").setInputFiles({
    name: "duet.mid",
    mimeType: "audio/midi",
    buffer: Buffer.from(createWorkBytes(10)),
  });
  await page.getByRole("button", { name: "Projects" }).click();
  await page.getByRole("textbox", { name: "Name of duet" }).fill("Quartet: I/II?");
  await page.keyboard.press("Enter");

  await page.getByRole("button", { name: "Open Quartet: I/II?" }).click();
  await expect(page.getByText("Quartet: I/II? · 2 tracks · 0:10")).toBeVisible();
  await page.getByRole("button", { name: "Export video" }).click();

  await expect
    .poll(() =>
      page.evaluate(() => (window as unknown as { suggestedName?: string }).suggestedName),
    )
    .toBe("Quartet- I-II-.mp4");
});

test("exports the colors, opacities and hidden tracks of the preview", async ({ page }) => {
  await openWork(page, 6);
  await page.getByLabel("Color of Track from 72").fill("#ff0000");
  await page.getByRole("slider", { name: "Opacity of Track from 72" }).focus();
  for (let pressCount = 0; pressCount < 3; pressCount += 1) {
    await page.keyboard.press("PageDown");
  }
  await page.getByRole("button", { name: "Hide Track from 48" }).click();
  // Red at 70% over the background.
  await expectNoteColorInPreview(page, 72, [182, 4, 5]);
  await expectNoteColorInPreview(page, 48, BACKGROUND_COLOR);
  const previewColor = await readNoteColorInPreview(page, 72);

  await startExport(page);
  await expect(page.getByRole("alertdialog", { name: "Video exported" })).toBeVisible({
    timeout: 150_000,
  });

  // Encoding shifts the colors a little. Ignoring a setting would shift them by 70 or more.
  const allowedDistance = 20;
  const videoColor = await readNoteColorInVideo(page, 72);
  expect(measureColorDistance(videoColor, previewColor)).toBeLessThan(allowedDistance);
  const hiddenTrackColor = await readNoteColorInVideo(page, 48);
  expect(measureColorDistance(hiddenTrackColor, BACKGROUND_COLOR)).toBeLessThan(allowedDistance);
});

test("exports the look that tracks take from their group", async ({ page }) => {
  await openWork(page, 6);
  await page.getByRole("checkbox", { name: "Select all" }).check();
  await page.getByRole("button", { name: "Move to…" }).click();
  await page.getByRole("menuitem", { name: "New group" }).click();
  await expect(page.getByRole("textbox", { name: "Name of group Group 1" })).toBeFocused();
  await page.keyboard.press("Enter");
  await page.getByLabel("Color of group Group 1").fill("#ff0000");
  await page.getByRole("slider", { name: "Opacity of group Group 1" }).focus();
  for (let pressCount = 0; pressCount < 3; pressCount += 1) {
    await page.keyboard.press("PageDown");
  }
  await page.getByLabel("Color of Track from 48").fill("#0000ff");
  // Red and blue at 70% over the background.
  await expectNoteColorInPreview(page, 72, [182, 4, 5]);
  await expectNoteColorInPreview(page, 48, [3, 4, 184]);

  await startExport(page);
  await expect(page.getByRole("alertdialog", { name: "Video exported" })).toBeVisible({
    timeout: 150_000,
  });

  // The same margin as in the test above.
  const allowedDistance = 20;
  const inheritedColor = await readNoteColorInVideo(page, 72);
  expect(measureColorDistance(inheritedColor, [182, 4, 5])).toBeLessThan(allowedDistance);
  const ownColor = await readNoteColorInVideo(page, 48);
  expect(measureColorDistance(ownColor, [3, 4, 184])).toBeLessThan(allowedDistance);
});

test("exports only the notes inside the ranges of the preview", async ({ page }) => {
  await openWork(page, 6);
  const keyboardRange = { lowestPitch: 48, highestPitch: 83 };
  await page.getByLabel("Color of Track from 72").fill("#ff0000");
  await page.getByRole("button", { name: "Fit to notes" }).click();
  // The first note of this track, 48, is now treated as a keyswitch.
  const lowestInput = page.getByRole("textbox", { name: "Lowest note of Track from 48" });
  await lowestInput.fill("C#2");
  await lowestInput.press("Enter");
  await expectNoteColorInPreview(page, 72, [255, 0, 0], keyboardRange);
  await expectNoteColorInPreview(page, 48, BACKGROUND_COLOR, keyboardRange);

  await startExport(page);
  await expect(page.getByRole("alertdialog", { name: "Video exported" })).toBeVisible({
    timeout: 150_000,
  });

  // The same margin as in the tests above.
  const allowedDistance = 20;
  const shownColor = await readNoteColorInVideo(page, 72, keyboardRange);
  expect(measureColorDistance(shownColor, [255, 0, 0])).toBeLessThan(allowedDistance);
  const leftOutColor = await readNoteColorInVideo(page, 48, keyboardRange);
  expect(measureColorDistance(leftOutColor, BACKGROUND_COLOR)).toBeLessThan(allowedDistance);
});
