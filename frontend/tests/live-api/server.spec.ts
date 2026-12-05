import { test, expect } from "@playwright/test";
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    (globalThis as any).__POULTRIX_TEST_CONFIG__ = {
      mode: "api",
      apiUrl: "http://localhost:5120/api/v1",
    };
  });
  await page.route("https://api.open-meteo.com/**", (r) =>
    r.fulfill({
      json: {
        timezone: "Asia/Dhaka",
        current: {
          temperature_2m: 27.4,
          relative_humidity_2m: 64,
          weather_code: 2,
          time: "2026-11-16T12:00",
        },
      },
    }),
  );
});
async function login(page: any, domain: string) {
  await page.goto("/");
  await page.getByRole("button", { name: "Log in", exact: true }).click();
  await page
    .getByRole("textbox", { name: "Email address", exact: true })
    .fill(`faruk@${domain}.com`);
  await page
    .getByRole("textbox", { name: "Password", exact: true })
    .fill("Poultrix123!");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(
    page.getByText("Server workspace", { exact: true }),
  ).toBeVisible();
}
test("existing React Native frontend saves a farm through the real Express API and MongoDB", async ({
  page,
  request,
}) => {
  const farmName = `MongoDB connected farm ${Date.now()}`;
  await login(page, "user");
  await expect(
    page.getByRole("button", { name: "Try demo", exact: true }),
  ).toHaveCount(0);
  await page.getByRole("button", { name: "My farm", exact: true }).click();
  await page.getByText("Farms", { exact: true }).click();
  await page.getByRole("button", { name: "Add record", exact: true }).click();
  await page
    .getByRole("textbox", { name: "Farm name", exact: true })
    .fill(farmName);
  await page
    .getByRole("textbox", { name: "Location", exact: true })
    .fill("Dhaka");
  await page
    .getByRole("textbox", { name: "Contact", exact: true })
    .fill("01712345678");
  await page.getByRole("button", { name: "Sonali", exact: true }).click();
  await page.getByRole("button", { name: "Save record", exact: true }).click();
  await expect(page.getByText(farmName, { exact: true })).toBeVisible();
  const result = await request.post("http://localhost:5120/api/v1/auth/login", {
    data: { email: "faruk@user.com", password: "Poultrix123!" },
  });
  expect(result.status()).toBe(200);
  expect(
    (await result.json()).workspace.farms.some((f: any) => f.name === farmName),
  ).toBe(true);
  expect(
    await page.evaluate(() => Object.values(localStorage).join(" ")),
  ).not.toContain(farmName);
});
test("buyer checks out from the real marketplace without exposing private farm records", async ({
  page,
  request,
}) => {
  const before = await request.post("http://localhost:5120/api/v1/auth/login", {
    data: { email: "faruk@buyer.com", password: "Poultrix123!" },
  });
  const previousOrderCount = (await before.json()).workspace.orders.length;
  await login(page, "buyer");
  await page.getByRole("button", { name: "Marketplace", exact: true }).click();
  await page.getByText("Automatic poultry drinker", { exact: true }).click();
  await page.getByRole("button", { name: "Add to cart", exact: true }).click();
  await page.getByRole("button", { name: "Cart", exact: true }).click();
  const checkout = page.waitForResponse(r=>r.url().endsWith("/workspace/commands") && r.request().method()==="POST" && r.request().postDataJSON()?.changes?.some((p:any)=>p.collection==="orders" && p.operation==="create"));
  await page.getByRole("button", { name: "Place orders", exact: true }).click();
  expect((await checkout).status()).toBe(200);
  await expect(
    page.getByText("Automatic poultry drinker", { exact: true }).first(),
  ).toBeVisible();
  const session = await request.post(
    "http://localhost:5120/api/v1/auth/login",
    { data: { email: "faruk@buyer.com", password: "Poultrix123!" } },
  );
  const body = await session.json();
  expect(body.workspace.orders.length).toBe(previousOrderCount + 1);
  expect(body.workspace.farms).toEqual([]);
  expect(body.workspace.orders[0].total).toBe(350);
});

test("registration, password change and a delayed logout preserve the next real server login", async ({
  page,
  request,
}) => {
  const email = `live-${Date.now()}@example.com`;
  await page.goto("/");
  await page
    .getByRole("button", { name: "Create account", exact: true })
    .click();
  await page
    .getByRole("textbox", { name: "Full name", exact: true })
    .fill("Live Backend Farmer");
  await page
    .getByRole("textbox", { name: "Email address", exact: true })
    .fill(email);
  await page
    .getByRole("textbox", { name: "Password", exact: true })
    .fill("OriginalPassword123!");
  await page
    .getByRole("textbox", { name: "Confirm password", exact: true })
    .fill("OriginalPassword123!");
  await page
    .getByRole("button", { name: "Create account", exact: true })
    .click();
  await expect(
    page.getByText("Server workspace", { exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Open profile", exact: true }).click();
  await page.getByRole("button", { name: "Change password", exact: true }).click();
  await page
    .getByRole("textbox", { name: "Current password", exact: true })
    .fill("OriginalPassword123!");
  await page
    .getByRole("textbox", { name: "New password", exact: true })
    .fill("UpdatedPassword123!");
  await page
    .getByRole("button", { name: "Update password", exact: true })
    .click();
  await expect(page.getByTestId("landing-screen")).toBeVisible();
  expect(
    (
      await request.post("http://localhost:5120/api/v1/auth/login", {
        data: { email, password: "OriginalPassword123!" },
      })
    ).status(),
  ).toBe(401);
  const signIn = async () => {
    await page.getByRole("button", { name: "Log in", exact: true }).click();
    await page
      .getByRole("textbox", { name: "Email address", exact: true })
      .fill(email);
    await page
      .getByRole("textbox", { name: "Password", exact: true })
      .fill("UpdatedPassword123!");
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    await expect(
      page.getByText("Server workspace", { exact: true }),
    ).toBeVisible();
  };
  await signIn();
  let release = () => {},
    started = () => {};
  const gate = new Promise<void>((resolve) => {
      release = resolve;
    }),
    began = new Promise<void>((resolve) => {
      started = resolve;
    });
  await page.route("**/api/v1/auth/logout", async (route) => {
    started();
    await gate;
    await route.continue();
  });
  try {
    await page
      .getByRole("button", { name: "Open profile", exact: true })
      .click();
    await page
      .getByRole("button", { name: "Sign out", exact: true })
      .first()
      .click();
    await began;
    await signIn();
    const finished = page.waitForResponse((response) =>
      response.url().endsWith("/auth/logout"),
    );
    release();
    await finished;
    const refreshed = page.waitForResponse((response) =>
      response.url().endsWith("/workspace"),
    );
    await page
      .getByRole("button", { name: "Refresh workspace", exact: true })
      .click();
    expect((await refreshed).status()).toBe(200);
    await expect(
      page.getByText("Server workspace", { exact: true }),
    ).toBeVisible();
  } finally {
    release();
  }
});

test("image picker normalizes uploads, saves GridFS photo, and reloads visible profile image",async({page})=>{
 await login(page,"user");await page.getByRole("button",{name:"Open profile",exact:true}).click();
 const chooser=page.waitForEvent("filechooser");await page.getByRole("button",{name:"Change profile photo",exact:true}).click();
 await (await chooser).setFiles({name:"camera-image.png",mimeType:"image/png",buffer:Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aCZYAAAAASUVORK5CYII=","base64")});
 await expect(page.locator('img[src*="/api/v1/media/"]').first()).toBeVisible();
 await page.getByRole("button",{name:"Save profile",exact:true}).click();
 await expect(page.getByRole("textbox",{name:"Full name",exact:true})).toHaveCount(0);
 await page.getByRole("button",{name:"Dashboard",exact:true}).click();
 await page.getByRole("button",{name:"Refresh workspace",exact:true}).click();
 await page.getByRole("button",{name:"Open profile",exact:true}).click();
 const image=page.locator('img[src*="/api/v1/media/"]').first();await expect(image).toBeVisible();
 await expect.poll(()=>image.evaluate((el:HTMLImageElement)=>el.complete&&el.naturalWidth>0)).toBe(true);
});
test("failed profile save preserves editable values and displays server error",async({page})=>{
 await login(page,"seller");await page.getByRole("button",{name:"Open profile",exact:true}).click();await page.getByRole("button",{name:"Edit profile",exact:true}).click();
 await page.getByRole("textbox",{name:"Full name",exact:true}).fill("Retain this draft");
 await page.route("**/workspace/commands",route=>route.fulfill({status:503,json:{error:{code:"TEST_DOWN"}}}));
 await page.getByRole("button",{name:"Save profile",exact:true}).click();
 await expect(page.getByRole("textbox",{name:"Full name",exact:true})).toHaveValue("Retain this draft");
 await expect(page.getByText("The server could not complete this request.",{exact:true}).first()).toBeVisible();
});

test("configured Google web button fits the smallest phone screen",async({page})=>{
 await page.setViewportSize({width:320,height:568});
 await page.route("**/auth/providers",route=>route.fulfill({json:{google:{enabled:true,clientId:"test.apps.googleusercontent.com"}}}));
 await page.route("**/auth/google/challenge",route=>route.fulfill({json:{nonce:"a".repeat(64),challengeId:"11111111-1111-4111-8111-111111111111"}}));
 await page.route("https://accounts.google.com/gsi/client",route=>route.fulfill({contentType:"application/javascript",body:'window.google={accounts:{id:{initialize:function(){},renderButton:function(el,opts){var b=document.createElement("button");b.textContent="Continue with Google";b.style.width=opts.width+"px";el.appendChild(b);},cancel:function(){}}}};'}));
 await page.goto("/");await page.getByRole("button",{name:"Log in",exact:true}).click();
 await expect(page.getByRole("button",{name:"Continue with Google",exact:true})).toBeVisible();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
});
