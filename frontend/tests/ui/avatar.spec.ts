import { test, expect } from "@playwright/test";
import { initialState } from "../../src/domain";

for (const role of ["Farmer", "Seller", "Buyer", "Admin"] as const) {
  test(`${role} saved profile upload updates the top avatar on mobile, desktop and the next login`, async ({ page }) => {
    let state = { ...initialState(), revision: "r1" };
    const user = () => state.users.find(u => u.role === role)!;
    const photo = "https://avatar-test.invalid/api/v1/media/00000000-0000-4000-8000-000000000001?expires=4102444800";
    const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aCZYAAAAASUVORK5CYII=", "base64");
    await page.setViewportSize({ width: 390, height: 844 });
    await page.addInitScript(() => {
      (globalThis as any).__POULTRIX_TEST_CONFIG__ = { mode: "api", apiUrl: "https://avatar-test.invalid/api/v1" };
    });
    await page.route("https://avatar-test.invalid/**", async route => {
      const path = new URL(route.request().url()).pathname;
      if (path.includes("/media/")) return route.fulfill({ contentType: "image/png", body: png });
      if (path.endsWith("/media")) return route.fulfill({ json: { url: photo } });
      if (path.endsWith("/health")) return route.fulfill({ json: { status: "ok", service: "poultrix-api" } });
      if (path.endsWith("/auth/providers")) return route.fulfill({ json: { google: { enabled: false } } });
      if (path.endsWith("/auth/login")) return route.fulfill({ json: { user: user(), workspace: state, accessToken: "sample-access", refreshToken: "x".repeat(64) } });
      if (path.endsWith("/workspace/commands")) {
        for (const patch of route.request().postDataJSON().changes) {
          if (patch.collection === "users") state.users = state.users.map(u => u.id === patch.id ? { ...u, ...patch.data } : u);
        }
        state.revision = "r2";
        return route.fulfill({ json: state });
      }
      if (path.endsWith("/workspace")) return route.fulfill({ json: state });
      return route.fulfill({ status: 401, json: { error: { code: "UNAUTHENTICATED", message: "Sign in" } } });
    });
    async function login() {
      await page.goto("/");
      await page.getByRole("button", { name: "Log in", exact: true }).click();
      await page.getByRole("textbox", { name: "Email address", exact: true }).fill(user().email);
      await page.getByRole("textbox", { name: "Password", exact: true }).fill("Poultrix123!");
      await page.getByRole("button", { name: "Sign in", exact: true }).click();
      await expect(page.getByRole("button", { name: "Open profile", exact: true })).toBeVisible();
    }
    const header = page.getByRole("button", { name: "Open profile", exact: true });
    const avatar = header.locator("img");
    await login();
    await expect(avatar).toHaveCount(0);
    await header.click();
    const chooser = page.waitForEvent("filechooser");
    await page.getByRole("button", { name: "Change profile photo", exact: true }).click();
    await (await chooser).setFiles({ name: "profile.png", mimeType: "image/png", buffer: png });
    await expect(page.getByRole("button", { name: "Change profile photo", exact: true }).locator("img")).toHaveAttribute("src", photo);
    await expect(avatar).toHaveCount(0);
    await page.getByRole("button", { name: "Save profile", exact: true }).click();
    await expect(avatar).toHaveAttribute("src", photo);
    await expect.poll(() => avatar.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0)).toBe(true);
    await page.setViewportSize({ width: 1440, height: 1000 });
    await expect(avatar).toHaveAttribute("src", photo);
    await expect.poll(() => avatar.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0)).toBe(true);
    await page.reload();
    await login();
    await expect(avatar).toHaveAttribute("src", photo);
  });
}
