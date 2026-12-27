import { expect, type Page, test } from "@playwright/test";

const NOTICE_TEXT = "This app might not work in your browser. Use Chrome or Edge on a computer.";

async function identifyBrowserAs(page: Page, brand: string) {
  await page.addInitScript((brandToReport) => {
    Object.defineProperty(Navigator.prototype, "userAgentData", {
      configurable: true,
      get: () => ({ brands: [{ brand: brandToReport }], mobile: false }),
    });
  }, brand);
}

test("warns in another browser, and the notice can be dismissed", async ({ page }) => {
  await identifyBrowserAs(page, "Opera");
  await page.goto("/");
  await expect(page.getByText(NOTICE_TEXT)).toBeVisible();

  await page.getByRole("button", { name: "Dismiss" }).click();

  await expect(page.getByText(NOTICE_TEXT)).toBeHidden();
  await expect(page.getByRole("button", { name: "Import MIDI" })).toBeVisible();
});

test("does not warn in Chrome", async ({ page }) => {
  await identifyBrowserAs(page, "Google Chrome");
  await page.goto("/");

  await expect(page.getByRole("button", { name: "Import MIDI" })).toBeVisible();
  await expect(page.getByText(NOTICE_TEXT)).toBeHidden();
});
