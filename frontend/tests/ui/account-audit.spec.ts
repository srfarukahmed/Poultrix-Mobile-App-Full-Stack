import {test,expect} from "./fixtures";
test("mobile profile has visible sign out, safe editing and no horizontal overflow",async({page})=>{
 await page.setViewportSize({width:390,height:844});
 await page.goto("/");await page.getByRole("button",{name:"Try demo",exact:true}).click();await page.getByRole("button",{name:"Farmer",exact:true}).click();
 await page.getByRole("button",{name:"Open profile",exact:true}).click();
 await expect(page.getByRole("button",{name:"Sign out",exact:true}).first()).toBeInViewport();
 await expect(page.getByRole("textbox",{name:"Full name",exact:true})).toHaveCount(0);
 await page.getByRole("button",{name:"Edit profile",exact:true}).click();
 await page.getByRole("textbox",{name:"Full name",exact:true}).fill("Unsaved name");
 await page.getByRole("button",{name:"Cancel",exact:true}).click();
 await page.getByRole("button",{name:"Edit profile",exact:true}).click();
 await expect(page.getByRole("textbox",{name:"Full name",exact:true})).not.toHaveValue("Unsaved name");
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 await page.screenshot({path:"test-results/profile-mobile.png",fullPage:true});
});
test("profile translates premium controls into Bangla",async({page})=>{
 await page.goto("/");await page.getByRole("button",{name:"Try demo",exact:true}).click();await page.getByRole("button",{name:"Farmer",exact:true}).click();
 await page.getByRole("button",{name:"Open profile",exact:true}).click();
 await page.getByRole("button",{name:"Bangla",exact:true}).click();
 await expect(page.getByText("অ্যাকাউন্টের তথ্য",{exact:true})).toBeVisible();
 await expect(page.getByRole("button",{name:"প্রোফাইল সম্পাদনা",exact:true})).toBeVisible();
});
