import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  worker: {
    // PixiJS loads parts of itself on demand, which the default format doesn't allow.
    format: "es",
  },
  test: {
    include: ["src/**/*.test.ts"],
  },
});
