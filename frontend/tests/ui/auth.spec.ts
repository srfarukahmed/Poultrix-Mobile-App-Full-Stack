import { test, expect } from "./fixtures";

for (const size of [
  { width: 320, height: 568 },
  { width: 360, height: 640 },
  { width: 390, height: 844 },
  { width: 430, height: 932 },
]) {
  test(`landing fits ${size.width}×${size.height} in both languages`, async ({
    page,
  }) => {
    await page.setViewportSize(size);
    await page.goto("/");
    for (const language of ["en", "bn"]) {
      if (language === "bn")
        await page
          .getByRole("button", {
            name: "Change navigation language",
            exact: true,
          })
          .click();
      const login = page.getByRole("button", {
        name: language === "en" ? "Log in" : "প্রবেশ করুন",
        exact: true,
      });
      await expect(login).toBeVisible();
      await expect(page.getByRole("textbox")).toHaveCount(0);
      const bounds = await page.getByTestId("landing-screen").boundingBox();
      expect(bounds!.height).toBeLessThanOrEqual(size.height);
      for (const button of await page
        .getByTestId("landing-screen")
        .getByRole("button")
        .all()) {
        const box = await button.boundingBox();
        expect(box!.x).toBeGreaterThanOrEqual(0);
        expect(box!.x + box!.width).toBeLessThanOrEqual(size.width + 1);
        expect(box!.y + box!.height).toBeLessThanOrEqual(size.height + 1);
      }
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBeLessThanOrEqual(size.width);
      if (size.width === 390)
        await page.screenshot({
          path: `test-results/screens/Poultrix-Landing-${language}.png`,
        });
    }
  });
}
test("login and registration are separate, validate and preserve a new account", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page.getByRole("button", { name: "Log in", exact: true }).click();
  await expect(page.getByRole("textbox")).toHaveCount(2);
  await expect(
    page.getByText("Manage your farm.", { exact: true }),
  ).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Try demo", exact: true }),
  ).toHaveCount(0);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(
    page.getByText("Enter a valid email address.", { exact: true }),
  ).toBeVisible();
  await page.screenshot({ path: "test-results/screens/Poultrix-Login.png" });
  await page
    .getByRole("button", { name: "Create account", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Admin", exact: true }),
  ).toHaveCount(0);
  await page
    .getByRole("textbox", { name: "Full name", exact: true })
    .fill("New Farmer");
  await page
    .getByRole("textbox", { name: "Email address", exact: true })
    .fill("new@example.com");
  await page
    .getByRole("textbox", { name: "Password", exact: true })
    .fill("new-password");
  await page
    .getByRole("textbox", { name: "Confirm password", exact: true })
    .fill("mismatch");
  await page
    .getByRole("button", { name: "Create account", exact: true })
    .click();
  await expect(
    page.getByText("Passwords do not match.", { exact: true }),
  ).toBeVisible();
  await page
    .getByRole("textbox", { name: "Confirm password", exact: true })
    .fill("new-password");
  await page.screenshot({
    path: "test-results/screens/Poultrix-Registration.png",
    fullPage: true,
  });
  await page
    .getByRole("button", { name: "Create account", exact: true })
    .click();
  await expect(
    page.getByText("FARMER WORKSPACE", { exact: true }).first(),
  ).toBeVisible();
  await page.getByRole("button", { name: "Open profile", exact: true }).click();
  await page
    .getByRole("button", { name: "Sign out", exact: true })
    .first()
    .click();
  await expect(page.getByTestId("landing-screen")).toBeVisible();
  await page.getByRole("button", { name: "Log in", exact: true }).click();
  await page
    .getByRole("textbox", { name: "Email address", exact: true })
    .fill("new@example.com");
  await page
    .getByRole("textbox", { name: "Password", exact: true })
    .fill("new-password");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(
    page.getByText("FARMER WORKSPACE", { exact: true }).first(),
  ).toBeVisible();
});
