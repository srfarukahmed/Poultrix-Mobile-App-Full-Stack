import { test, expect } from "@playwright/test";
test("Bengali quantity entry saves canonical numeric data for the backend", async ({
  page,
}) => {
  await page.route("https://api.open-meteo.com/**", (r) =>
    r.fulfill({
      json: {
        timezone: "Asia/Dhaka",
        current: {
          temperature_2m: 27,
          relative_humidity_2m: 60,
          weather_code: 0,
          time: "2026-11-12T20:00",
        },
      },
    }),
  );
  await page.goto("/");
  await page.getByRole("button", { name: /^(Try demo|নমুনা দেখুন)$/ }).click();
  await page.getByRole("button", { name: "Farmer", exact: true }).click();
  await page
    .getByRole("button", { name: "Change navigation language", exact: true })
    .click();
  await page.getByRole("button", { name: "আমার খামার", exact: true }).click();
  await page.getByText("শেড", { exact: true }).click();
  await page
    .getByRole("button", { name: "রেকর্ড যোগ করুন", exact: true })
    .click();
  await page
    .getByRole("textbox", { name: "শেডের নাম", exact: true })
    .fill("নতুন শেড");
  await page
    .getByRole("button", { name: "গ্রিনফিল্ড পোল্ট্রি", exact: true })
    .click();
  const capacity = page.getByRole("textbox", {
    name: "ধারণক্ষমতা (পাখি)",
    exact: true,
  });
  await capacity.fill("৫০০");
  await expect(capacity).toHaveValue("৫০০");
  await page
    .getByRole("button", { name: "রেকর্ড সংরক্ষণ করুন", exact: true })
    .click();
  await expect(page.getByText("নতুন শেড", { exact: true })).toBeVisible();
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          JSON.parse(
            localStorage.getItem("poultrix.frontend.v1") || "{}",
          ).sheds?.find((x: { name: string }) => x.name === "নতুন শেড")
            ?.capacity,
      ),
    )
    .toBe(500);
});
