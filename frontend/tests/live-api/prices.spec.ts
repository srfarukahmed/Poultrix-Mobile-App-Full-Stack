import { test, expect } from "@playwright/test";

test("authenticated market UI requests selected date and basis, clears stale selections, and handles missing source", async ({
  page,
}) => {
  await page.addInitScript(() => {
    (globalThis as any).__POULTRIX_TEST_CONFIG__ = {
      mode: "api",
      apiUrl: "http://localhost:5120/api/v1",
    };
  });
  let requested = "";
  let authorized = false;
  await page.route("**/api/v1/market-prices?**", async (route) => {
    const req = route.request(),
      url = new URL(req.url());
    requested = req.url();
    authorized = /^Bearer /.test(req.headers().authorization || "");
    const saved = url.searchParams.get("market") === "262";
    if (url.searchParams.get("market") === "615") {
      await route.fulfill({
        status: 503,
        json: { error: { code: "PRICE_SOURCE_UNAVAILABLE" } },
      });
      return;
    }
    await route.fulfill({
      json: {
        date: saved ? "2025-01-14" : url.searchParams.get("date"),
        basis: url.searchParams.get("basis"),
        market: saved
          ? {
              id: "262",
              name: "Mirpur 1 Number Bazar",
              nameBn: "মিরপুর ১ নম্বর বাজার",
            }
          : { id: "263", name: "Karwan Bazar", nameBn: "কারওয়ান বাজার" },
        fetchedAt: "2026-11-16T07:00:00Z",
        stale: saved,
        sourceId: "dam",
        availability: saved ? "source_unavailable" : "fresh",
        status: "published",
        prices: [
          {
            commodity: "Farm-raised Hen",
            group: "Meat",
            unit: "Kg",
            minimum: 162,
            maximum: 167,
          },
        ],
      },
    });
  });
  await page.goto("/");
  await page.getByRole("button", { name: "Log in", exact: true }).click();
  await page
    .getByRole("textbox", { name: "Email address", exact: true })
    .fill("faruk@seller.com");
  await page
    .getByRole("textbox", { name: "Password", exact: true })
    .fill("Poultrix123!");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(
    page.getByText("Server workspace", { exact: true }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Market prices", exact: true })
    .click();
  await expect(
    page.getByText("Farm-raised Hen", { exact: true }),
  ).toBeVisible();
  expect(authorized).toBe(true);
  await page
    .getByRole("textbox", { name: "Report date (YYYY-MM-DD)", exact: true })
    .fill("2025-01-15");
  await expect(page.getByText("Farm-raised Hen", { exact: true })).toHaveCount(
    0,
  );
  await page.getByRole("button", { name: "Wholesale", exact: true }).click();
  await page
    .getByRole("button", { name: "Load official prices", exact: true })
    .click();
  await expect(
    page.getByText("Historical report · not today’s price", { exact: true }),
  ).toBeVisible();
  expect(requested).toContain("date=2025-01-15");
  expect(requested).toContain("basis=wholesale");
  await page.getByRole("button", { name: "New Market", exact: true }).click();
  await page
    .getByRole("button", { name: "Load official prices", exact: true })
    .click();
  await expect(page.getByRole("alert")).toContainText(
    "Official prices are unavailable",
  );
  await expect(page.getByText("Farm-raised Hen", { exact: true })).toHaveCount(
    0,
  );
  await page.getByRole("button", { name: "Mirpur 1 Number Bazar", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Wholesale", exact: true }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Load official prices", exact: true })
    .click();
  await expect(
    page.getByText("Mirpur 1 Number Bazar", { exact: true }),
  ).toHaveCount(2);
  await expect(
    page.getByText("Saved report · source currently unavailable", {
      exact: true,
    }),
  ).toBeVisible();
  expect(requested).toContain("source=dam");
  expect(requested).toContain("market=262");
  expect(requested).toContain("basis=wholesale");
});
