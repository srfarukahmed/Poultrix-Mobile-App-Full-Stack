import { defineConfig } from "@playwright/test";
import base from "./playwright.config";
export default defineConfig({
  ...base,
  testDir: "./tests/api-ui",
  use: { ...base.use, baseURL: "http://localhost:8110" },
  webServer: undefined,
  reporter: [["list"]],
});
