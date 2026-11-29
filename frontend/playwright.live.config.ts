import base from "./playwright.config";
export default {
  ...base,
  testDir: "./tests/live-api",
  outputDir: "./test-results-live-api",
  webServer: undefined,
  reporter: [["list"]],
  use: { ...base.use, baseURL: "http://localhost:8110" },
};
