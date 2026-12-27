import { describe, expect, it } from "vitest";
import { isSupportedDesktopBrowser } from "./supported-browser";

describe("isSupportedDesktopBrowser", () => {
  it.each(["Google Chrome", "Microsoft Edge"])("accepts %s on a computer", (brand) => {
    const brands = [{ brand: "Chromium" }, { brand }];

    expect(isSupportedDesktopBrowser({ brands, mobile: false })).toBe(true);
  });

  it("rejects Chrome on a phone", () => {
    expect(isSupportedDesktopBrowser({ brands: [{ brand: "Google Chrome" }], mobile: true })).toBe(
      false,
    );
  });

  it("rejects other browsers based on Chromium", () => {
    const brands = [{ brand: "Chromium" }, { brand: "Opera" }];

    expect(isSupportedDesktopBrowser({ brands, mobile: false })).toBe(false);
  });

  it("rejects browsers that don't identify themselves this way", () => {
    expect(isSupportedDesktopBrowser(undefined)).toBe(false);
  });
});
