import { test, expect } from "@playwright/test";
import { translate } from "../../src/shared/i18n/translation";
const mockWeather = (timezone = "Asia/Dhaka") => ({
  timezone,
  current: {
    temperature_2m: 27.4,
    relative_humidity_2m: 64,
    weather_code: 2,
    time: "2026-11-12T19:30",
  },
});
test.beforeEach(async ({ page }) => {
  await page.route("https://api.open-meteo.com/**", (route) =>
    route.fulfill({ json: mockWeather() }),
  );
});
async function farmer(page: any) {
  await page.goto("/");
  await page.getByRole("button", { name: /^(Try demo|নমুনা দেখুন)$/ }).click();
  await page.getByRole("button", { name: "Farmer", exact: true }).click();
  await expect(page.getByTestId("weather-panel")).toBeVisible();
}
test("live clock advances and location changes request weather for selected coordinates", async ({
  page,
}) => {
  await page.clock.install({ time: new Date("2026-11-12T13:30:00Z") });
  await farmer(page);
  await expect(page.getByTestId("temperature")).toContainText("27.4");
  await expect(page.getByTestId("live-clock")).toContainText("07:30:");
  const before = await page.getByTestId("live-clock").textContent();
  await page.clock.fastForward(1000);
  await expect(page.getByTestId("live-clock")).not.toHaveText(before!);
  await page
    .getByRole("button", { name: "Change location", exact: true })
    .click();
  const request = page.waitForRequest((r) =>
    r.url().includes("latitude=25.7439"),
  );
  await page.getByRole("button", { name: "Rangpur", exact: true }).click();
  await request;
  await expect(
    page.getByText("Selected location · Rangpur", { exact: true }),
  ).toBeVisible();
});
test("Bengali and English interfaces stay separate across navigation, forms and reload", async ({
  page,
}) => {
  await farmer(page);
  await page
    .getByRole("button", { name: "Change navigation language", exact: true })
    .click();
  await expect(page.getByText("পোল্ট্রিক্স.", { exact: true })).toBeVisible();
  let text = await page.locator("body").innerText();
  expect(text.replace(/\b(?:AM|PM)\b/g, "").match(/[A-Za-z]+/g)).toBeNull();
  for (const label of [
    "Farms",
    "Sheds",
    "Batches",
    "Daily logs",
    "Feed inventory",
    "Medicine",
    "Treatment records",
    "Egg production",
    "Finance",
    "Tasks",
  ]) {
    await page
      .getByRole("button", { name: translate("My farm", "bn"), exact: true })
      .click();
    await page.getByText(translate(label, "bn"), { exact: true }).click();
    if (label === "Batches") continue;
    await page
      .getByRole("button", {
        name: translate(
          label === "Daily logs" ? "Add daily record" : "Add record",
          "bn",
        ),
        exact: true,
      })
      .click();
    text = await page.locator("body").innerText();
    expect(
      text.replace(/\b(?:AM|PM)\b/g, "").match(/[A-Za-z]+/g),
      label,
    ).toBeNull();
    await page
      .getByRole("button", { name: translate("Close form", "bn"), exact: true })
      .click();
  }
  await page.reload();
  await page.getByRole("button", { name: /^(Try demo|নমুনা দেখুন)$/ }).click();
  await page
    .getByRole("button", { name: translate("Farmer", "bn"), exact: true })
    .click();
  await expect(
    page.getByText("প্রদর্শনী কর্মক্ষেত্র", { exact: true }),
  ).toBeVisible();
  await page
    .getByRole("button", {
      name: translate("Change navigation language", "bn"),
      exact: true,
    })
    .click();
  text = await page.locator("body").innerText();
  expect(text.match(/[\u0980-\u09FF]/g)).toBeNull();
  await page.screenshot({
    path: "../sdk58-english-desktop.png",
    fullPage: true,
  });
});
test("unavailable weather is shown as unavailable without a fabricated temperature", async ({
  page,
}) => {
  await page.unroute("https://api.open-meteo.com/**");
  await page.route("https://api.open-meteo.com/**", (route) => route.abort());
  await farmer(page);
  await expect(
    page.getByText("Weather is unavailable. Try again later.", { exact: true }),
  ).toBeVisible();
  await expect(page.getByTestId("temperature")).toHaveText("—°C");
  await expect(page.getByTestId("live-clock")).not.toBeEmpty();
});
test("device coordinates determine the displayed timezone after explicit permission", async ({
  page,
  context,
}) => {
  await context.grantPermissions(["geolocation"]);
  await context.setGeolocation({ latitude: 40.7128, longitude: -74.006 });
  await page.unroute("https://api.open-meteo.com/**");
  await page.route("https://api.open-meteo.com/**", (route) =>
    route.fulfill({
      json: mockWeather(
        route.request().url().includes("latitude=40.7128")
          ? "America/New_York"
          : "Asia/Dhaka",
      ),
    }),
  );
  await farmer(page);
  await page
    .getByRole("button", { name: "Change location", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Use device location", exact: true })
    .click();
  await expect(
    page.getByText("Current location · Current location", { exact: true }),
  ).toBeVisible();
  const expected = new Intl.DateTimeFormat("en-GB", {
    timeZone: "America/New_York",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  })
    .format(new Date())
    .split(" ")[0];
  await expect(page.getByTestId("live-clock")).toContainText(expected);
});
