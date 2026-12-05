import { test, expect } from "./fixtures";
import { readFile } from "node:fs/promises";
import { initialState } from "../../src/domain";
test.beforeEach(async ({ page }) => {
  await page.route("https://api.open-meteo.com/**", (route) =>
    route.fulfill({
      json: {
        timezone: "Asia/Dhaka",
        current: {
          temperature_2m: 27.4,
          relative_humidity_2m: 64,
          weather_code: 2,
          time: "2026-11-12T19:30",
        },
      },
    }),
  );
});
async function farmer(page: any) {
  await page.goto("/");
  await page.getByRole("button", { name: "Try demo", exact: true }).click();
  await page.getByRole("button", { name: "Farmer", exact: true }).click();
}
test("system Back/Forward restores the immediate page and search without workspace navigation buttons", async ({
  page,
}) => {
  await farmer(page);
  await expect(
    page.getByRole("button", { name: "Back", exact: true }),
  ).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Next", exact: true }),
  ).toHaveCount(0);
  await page.getByRole("button", { name: "My farm", exact: true }).click();
  await page.getByText("Farms", { exact: true }).click();
  await page
    .getByRole("textbox", { name: "Search records", exact: true })
    .fill("Greenfield");
  await page.getByRole("button", { name: "Open profile", exact: true }).click();
  await page.goBack();
  await expect(
    page.getByRole("textbox", { name: "Search records", exact: true }),
  ).toHaveValue("Greenfield");
  await page.goBack();
  await expect(
    page.getByRole("textbox", { name: "Search records", exact: true }),
  ).toHaveCount(0);
  await page.goForward();
  await expect(
    page.getByRole("textbox", { name: "Search records", exact: true }),
  ).toHaveValue("Greenfield");
});
test("active dashboard includes profit/loss, removes create-task/log actions, and opens the full batch summary", async ({
  page,
}) => {
  const db = initialState();
  db.batches[1].status = "Closed";
  db.logs.push({
    id: "l1",
    owner: "farmer",
    batchId: "batch1",
    feedId: "feed1",
    feed: 0.5,
    mortality: 2,
    date: "2026-11-12",
    feedUnit: "bag",
  });
  db.finance.push({
    id: "f1",
    owner: "farmer",
    batchId: "batch1",
    kind: "Revenue",
    amount: 5000,
    paid: 5000,
  });
  await page.addInitScript(
    (data) =>
      localStorage.setItem("poultrix.frontend.v1", JSON.stringify(data)),
    db,
  );
  await page.clock.install({ time: new Date("2026-11-12T13:30:00Z") });
  await page.setViewportSize({ width: 390, height: 844 });
  await farmer(page);
  await expect(
    page.getByText("Good evening, Faruk Ahmed", { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Open live birds", exact: true }),
  ).toContainText("998");
  await expect(
    page.getByRole("button", {
      name: "Open active profit / loss",
      exact: true,
    }),
  ).toContainText("BDT -41,600");
  await expect(
    page.getByRole("button", { name: "Add daily record", exact: true }),
  ).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Add a task", exact: true }),
  ).toHaveCount(0);
  await page.getByText("Broiler • Cycle 04", { exact: true }).click();
  const dialog = page.getByRole("dialog");
  await expect(
    dialog.getByText("Batch financial summary", { exact: true }),
  ).toBeVisible();
  await expect(dialog.getByText("BDT 46,600", { exact: true })).toBeVisible();
  await expect(dialog.getByText("BDT 41,600", { exact: true })).toBeVisible();
  await page
    .getByRole("button", { name: "Close details", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Change navigation language", exact: true })
    .click();
  await expect(page.getByTestId("live-clock")).toContainText("PM");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    390,
  );
  await page.screenshot({
    path: "test-results/screens/Poultrix-Bag-Dashboard-Bangla.png",
  });
});
test("feed bags are required, kg is optional and five bags triggers low stock", async ({
  page,
}) => {
  await farmer(page);
  await page.getByRole("button", { name: "My farm", exact: true }).click();
  await page.getByText("Feed inventory", { exact: true }).click();
  await page.getByRole("button", { name: "Add record", exact: true }).click();
  await expect(
    page.getByRole("textbox", { name: "Received quantity (bag)", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("textbox", {
      name: "Received quantity (kg) · optional",
      exact: true,
    }),
  ).toBeVisible();
  await expect(
    page.getByRole("textbox", {
      name: "Low-stock threshold (kg)",
      exact: true,
    }),
  ).toHaveCount(0);
  await page.getByRole("button", { name: "Close form", exact: true }).click();
  await page.getByRole("button", { name: "My farm", exact: true }).click();
  await page.getByText("Daily logs", { exact: true }).click();
  await page
    .getByRole("button", { name: "Add daily record", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Broiler • Cycle 04", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Broiler grower", exact: true })
    .click();
  await page
    .getByRole("textbox", { name: "Feed consumed (bag)", exact: true })
    .fill("5");
  await page.getByRole("button", { name: "Save record", exact: true }).click();
  await page.getByRole("button", { name: "Dashboard", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Open low feed stock", exact: true }),
  ).toContainText("5 bags");
  await page
    .getByRole("button", { name: "Open low feed stock", exact: true })
    .click();
  await expect(
    page.getByText("5 bags available · BDT 32,000 received", { exact: true }),
  ).toBeVisible();
});
test("cleaning a shed excludes its batch from dashboard and active reports, while history stays available", async ({
  page,
}) => {
  await farmer(page);
  await page.getByRole("button", { name: "My farm", exact: true }).click();
  await page.getByText("Sheds", { exact: true }).click();
  await page.getByText("Broiler House A", { exact: true }).click();
  await page.getByRole("button", { name: "Edit record", exact: true }).click();
  await page.getByRole("button", { name: "Cleaning", exact: true }).click();
  await page.getByRole("button", { name: "Save record", exact: true }).click();
  await page.getByRole("button", { name: "Dashboard", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Open active batches", exact: true }),
  ).toContainText("1");
  await expect(
    page.getByText("Broiler • Cycle 04", { exact: true }),
  ).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Open active batch costs", exact: true }),
  ).toContainText("BDT 90,000");
  await page.getByRole("button", { name: "Reports", exact: true }).click();
  await expect(
    page.getByText("Broiler • Cycle 04", { exact: true }),
  ).toHaveCount(1);
  await page.getByRole("button", { name: "All batches", exact: true }).click();
  await expect(page.getByText("Paused", { exact: true })).toBeVisible();
});
test("PDF exports download actual files in English and Bengali; Profile has top and bottom Sign out", async ({
  page,
}) => {
  await farmer(page);
  await page.getByRole("button", { name: "Reports", exact: true }).click();
  const first = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export PDF", exact: true }).click();
  const download = await first;
  expect(download.suggestedFilename()).toMatch(/Poultrix-Farm-report.*\.pdf$/);
  const bytes = await readFile((await download.path())!);
  expect(bytes.subarray(0, 4).toString()).toBe("%PDF");
  expect(bytes.length).toBeGreaterThan(5000);
  await download.saveAs("test-results/screens/Poultrix-Bag-Report-English.pdf");
  await page
    .getByRole("button", { name: "Change navigation language", exact: true })
    .click();
  const bangla = page.waitForEvent("download");
  await page
    .getByRole("button", { name: "পিডিএফ রপ্তানি", exact: true })
    .click();
  const bn = await bangla;
  await bn.saveAs("test-results/screens/Poultrix-Bag-Report-Bangla.pdf");
  expect((await readFile((await bn.path())!)).subarray(0, 4).toString()).toBe(
    "%PDF",
  );
  await page
    .getByRole("button", { name: "ভাষা পরিবর্তন করুন", exact: true })
    .click();
  await page.getByRole("button", { name: "Open profile", exact: true }).click();
  const signs = page.getByRole("button", { name: "Sign out", exact: true });
  await expect(signs).toHaveCount(2);
  const top = await signs.first().boundingBox();
  expect(top!.y).toBeLessThan(260);
  await signs.first().click();
  await expect(page.getByTestId("landing-screen")).toBeVisible();
});
test("all Faruk demo emails retain the requested roles", async ({ page }) => {
  await page.goto("/");
  for (const [domain, role] of [
    ["user", "Farmer"],
    ["seller", "Seller"],
    ["buyer", "Buyer"],
    ["admin", "Admin"],
  ]) {
    await page.getByRole("button", { name: "Log in", exact: true }).click();
    await page
      .getByRole("textbox", { name: "Email address", exact: true })
      .fill(`faruk@${domain}.com`);
    await page
      .getByRole("textbox", { name: "Password", exact: true })
      .fill("Poultrix123!");
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    await expect(
      page
        .getByText(`${role.toUpperCase()} WORKSPACE`, { exact: true })
        .first(),
    ).toBeVisible();
    await page
      .getByRole("button", { name: "Open profile", exact: true })
      .click();
    await page
      .getByRole("button", { name: "Sign out", exact: true })
      .first()
      .click();
  }
});
