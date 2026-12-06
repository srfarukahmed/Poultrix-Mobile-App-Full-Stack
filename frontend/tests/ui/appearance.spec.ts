import { test, expect } from "./fixtures";
async function enter(page: any, role = "Farmer") {
  await page.goto("/");
  await page.getByRole("button", { name: /^(Try demo|নমুনা দেখুন)$/ }).click();
  await page.getByRole("button", { name: role, exact: true }).click();
  await expect(
    page.getByText(`${role.toUpperCase()} WORKSPACE`, { exact: true }).first(),
  ).toBeVisible();
}
test("capitalized brand, chicken logo, light/dark toggle and saved preference", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/");
  await expect(page.getByText("Poultrix", { exact: true })).toBeVisible();
  await expect(
    page.getByRole("img", { name: "Poultrix chicken logo" }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Switch to dark mode", exact: true })
    .click();
  await expect(page.getByTestId("poultrix-workspace")).toHaveCSS(
    "background-color",
    "rgb(12, 32, 39)",
  );
  await page.reload();
  await expect(
    page.getByRole("button", { name: "Switch to light mode", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: /^(Try demo|নমুনা দেখুন)$/ }).click();
  await page.getByRole("button", { name: "Farmer", exact: true }).click();
  await page.screenshot({
    path: "test-results/screens/poultrix-dark-desktop.png",
    fullPage: true,
  });
  await page.getByRole("button", { name: "Open profile", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Dark", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "Light", exact: true }).click();
  await expect(page.getByTestId("poultrix-workspace")).toHaveCSS(
    "background-color",
    "rgb(232, 243, 244)",
  );
  await page.getByRole("button", { name: "Dashboard", exact: true }).click();
  await page.screenshot({
    path: "test-results/screens/poultrix-light-desktop.png",
    fullPage: true,
  });
  expect(errors).toEqual([]);
});
test("farmer dashboard metric cards, headings and alerts open their features", async ({
  page,
}) => {
  await enter(page);
  for (const [label, heading] of [
    ["Open live birds", "Batches"],
    ["Open active batches", "Batches"],
    ["Open active batch costs", "Finance"],
    ["Open active batch revenue", "Reports"],
    ["Open your active flocks", "Batches"],
    ["Open today’s priorities", "Tasks"],
    ["Open missing daily records", "Daily logs"],
  ]) {
    await page.getByRole("button", { name: label, exact: true }).click();
    await expect(page.getByText(heading, { exact: true }).last()).toBeVisible();
    await page.getByRole("button", { name: "Dashboard", exact: true }).click();
  }
});

test("market prices has a dedicated mobile navigation tab without overflow", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await enter(page);
  const tab = page
    .getByTestId("bottom-navigation")
    .getByRole("button", { name: "Market prices", exact: true });
  await expect(tab).toBeVisible();
  await tab.click();
  await expect(
    page.getByText("Official market prices", { exact: true }),
  ).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
});
test("seller, buyer and admin dashboard summaries navigate within their role", async ({
  page,
}) => {
  for (const [role, links] of [
    [
      "Seller",
      [
        ["Open active products", "Products"],
        ["Open pending review", "Products"],
        ["Open new orders", "Orders"],
        ["Open delivered sales", "Orders"],
      ],
    ],
    [
      "Buyer",
      [
        ["Open active orders", "Orders"],
        ["Open completed purchases", "Orders"],
        ["Open saved products", "Marketplace"],
        ["Open total ordered", "Orders"],
      ],
    ],
    [
      "Admin",
      [
        ["Open platform users", "Users"],
        ["Open pending listings", "Reviews"],
        ["Open open complaints", "Complaints"],
        ["Open total orders", "Orders"],
        ["Open users by role", "Users"],
        ["Open administrative activity", "Settings"],
      ],
    ],
  ] as [string, string[][]][]) {
    await enter(page, role);
    for (const [label, heading] of links) {
      await page.getByRole("button", { name: label, exact: true }).click();
      await expect(
        page.getByText(heading, { exact: true }).last(),
      ).toBeVisible();
      await page
        .getByRole("button", { name: "Dashboard", exact: true })
        .click();
    }
    await page
      .getByRole("button", { name: "Open profile", exact: true })
      .click();
    await page
      .getByRole("button", { name: "Sign out", exact: true })
      .first()
      .click();
  }
});
test("mobile dark and light navigation, forms and dialogs remain themed", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await enter(page);
  await page
    .getByRole("button", { name: "Switch to dark mode", exact: true })
    .click();
  await page.screenshot({
    path: "test-results/screens/poultrix-dark-mobile.png",
    fullPage: true,
  });
  await page.getByRole("button", { name: "My farm", exact: true }).click();
  await page.getByText("Daily logs", { exact: true }).click();
  await page
    .getByRole("button", { name: "Add daily record", exact: true })
    .click();
  await expect(
    page.getByRole("textbox", {
      name: "Water (litres) · optional",
      exact: true,
    }),
  ).toHaveCSS("background-color", "rgb(20, 50, 59)");
  await page.screenshot({
    path: "test-results/screens/poultrix-dark-form.png",
    fullPage: true,
    animations: "disabled",
  });
  await page.getByRole("button", { name: "Close form", exact: true }).click();
  await page.getByRole("button", { name: "Dashboard", exact: true }).click();
  await page
    .getByRole("button", { name: "Open live birds", exact: true })
    .click();
  await expect(page.getByText("Batches", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Dashboard", exact: true }).click();
  await page
    .getByRole("button", { name: "Switch to light mode", exact: true })
    .click();
  await page.screenshot({
    path: "test-results/screens/poultrix-light-mobile.png",
    fullPage: true,
  });
  await page.setViewportSize({ width: 360, height: 800 });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBeTruthy();
});
