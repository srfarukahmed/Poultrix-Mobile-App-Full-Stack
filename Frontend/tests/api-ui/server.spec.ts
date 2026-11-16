import { test, expect } from "@playwright/test";
import { initialState } from "../../src/domain";
test("API mode uses server login, authenticated commands, refresh retry and server errors", async ({
  page,
}) => {
  await page.addInitScript(() => {
    (
      globalThis as typeof globalThis & { __POULTRIX_TEST_CONFIG__: unknown }
    ).__POULTRIX_TEST_CONFIG__ = {
      mode: "api",
      apiUrl: "https://poultrix.example/api/v1",
    };
  });
  const state = initialState();
  state.revision = "r1";
  state.users.forEach((u) => delete u.password);
  let reject = false,
    expire = false,
    refreshed = false,
    commandCount = 0,
    workspaceReads = 0;
  await page.route("https://api.open-meteo.com/**", (r) =>
    r.fulfill({
      json: {
        timezone: "Asia/Dhaka",
        current: {
          temperature_2m: 27,
          relative_humidity_2m: 65,
          weather_code: 0,
          time: "2026-11-12T19:30",
        },
      },
    }),
  );
  await page.route("https://poultrix.example/api/v1/**", async (route) => {
    const request = route.request(),
      path = new URL(request.url()).pathname,
      body = request.postDataJSON();
    if (path.endsWith("/workspace")) {
      expect(request.headers().authorization).toBe("Bearer token-one");
      workspaceReads++;
      return route.fulfill({ json: state });
    }
    if (path.endsWith("/auth/login")) {
      expect(body.email).toBe("owner@example.com");
      expect(body.password).toBe("server-password");
      return route.fulfill({
        json: {
          user: state.users[0],
          workspace: state,
          accessToken: "token-one",
          refreshToken: "refresh-one",
        },
      });
    }
    if (path.endsWith("/auth/refresh")) {
      expect(body.refreshToken).toBe("refresh-one");
      refreshed = true;
      return route.fulfill({
        json: {
          user: state.users[0],
          workspace: state,
          accessToken: "token-two",
          refreshToken: "refresh-two",
        },
      });
    }
    if (path.endsWith("/workspace/commands")) {
      commandCount++;
      if (expire && !refreshed)
        return route.fulfill({
          status: 401,
          json: { error: { code: "TOKEN_EXPIRED" } },
        });
      expect(request.headers().authorization).toBe(
        refreshed ? "Bearer token-two" : "Bearer token-one",
      );
      expect(body.revision).toBe(state.revision);
      expect(body.requestId).toBeTruthy();
      expect(JSON.stringify(body)).not.toContain("password");
      if (reject)
        return route.fulfill({
          status: 422,
          json: {
            error: {
              code: "VALIDATION",
              message: "Do not expose untranslated server text",
            },
          },
        });
      for (const change of body.changes) {
        const rows = state[change.collection];
        if (change.operation === "create") rows.unshift(change.data);
        else if (change.operation === "update") {
          const i = rows.findIndex((x: any) => x.id === change.id);
          rows[i] = change.data;
        } else
          state[change.collection] = rows.filter(
            (x: any) => x.id !== change.id,
          );
      }
      state.revision = "r" + commandCount;
      return route.fulfill({ json: state });
    }
    return route.fulfill({ json: state });
  });
  await page.goto("/");
  await page.getByRole("button", { name: "Log in", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Farmer", exact: true }),
  ).toHaveCount(0);
  await page
    .getByRole("textbox", { name: "Email address", exact: true })
    .fill("owner@example.com");
  await page
    .getByRole("textbox", { name: "Password", exact: true })
    .fill("server-password");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(
    page.getByText("Server workspace", { exact: true }).first(),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Refresh workspace", exact: true })
    .click();
  await expect.poll(() => workspaceReads).toBe(1);
  async function add(name: string) {
    await page.getByRole("button", { name: "My farm", exact: true }).click();
    await page.getByText("Farms", { exact: true }).click();
    await page.getByRole("button", { name: "Add record", exact: true }).click();
    for (const [label, value] of [
      ["Farm name", name],
      ["Location", "Dhaka"],
      ["Contact", "01712345678"],
    ])
      await page.getByRole("textbox", { name: label, exact: true }).fill(value);
    await page
      .getByRole("button", { name: "Save record", exact: true })
      .click();
  }
  expire = true;
  await add("Server approved farm");
  await expect(
    page.getByText("Server approved farm", { exact: true }),
  ).toBeVisible();
  expect(refreshed).toBeTruthy();
  expect(commandCount).toBe(2);
  reject = true;
  await add("Rejected farm");
  await expect(
    page.getByText("Check the submitted information.", { exact: true }),
  ).toBeVisible();
  await expect(page.getByText("Rejected farm", { exact: true })).toHaveCount(0);
  expect(
    await page.evaluate(() => localStorage.getItem("poultrix.frontend.v1")),
  ).toBeNull();
  expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toContain(
    "refresh-two",
  );
});
