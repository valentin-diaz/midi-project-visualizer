import { defineConfig, devices } from "@playwright/test";

const APP_URL = "http://localhost:5173";
const VIDEO_EXPORT_TESTS = "export-video.spec.ts";

export default defineConfig({
  testDir: "e2e",
  use: {
    baseURL: APP_URL,
  },
  projects: [
    {
      name: "chromium",
      testIgnore: VIDEO_EXPORT_TESTS,
      use: { ...devices["Desktop Chrome"] },
    },
    {
      // Playwright's own Chromium can't encode H.264.
      name: "chrome",
      testMatch: VIDEO_EXPORT_TESTS,
      use: { ...devices["Desktop Chrome"], channel: "chrome" },
    },
  ],
  webServer: {
    command: "npm run dev -- --port 5173 --strictPort",
    url: APP_URL,
    reuseExistingServer: true,
  },
});
