import test from "node:test";
import assert from "node:assert/strict";
import {
  MarketPriceService,
  parseReport,
  priceQuery,
  SOURCE_URL,
} from "../src/modules/market/service.js";

const query = priceQuery.parse({ date: "2025-01-15" });
// Report structure verified against the public DAM form (including its numbered header).
function report(
  rows = `<tr><td rowspan="2">Meat</td><td>Farm-raised Hen</td><td>Kg</td><td>162 - 167</td></tr><tr><td>Beef</td><td>Kg</td><td>700 - 750</td></tr>`,
) {
  return `<div id="printArea"><div class="breadcrumb">Daily Market Price List of <br>District - Dhaka , Market - Karwan Bazar<br>Date: 15/01/2025</div><table><tr><th>Commodity Group</th><th>Commodities Name</th><th>Measurement Unit</th><th>Retail Price(TK) (Lowest-Highest)</th></tr><tr><td>1</td><td>2</td><td>3</td><td>4</td></tr>${rows}</table></div>`;
}
test("DAM parser preserves source unit, ranges, rowspan groups and report date", () => {
  assert.deepEqual(parseReport(report(), query), [
    {
      group: "Meat",
      commodity: "Farm-raised Hen",
      unit: "Kg",
      minimum: 162,
      maximum: 167,
    },
    {
      group: "Meat",
      commodity: "Beef",
      unit: "Kg",
      minimum: 700,
      maximum: 750,
    },
  ]);
});
test("DAM empty report never becomes invented sample prices", () =>
  assert.deepEqual(parseReport(report(""), query), []));
test("unrecognized price data fails visibly instead of being labelled an empty report", () => {
  assert.throws(() => parseReport(report('<tr><td>Meat</td><td>Hen</td><td>Kg</td><td>unknown format</td></tr>'), query), /DAM_PRICE_FORMAT/);
});
test("DAM parser rejects wrong date, market, basis and unrelated pages", () => {
  for (const html of [
    report().replace("15/01/2025", "14/01/2025"),
    report().replace("Karwan Bazar", "New Market"),
    report().replace("Retail Price", "Wholesale Price"),
    "<h1>Maintenance</h1>",
  ])
    assert.throws(() => parseReport(html, query), /DAM_REPORT_FORMAT/);
});
test("price filters reject impossible dates, future dates and arbitrary locations/URLs", () => {
  for (const input of [
    { date: "2025-02-30" },
    { date: "2099-01-01" },
    { market: "https://localhost" },
    { basis: "anything" },
    { url: "http://localhost" },
  ])
    assert.equal(priceQuery.safeParse(input).success, false);
});
test("upstream integration sends CSRF/cookie, exact market, date and retail unit basis; caches and coalesces requests", async () => {
  const calls: { url: string; init?: RequestInit }[] = [];
  const fetcher = (async (url: any, init?: RequestInit) => {
    calls.push({ url: String(url), init });
    if (init?.method === "POST") {
      assert.equal(
        (init.body as URLSearchParams).get("market_id[]"),
        "263|Karwan Bazar",
      );
      assert.equal((init.body as URLSearchParams).get("date"), "2025-01-15");
      assert.equal(
        (init.body as URLSearchParams).get("csrf_webspice_tkn"),
        "token",
      );
      assert.equal((init.body as URLSearchParams).get("PriceType_id[]"), "4");
      assert.match(
        (init.headers as Record<string, string>).Cookie,
        /session=test/,
      );
      return new Response(report());
    }
    return new Response('<input name="csrf_webspice_tkn" value="token">', {
      headers: { "Set-Cookie": "session=test; Path=/; HttpOnly" },
    });
  }) as typeof fetch;
  const service = new MarketPriceService(fetcher);
  const [a, b] = await Promise.all([
    service.report({ date: "2025-01-15" }),
    service.report({ date: "2025-01-15" }),
  ]);
  assert.equal(calls.length, 2);
  assert.ok(calls.every((c) => c.url === SOURCE_URL));
  assert.equal(a.status, "published");
  assert.equal(a.date, "2025-01-15");
  assert.equal(a.stale, false);
  a.prices[0].minimum = 1;
  assert.equal(b.prices[0].minimum, 162);
  assert.equal(
    (await service.report({ date: "2025-01-15" })).prices[0].minimum,
    162,
  );
  assert.equal(calls.length, 2);
});
test("upstream outage returns an honest retryable error and backs off repeated fetches", async () => {
  let count = 0;
  const service = new MarketPriceService((async () => {
    count++;
    throw Error("timeout");
  }) as typeof fetch);
  for (let i = 0; i < 2; i++)
    await assert.rejects(
      service.report({ date: "2025-01-15" }),
      (e: any) => e.status === 503 && e.code === "PRICE_SOURCE_UNAVAILABLE",
    );
  assert.equal(count, 1);
});
test("source pages without a valid form cannot produce prices", async () => {
  const service = new MarketPriceService(
    (async () => new Response("<h1>Unavailable</h1>")) as typeof fetch,
  );
  await assert.rejects(
    service.report({ date: "2025-01-15" }),
    (e: any) => e.code === "PRICE_SOURCE_UNAVAILABLE",
  );
});
test("outages label cached reports stale, preserve their original date/time, and reject reports older than 24 hours", async () => {
  let now = Date.parse("2026-11-16T00:00:00Z"),
    failing = false;
  const service = new MarketPriceService(
    (async (_url: any, init?: RequestInit) => {
      if (failing) throw Error("outage");
      return new Response(
        init?.method === "POST"
          ? report()
          : '<input name="csrf_webspice_tkn" value="token">',
      );
    }) as typeof fetch,
    () => now,
  );
  const fresh = await service.report({ date: "2025-01-15" });
  failing = true;
  now += 11 * 60_000;
  const stale = await service.report({ date: "2025-01-15" });
  assert.equal(stale.stale, true);
  assert.equal(stale.date, "2025-01-15");
  assert.equal(stale.fetchedAt, fresh.fetchedAt);
  now += 25 * 3_600_000;
  await assert.rejects(
    service.report({ date: "2025-01-15" }),
    (e: any) => e.code === "PRICE_SOURCE_UNAVAILABLE",
  );
});
