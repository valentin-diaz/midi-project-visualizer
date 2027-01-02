/** Reads the colors of the notes in the preview, for the browser journeys that check them. */

import { expect, type Page } from "@playwright/test";

export type RgbColor = [red: number, green: number, blue: number];

/** The background in src/video/video-theme.ts. */
export const BACKGROUND_COLOR: RgbColor = [11, 13, 18];

/** What the video shows until the user chooses another range. */
const PIANO_RANGE = { lowestPitch: 21, highestPitch: 108 };

/**
 * Where a note that sounds during the first second is drawn while the position is
 * zero, as fractions of the frame: the center of its key, a bit above the "now" line.
 */
export function locateNoteAtStart(
  pitch: number,
  { lowestPitch, highestPitch }: typeof PIANO_RANGE = PIANO_RANGE,
) {
  const keyCount = highestPitch - lowestPitch + 1;
  return { horizontalFraction: (pitch - lowestPitch + 0.5) / keyCount, verticalFraction: 0.75 };
}

/** The largest difference in a color channel, from 0 to 255. */
export function measureColorDistance(first: RgbColor, second: RgbColor): number {
  return Math.max(...first.map((channel, index) => Math.abs(channel - second[index])));
}

export async function readNoteColorInPreview(
  page: Page,
  pitch: number,
  keyboardRange = PIANO_RANGE,
): Promise<RgbColor> {
  const imageBytes = await page.getByRole("img", { name: "Piano roll preview" }).screenshot();
  return page.evaluate(
    async ({ imageUrl, horizontalFraction, verticalFraction }): Promise<RgbColor> => {
      const image = new Image();
      image.src = imageUrl;
      await image.decode();
      const context = new OffscreenCanvas(image.width, image.height).getContext("2d");
      if (!context) {
        throw new Error("The browser could not create a canvas.");
      }
      context.drawImage(image, 0, 0);
      const x = Math.floor(image.width * horizontalFraction);
      const y = Math.floor(image.height * verticalFraction);
      const [red, green, blue] = context.getImageData(x, y, 1, 1).data;
      return [red, green, blue];
    },
    {
      imageUrl: `data:image/png;base64,${imageBytes.toString("base64")}`,
      ...locateNoteAtStart(pitch, keyboardRange),
    },
  );
}

/** Waits, because the preview draws each change in its next frame. */
export async function expectNoteColorInPreview(
  page: Page,
  pitch: number,
  color: RgbColor,
  keyboardRange = PIANO_RANGE,
) {
  await expect
    .poll(async () =>
      measureColorDistance(await readNoteColorInPreview(page, pitch, keyboardRange), color),
    )
    .toBeLessThan(4);
}
