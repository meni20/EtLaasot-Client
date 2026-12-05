import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "./tests/documents",
  workers: 1,
  retries: 0,
  use: {
    baseURL: "http://127.0.0.1:5179",
    viewport: { width: 1280, height: 900 },
    launchOptions: {
      executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH,
    },
  },
  webServer: {
    command: "npx vite --host 127.0.0.1 --port 5179 --strictPort",
    url: "http://127.0.0.1:5179",
    reuseExistingServer: false,
  },
});
