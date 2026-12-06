import { test, expect } from "@playwright/test";
import { initialState } from "../../src/domain";

test("a delayed save dismisses its success toast; repeated success resets the timer and can be dismissed", async ({ page }) => {
  let state = { ...initialState(), revision: "r1" };
  let received = false;
  let release!: () => void;
  const gate = new Promise<void>(resolve => { release = resolve; });
  let mutations = 0;
  await page.addInitScript(() => {
    (globalThis as any).__POULTRIX_TEST_CONFIG__ = { mode: "api", apiUrl: "https://toast-test.invalid/api/v1" };
  });
  await page.route("https://toast-test.invalid/**", async route => {
    const path = new URL(route.request().url()).pathname;
    if (path.endsWith("/health")) return route.fulfill({ json: { status: "ok", service: "poultrix-api" } });
    if (path.endsWith("/auth/providers")) return route.fulfill({ json: { google: { enabled: false } } });
    if (path.endsWith("/auth/login")) return route.fulfill({ json: { user: state.users[0], workspace: state, accessToken: "sample-access", refreshToken: "x".repeat(64) } });
    if (path.endsWith("/workspace/commands")) {
      received = true;
      if (++mutations === 1) await gate;
      for (const patch of route.request().postDataJSON().changes) {
        if (patch.collection === "users") state.users = state.users.map(u => u.id === patch.id ? { ...u, ...patch.data } : u);
      }
      state.revision = `r${mutations + 1}`;
      return route.fulfill({ json: state });
    }
    if (path.endsWith("/workspace")) return route.fulfill({ json: state });
    return route.fulfill({ status: 401, json: { error: { code: "UNAUTHENTICATED", message: "Sign in" } } });
  });
  await page.goto("/");
  await page.getByRole("button", { name: "Log in", exact: true }).click();
  await page.getByRole("textbox", { name: "Email address", exact: true }).fill("faruk@user.com");
  await page.getByRole("textbox", { name: "Password", exact: true }).fill("Poultrix123!");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await page.getByRole("button", { name: "More", exact: true }).click();
  await page.getByRole("button", { name: "Settings & data", exact: true }).click();
  await page.clock.install();
  async function save() {
    await page.getByLabel("Enable in-app notifications", { exact: true }).click();
  }
  const success = page.getByRole("alert").filter({ hasText: "Changes saved" });
  await save();
  await expect.poll(() => received).toBe(true);
  await page.clock.fastForward(5000);
  release();
  await expect(success).toBeVisible();
  await page.clock.fastForward(4001);
  await expect(success).toHaveCount(0);
  await save();
  await expect(success).toBeVisible();
  await page.clock.fastForward(3000);
  await save();
  await expect.poll(() => mutations).toBe(3);
  await expect(page.getByLabel("Enable in-app notifications", { exact: true })).toBeEnabled();
  await page.clock.fastForward(1500);
  await expect(success).toBeVisible();
  await page.getByRole("button", { name: "Dismiss notification", exact: true }).click();
  await expect(success).toHaveCount(0);
});
