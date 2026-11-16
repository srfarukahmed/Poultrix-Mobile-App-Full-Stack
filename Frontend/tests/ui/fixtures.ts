import { test as base, expect } from "@playwright/test";
// These cases exercise the offline demo. Live-server tests have their own API fixture.
export const test = base.extend({
  page: async ({ page }, use) => {
    await page.addInitScript(() => {
      (globalThis as any).__POULTRIX_TEST_CONFIG__ = {
        mode: "demo",
        apiUrl: "",
      };
    });
    await use(page);
  },
});
export { expect };
