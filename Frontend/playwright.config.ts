import { defineConfig } from "@playwright/test";
const port = process.env.POULTRIX_TEST_PORT || "8081";
export default defineConfig({
  testDir: "./tests/ui",
  timeout: 120000,
  workers: 1,
  use: {
    baseURL: `http://localhost:${port}`,
    viewport: { width: 1440, height: 1000 },
    screenshot: "only-on-failure",
    trace: "retain-on-failure",
  },
  webServer: {
    command: `npm run web -- --port ${port}`,
    url: `http://localhost:${port}`,
    reuseExistingServer: true,
    timeout: 180000,
    env: { EXPO_NO_CACHE: "1" },
  },
  reporter: [["list"], ["html", { open: "never" }]],
});
