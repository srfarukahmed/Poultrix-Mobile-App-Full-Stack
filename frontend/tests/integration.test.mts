import test from "node:test";
import assert from "node:assert/strict";
import {
  translate,
  asciiDigits,
  localizedDigits,
} from "../src/shared/i18n/translation.ts";
import { modules, initialState } from "../src/domain/index.ts";
import { changesBetween } from "../src/services/changes.ts";
import { fetchWeather, places } from "../src/services/weather.ts";
test("every form title and label has a complete Bengali translation", () => {
  const missing: string[] = [];
  for (const m of Object.values(modules)) {
    for (const label of [m.title, ...m.fields.map((f) => f[1])])
      if (/[a-z]/i.test(translate(label, "bn"))) missing.push(label);
  }
  assert.deepEqual(missing, []);
});
test("English remains English and Bengali dates/numbers do not mix scripts", () => {
  assert.equal(translate("Add record", "en"), "Add record");
  assert.equal(translate("Add record", "bn"), "রেকর্ড যোগ করুন");
  assert.equal(translate("Recorded costs", "bn"), "নথিভুক্ত ব্যয়");
  assert.equal(translate("27.5 kg", "bn"), "২৭.৫ কেজি");
  assert.equal(translate("Good day, Arif", "bn"), "শুভ দিন, আরিফ");
});
test("Bengali numeric input is displayed locally and normalized for backend validation", () => {
  assert.equal(asciiDigits("৩৫০.৫"), "350.5");
  assert.equal(localizedDigits("2026-11-12", "bn"), "২০২৬-১১-১২");
  assert.equal(localizedDigits("350", "en"), "350");
});
test("API change sets exclude credentials and local audit history", () => {
  const before = initialState(),
    next = structuredClone(before);
  next.users[0].password = "secret";
  next.users[0].name = "Updated";
  next.audit.push({ id: "audit", owner: "farmer", name: "Local action" });
  const patches = changesBetween(before, next);
  assert.equal(patches.length, 1);
  assert.equal(patches[0].collection, "users");
  assert.ok(!JSON.stringify(patches).includes("secret"));
  assert.ok(!JSON.stringify(patches).includes("Local action"));
});
test("weather service requests actual coordinates and validates current observations", async () => {
  const old = global.fetch;
  let requested = "";
  global.fetch = async (input) => {
    requested = String(input);
    return new Response(
      JSON.stringify({
        timezone: "Asia/Dhaka",
        current: {
          temperature_2m: 27.3,
          relative_humidity_2m: 65,
          weather_code: 2,
          time: "2026-11-12T19:30",
        },
      }),
    );
  };
  try {
    const data = await fetchWeather(places[0]);
    assert.equal(data.temperature, 27.3);
    assert.ok(requested.includes("latitude=23.8103"));
    assert.ok(requested.includes("timezone=auto"));
  } finally {
    global.fetch = old;
  }
});
test("weather service never replaces missing observations with invented temperature", async () => {
  const old = global.fetch;
  global.fetch = async () =>
    new Response(
      JSON.stringify({
        timezone: "Asia/Dhaka",
        current: { temperature_2m: null },
      }),
    );
  try {
    await assert.rejects(
      () => fetchWeather(places[0]),
      /Weather is unavailable/,
    );
  } finally {
    global.fetch = old;
  }
});
