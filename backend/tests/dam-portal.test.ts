import test from "node:test";
import assert from "node:assert/strict";
import { DamPortalProvider } from "../src/modules/market/dam.js";

const catalog = {
  success: true,
  data: {
    marketList: [
      { value: 8, text_en: "kawran Bazar", division_id: 6, district_id: 47 },
      {
        value: 11,
        text_en: "Mirpur 1 no. Bazar",
        division_id: 6,
        district_id: 47,
      },
    ],
    commodityNameList: [
      { value: 1, text_en: "Broiler chicken", text_bn: "ব্রয়লার মুরগী" },
    ],
    commodityGroupList: [{ value: 2, text_en: "Poultry" }],
    measurementUnitList: [
      { value: 3, text_en: "Kilogram", text_bn: "কিলোগ্রাম" },
      { value: 4, text_en: "Quintal" },
    ],
  },
};
const row = {
  commodity_id: 1,
  com_grp_id: 2,
  unit_retail: 3,
  unit_wholesale: 4,
  r_lowestPrice: "165",
  r_highestPrice: "170",
  w_lowestPrice: "16000",
  w_highestPrice: "16500",
};
function fixture(
  options: {
    missingToday?: boolean;
    badUnit?: boolean;
    badRange?: boolean;
    empty?: boolean;
  } = {},
) {
  const calls: any[] = [];
  const fetcher = (async (url: any, init?: RequestInit) => {
    if (String(url).endsWith("common-all-dropdowns"))
      return Response.json(catalog);
    if (String(url).endsWith("daily-price-scroll"))
      return Response.json({
        success: true,
        data: [
          { price_date: "2025-01-14" },
          { price_date: "2025-01-16" },
          { price_date: "2024-01-01" },
        ],
      });
    const body = JSON.parse(String(init?.body));
    calls.push(body);
    if (
      options.empty ||
      (options.missingToday && body.price_date === "2025-01-15")
    )
      return Response.json({ success: false, message: "data Not found!" });
    return Response.json({
      success: true,
      data: [
        {
          ...row,
          ...(options.badUnit ? { unit_retail: 999 } : {}),
          ...(options.badRange ? { r_lowestPrice: "190" } : {}),
        },
      ],
    });
  }) as typeof fetch;
  return { provider: new DamPortalProvider(fetcher), calls };
}
test("new DAM API maps legacy public market ids and preserves retail units and Bangla labels", async () => {
  const { provider, calls } = fixture();
  const r = await provider.report({ date: "2025-01-15", market: "263" });
  assert.deepEqual(calls[0].market_id, [8]);
  assert.deepEqual(calls[0].district_id, [47]);
  assert.deepEqual(calls[0].price_type_id, ["Retail"]);
  assert.equal(r.market.id, "263");
  assert.equal(r.date, "2025-01-15");
  assert.equal(r.prices[0].minimum, 165);
  assert.equal(r.prices[0].unit, "Kilogram");
  assert.equal(r.prices[0].commodityBn, "ব্রয়লার মুরগী");
});
test("wholesale ranges keep their own original unit rather than retail kilograms", async () => {
  const { provider } = fixture();
  const r = await provider.report({ date: "2025-01-15", basis: "wholesale" });
  assert.equal(r.prices[0].minimum, 16000);
  assert.equal(r.prices[0].unit, "Quintal");
});
test("missing day uses a dated market-specific report; future and ancient scroll dates are ignored", async () => {
  const { provider, calls } = fixture({ missingToday: true });
  const r = await provider.report({ date: "2025-01-15", market: "262" });
  assert.equal(r.date, "2025-01-14");
  assert.equal(r.requestedDate, "2025-01-15");
  assert.equal(r.availability, "not_published");
  assert.deepEqual(
    calls.map((c) => c.market_id),
    [[11], [11]],
  );
  assert.equal(r.stale, false);
});
test("missing reports remain empty and never invent prices", async () => {
  const { provider } = fixture({ empty: true });
  const r = await provider.report({ date: "2025-01-15" });
  assert.equal(r.status, "no_data");
  assert.equal(r.prices.length, 0);
});
test("unknown units and reversed price ranges fail rather than label misleading prices", async () => {
  for (const options of [{ badUnit: true }, { badRange: true }])
    await assert.rejects(
      fixture(options).provider.report({ date: "2025-01-15" }),
      /DAM_PRICE_OR_UNIT_FORMAT/,
    );
});
