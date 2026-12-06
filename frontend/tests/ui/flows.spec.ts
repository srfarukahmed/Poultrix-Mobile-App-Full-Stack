import { test, expect } from "./fixtures";
const enter = async (page: any, role: string) => {
  await page.goto("/");
  await page.getByRole("button", { name: /^(Try demo|নমুনা দেখুন)$/ }).click();
  await page.getByRole("button", { name: role, exact: true }).click();
  await expect(
    page.getByText(`${role.toUpperCase()} WORKSPACE`, { exact: true }).first(),
  ).toBeVisible();
};
test("saving a product does not open its details or nest buttons", async ({
  page,
}) => {
  const invalid: string[] = [];
  page.on("console", (message) => {
    if (/Unexpected text node|cannot be a descendant/.test(message.text()))
      invalid.push(message.text());
  });
  await enter(page, "Buyer");
  await page.getByRole("button", { name: "Marketplace", exact: true }).click();
  const first = page
    .getByRole("button", { name: "Save product", exact: true })
    .first();
  await first.click();
  await expect(
    page.getByRole("button", { name: "Unsave product", exact: true }).first(),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Close details", exact: true }),
  ).toHaveCount(0);
  await page
    .getByRole("button", { name: "Unsave product", exact: true })
    .first()
    .click();
  expect(invalid).toEqual([]);
});

test("farmer daily record validates, saves, persists, and updates feed", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await enter(page, "Farmer");
  await page.screenshot({
    path: "test-results/screens/farmer-desktop.png",
    fullPage: true,
  });
  await page.getByRole("button", { name: "My farm", exact: true }).click();
  await page.getByText("Daily logs", { exact: true }).click();
  await page
    .getByRole("button", { name: "Add daily record", exact: true })
    .click();
  await page.getByRole("button", { name: "Save record", exact: true }).click();
  await expect(
    page.getByText("Batch is required.", { exact: true }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Broiler • Cycle 04", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Broiler grower", exact: true })
    .click();
  await page
    .getByRole("textbox", { name: "Feed consumed (bag)", exact: true })
    .fill("0.5");
  await page
    .getByRole("textbox", { name: "Mortality (birds)", exact: true })
    .fill("2");
  await page.getByRole("button", { name: "Save record", exact: true }).click();
  await page.getByRole("button", { name: "Dashboard", exact: true }).click();
  await expect(page.getByText("1,598", { exact: true })).toBeVisible();
  await page.getByText("Feed inventory", { exact: true }).click();
  await expect(
    page.getByText("9.5 bags available · BDT 32,000 received", { exact: true }),
  ).toBeVisible();
  await page.reload();
  await page.getByRole("button", { name: /^(Try demo|নমুনা দেখুন)$/ }).click();
  await page.getByRole("button", { name: "Farmer", exact: true }).click();
  await expect(page.getByText("1,598", { exact: true })).toBeVisible();
  expect(errors).toEqual([]);
});
test("farm CRUD and linked-record deletion protection", async ({ page }) => {
  await enter(page, "Farmer");
  await page.getByText("My farm", { exact: true }).click();
  await page.getByText("Farms", { exact: true }).click();
  await page.getByRole("button", { name: "Add record", exact: true }).click();
  await page
    .getByRole("textbox", { name: "Farm name", exact: true })
    .fill("Test farm");
  await page
    .getByRole("textbox", { name: "Location", exact: true })
    .fill("Dhaka");
  await page
    .getByRole("textbox", { name: "Contact", exact: true })
    .fill("01712345678");
  await page.getByRole("button", { name: "Save record", exact: true }).click();
  await page.getByText("Test farm", { exact: true }).click();
  await page.getByRole("button", { name: "Edit record", exact: true }).click();
  await page
    .getByRole("textbox", { name: "Farm name", exact: true })
    .fill("Updated farm");
  await page.getByRole("button", { name: "Save record", exact: true }).click();
  await page.getByText("Updated farm", { exact: true }).click();
  await page.getByRole("button", { name: "Delete", exact: true }).click();
  await page.getByRole("button", { name: "Confirm", exact: true }).click();
  await expect(page.getByText("Updated farm", { exact: true })).toHaveCount(0);
  await page.getByText("Greenfield Poultry", { exact: true }).click();
  await page.getByRole("button", { name: "Delete", exact: true }).click();
  await page.getByRole("button", { name: "Confirm", exact: true }).click();
  await expect(
    page.getByText(
      "Referenced records cannot be deleted. Archive or retain them.",
      { exact: true },
    ),
  ).toBeVisible();
});
test("buyer checkout creates order and seller cannot access farm navigation", async ({
  page,
}) => {
  await enter(page, "Buyer");
  await page.getByText("Marketplace", { exact: true }).click();
  await page.getByText("Farm fresh brown eggs", { exact: true }).click();
  await page.getByRole("button", { name: "Add to cart", exact: true }).click();
  await page.getByText("Cart", { exact: true }).click();
  await page.getByRole("button", { name: "Place orders", exact: true }).click();
  await expect(
    page.getByText("Farm fresh brown eggs", { exact: true }),
  ).toBeVisible();
  await page.getByText("Farm fresh brown eggs", { exact: true }).click();
  await expect(page.getByText("Placed", { exact: true }).first()).toBeVisible();
  await page
    .getByRole("button", { name: "Close details", exact: true })
    .click();
  await page.getByRole("button", { name: "Open profile", exact: true }).click();
  await page
    .getByRole("button", { name: "Sign out", exact: true })
    .first()
    .click();
  await page.getByRole("button", { name: /^(Try demo|নমুনা দেখুন)$/ }).click();
  await page.getByRole("button", { name: "Farmer", exact: true }).click();
  await page.getByText("More", { exact: true }).click();
  await page.getByText("Orders", { exact: true }).click();
  await page.getByText("Farm fresh brown eggs", { exact: true }).click();
  await page.getByRole("button", { name: "Accept order", exact: true }).click();
  await page.getByRole("button", { name: "Confirm", exact: true }).click();
  await expect(
    page.getByText("Accepted", { exact: true }).first(),
  ).toBeVisible();
  for (const name of [
    "Start preparation",
    "Mark dispatched",
    "Mark delivered",
  ]) {
    await page.getByRole("button", { name, exact: true }).click();
    await page.getByRole("button", { name: "Confirm", exact: true }).click();
  }
  await page
    .getByRole("textbox", {
      name: "Additional amount received (BDT)",
      exact: true,
    })
    .fill("100");
  await page
    .getByRole("textbox", {
      name: "Payment reference / receipt details",
      exact: true,
    })
    .fill("Demo cash receipt 01");
  await page
    .getByRole("button", { name: "Record payment", exact: true })
    .click();
  await page.getByRole("button", { name: "Confirm", exact: true }).click();
  await page.getByRole("button", { name: "Open profile", exact: true }).click();
  await page
    .getByRole("button", { name: "Sign out", exact: true })
    .first()
    .click();
  await page.getByRole("button", { name: /^(Try demo|নমুনা দেখুন)$/ }).click();
  await page.getByRole("button", { name: "Buyer", exact: true }).click();
  await page.getByText("Orders", { exact: true }).click();
  await page.getByText("Farm fresh brown eggs", { exact: true }).click();
  await page
    .getByRole("button", { name: "Confirm receipt & complete", exact: true })
    .click();
  await page.getByRole("button", { name: "Confirm", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Write review", exact: true }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Close details", exact: true })
    .click();
  await page.getByRole("button", { name: "Open profile", exact: true }).click();
  await page
    .getByRole("button", { name: "Sign out", exact: true })
    .first()
    .click();
  await page.getByRole("button", { name: /^(Try demo|নমুনা দেখুন)$/ }).click();
  await page.getByRole("button", { name: "Seller", exact: true }).click();
  await expect(page.getByText("My farm", { exact: true })).toHaveCount(0);
  await expect(page.getByText("Products", { exact: true })).toBeVisible();
});

test("admin publishes a source-attributed price and manages categories", async ({
  page,
}) => {
  await enter(page, "Admin");
  await page.getByText("Management", { exact: true }).click();
  await page
    .getByTestId("primary-navigation")
    .getByRole("button", { name: "Market prices", exact: true })
    .click();
  await page.getByRole("button", { name: "Add price", exact: true }).click();
  for (const [name, value] of [
    ["Product and grade", "Demo broiler quote"],
    ["Market / district", "Dhaka"],
    ["Unit / pack size", "kg"],
    ["Minimum price (BDT)", "170"],
    ["Maximum price (BDT)", "180"],
    ["Source name", "Test reference, not live data"],
    ["Source URL / reference", "Example report 01"],
  ])
    await page.getByRole("textbox", { name, exact: true }).fill(value);
  await page.getByRole("button", { name: "Published", exact: true }).click();
  await page.getByRole("button", { name: "Save record", exact: true }).click();
  await expect(
    page.getByText("Demo broiler quote", { exact: true }),
  ).toBeVisible();
  await page.getByText("Settings", { exact: true }).click();
  await page
    .getByRole("button", { name: "Manage categories", exact: true })
    .click();
  await page.getByRole("button", { name: "Add record", exact: true }).click();
  await page
    .getByRole("textbox", { name: "Category name", exact: true })
    .fill("Brooding supplies");
  await page.getByRole("button", { name: "Supplies", exact: true }).click();
  await page.getByRole("button", { name: "Save record", exact: true }).click();
  await expect(
    page.getByText("Brooding supplies", { exact: true }),
  ).toBeVisible();
});

test("farmer task, finance and profile forms save their records", async ({
  page,
}) => {
  await enter(page, "Farmer");
  await page.getByText("My farm", { exact: true }).click();
  await page.getByText("Finance", { exact: true }).click();
  await page.getByRole("button", { name: "Add record", exact: true }).click();
  await page
    .getByRole("textbox", { name: "Description", exact: true })
    .fill("Electricity November");
  await page
    .getByRole("button", { name: "Broiler • Cycle 04", exact: true })
    .click();
  await page
    .getByRole("textbox", { name: "Amount (BDT)", exact: true })
    .fill("2000");
  await page
    .getByRole("textbox", { name: "Amount paid (BDT)", exact: true })
    .fill("1000");
  await page.getByRole("button", { name: "Save record", exact: true }).click();
  await expect(
    page.getByText("Electricity November", { exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Open profile", exact: true }).click();
  await page.getByRole("button", { name: "Edit profile", exact: true }).click();
  await page
    .getByRole("textbox", { name: "Full name", exact: true })
    .fill("Arif Updated");
  await page.getByRole("button", { name: "Save profile", exact: true }).click();
  await expect(
    page.getByText("Arif Updated", { exact: true }).first(),
  ).toBeVisible();
});
test("admin moderation requires a reason and market prices have no fabricated data", async ({
  page,
}) => {
  await enter(page, "Admin");
  await page.getByText("Reviews", { exact: true }).click();
  await page.getByText("Broiler starter feed", { exact: true }).click();
  await page
    .getByRole("button", { name: "Approve & publish", exact: true })
    .click();
  await page.getByRole("button", { name: "Confirm", exact: true }).click();
  await expect(
    page.getByText("Please enter a reason.", { exact: true }),
  ).toBeVisible();
  await page
    .getByRole("textbox", { name: "Reason / decision details", exact: true })
    .fill("Reviewed sample listing information");
  await page.getByRole("button", { name: "Confirm", exact: true }).click();
  await expect(
    page.getByText("Listing queue is clear", { exact: true }),
  ).toBeVisible();
  await page.getByText("Management", { exact: true }).click();
  await page
    .getByTestId("primary-navigation")
    .getByRole("button", { name: "Market prices", exact: true })
    .click();
  await expect(
    page.getByText("No reference prices published", { exact: true }),
  ).toBeVisible();
});
test("mobile dashboards render without horizontal page overflow", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await enter(page, "Farmer");
  await page.screenshot({
    path: "test-results/screens/farmer-mobile.png",
    fullPage: true,
  });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBeTruthy();
  await page.getByRole("button", { name: "My farm", exact: true }).click();
  await expect(page.getByText("Daily logs", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "More", exact: true }).click();
  await page.getByText("Profile", { exact: true }).click();
  await page
    .getByRole("button", { name: "Sign out", exact: true })
    .first()
    .click();
  await page.getByRole("button", { name: /^(Try demo|নমুনা দেখুন)$/ }).click();
  await page.getByRole("button", { name: "Buyer", exact: true }).click();
  await page.getByRole("button", { name: "Marketplace", exact: true }).click();
  await page.getByText("Farm fresh brown eggs", { exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Add to cart", exact: true }),
  ).toBeVisible();
});
