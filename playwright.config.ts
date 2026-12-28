import { defineConfig, devices } from "@playwright/test";

const APP_URL = "http://localhost:5173";

export default defineConfig({
  testDir: "e2e",
  use: {
    baseURL: APP_URL,
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    command: "npm run dev -- --port 5173 --strictPort",
    url: APP_URL,
    reuseExistingServer: true,
  },
});
