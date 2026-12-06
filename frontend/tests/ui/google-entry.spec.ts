import { test, expect, type Page } from "@playwright/test";

async function setupGoogle(page: Page) {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(() => {
    (globalThis as any).__POULTRIX_TEST_CONFIG__ = {
      mode: "api",
      apiUrl: "https://poultrix-test.invalid/api/v1",
    };
  });
  await page.route("https://poultrix-test.invalid/**", async (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path.endsWith("/health"))
      return route.fulfill({ json: { status: "ok", service: "poultrix-api" } });
    if (path.endsWith("/auth/providers"))
      return route.fulfill({
        json: {
          google: {
            enabled: true,
            clientId: "test-public.apps.googleusercontent.com",
          },
        },
      });
    if (path.endsWith("/auth/google/challenge"))
      return route.fulfill({
        json: {
          nonce: "a".repeat(64),
          challengeId: "00000000-0000-4000-8000-000000000001",
        },
      });
    if (path.endsWith("/auth/google"))
      return route.fulfill({
        status: 401,
        json: {
          error: {
            code: "INVALID_GOOGLE_TOKEN",
            message: "Test identity received without password",
          },
        },
      });
    return route.fulfill({
      status: 401,
      json: {
        error: { code: "UNAUTHENTICATED", message: "Sign in to continue." },
      },
    });
  });
  await page.route("https://accounts.google.com/gsi/client", (route) =>
    route.fulfill({
      contentType: "application/javascript",
      body: `window.google={accounts:{id:{initialize:function(o){this.options=o},renderButton:function(el){var b=document.createElement('button');b.textContent='Continue with Google';b.onclick=()=>this.options.callback({credential:'test-token-'+ 'x'.repeat(120)});el.replaceChildren(b)},cancel:function(){}}}};`,
    }),
  );
}
test("landing Google sign-in works without visiting a password form", async ({
  page,
}) => {
  await setupGoogle(page);
  await page.goto("/");
  const google = page.getByRole("button", {
    name: "Continue with Google",
    exact: true,
  });
  await expect(google).toBeEnabled();
  const sent = page.waitForRequest((r) => r.url().endsWith("/auth/google"));
  await google.click();
  const payload = (await sent).postDataJSON();
  expect(payload.idToken).toContain("test-token");
  expect(payload).not.toHaveProperty("password");
  expect(payload).not.toHaveProperty("role");
  await expect(page.getByRole("alert")).toHaveText(
    "Google sign-in could not be verified.",
  );
});
test("registration shows Google above the empty form and submits selected role without password", async ({
  page,
}) => {
  await setupGoogle(page);
  await page.goto("/");
  await page
    .getByRole("button", { name: "Create account", exact: true })
    .click();
  const google = page.getByRole("button", {
    name: "Continue with Google",
    exact: true,
  });
  await expect(google).toBeEnabled();
  expect((await google.boundingBox())!.y).toBeLessThan(
    (await page
      .getByRole("textbox", { name: "Full name", exact: true })
      .boundingBox())!.y,
  );
  await page.getByRole("button", { name: "Seller", exact: true }).click();
  const sent = page.waitForRequest((r) => r.url().endsWith("/auth/google"));
  await google.click();
  const payload = (await sent).postDataJSON();
  expect(payload.role).toBe("Seller");
  expect(payload).not.toHaveProperty("password");
  await expect(
    page.getByText("Password is required.", { exact: true }),
  ).toHaveCount(0);
});
test("first-time Google users choose a role without a manual account form", async ({
  page,
}) => {
  await setupGoogle(page);
  let calls = 0;
  await page.route("**/auth/google", (route) => {
    calls++;
    return route.fulfill({
      status: calls === 1 ? 422 : 401,
      json: {
        error: {
          code: calls === 1 ? "GOOGLE_ROLE_REQUIRED" : "INVALID_GOOGLE_TOKEN",
          message: calls === 1 ? "Choose a role" : "Test role received",
        },
      },
    });
  });
  await page.goto("/");
  await page
    .getByRole("button", { name: "Continue with Google", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Choose account type" }),
  ).toBeVisible();
  await expect(page.getByRole("textbox")).toHaveCount(0);
  await page.getByRole("button", { name: "Buyer", exact: true }).click();
  const sent = page.waitForRequest((r) => r.url().endsWith("/auth/google"));
  await page
    .getByRole("button", { name: "Continue with Google", exact: true })
    .click();
  expect((await sent).postDataJSON().role).toBe("Buyer");
  await expect(page.getByRole("alert")).toHaveText(
    "Google sign-in could not be verified.",
  );
});
