import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "./tests/dashboard-ui",
  testMatch: "*.spec.ts",
  workers: 1,
  retries: 0,
  outputDir: ".registration-qa/dashboard",
  use: {
    baseURL: "http://127.0.0.1:5198",
    viewport: { width: 1440, height: 1000 },
    launchOptions: {
      executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH,
    },
    screenshot: "only-on-failure",
  },
  webServer: {
    command: "npx vite --config vite.dashboard.config.ts",
    url: "http://127.0.0.1:5198/dashboard-demo.html",
    reuseExistingServer: false,
  },
});
