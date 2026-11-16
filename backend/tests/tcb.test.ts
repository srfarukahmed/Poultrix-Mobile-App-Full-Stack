import test from "node:test";
import assert from "node:assert/strict";
import {
  TcbProvider,
  tcbDate,
  safeTcbUrl,
  htmlTables,
  parseTcbTables,
  TCB_URL,
} from "../src/modules/market/tcb.js";
import { MarketHub, startPriceWorker } from "../src/modules/market/hub.js";
import type { OfficialReport } from "../src/modules/market/service.js";
import type { PriceStore } from "../src/modules/market/store.js";

const table =
  "<table><tr><th>পণ্যের নাম</th><th>একক</th><th>আজকের বাজারদর ১৫-০১-২০২৫</th><th>গতকাল</th></tr><tr><td>চাল</td><td>কেজি</td><td>৬০-৬৫</td><td>৫৮-৬২</td></tr></table>";
const fixture: OfficialReport = {
  source: "Trading Corporation of Bangladesh",
  sourceId: "tcb",
  sourceUrl: TCB_URL,
  district: "Dhaka",
  market: {
    id: "dhaka-city",
    name: "Dhaka city markets",
    nameBn: "ঢাকা মহানগরীর বাজার",
  },
  date: "2025-01-15",
  basis: "retail",
  currency: "BDT",
  fetchedAt: "2026-01-01T00:00:00Z",
  stale: false,
  status: "published",
  prices: [
    { commodity: "চাল", unit: "কেজি", group: "", minimum: 60, maximum: 65 },
  ],
};
test("TCB parses Bengali dates, units and today's column without using yesterday's price", () => {
  assert.equal(tcbDate("তারিখ: ১৫-০১-২০২৫"), "2025-01-15");
  assert.equal(tcbDate("১৫ জানুয়ারি ২০২৫"), "2025-01-15");
  assert.equal(tcbDate("৩০-০২-২০২৫"), undefined);
  const parsed = parseTcbTables(
    htmlTables(table),
    "ঢাকা খুচরা ১৫-০১-২০২৫",
    "2025-01-15",
  );
  assert.equal(parsed.prices[0].minimum, 60);
  assert.equal(parsed.prices[0].maximum, 65);
  assert.equal(parsed.prices[0].unit, "কেজি");
  const fixed = parseTcbTables(
    htmlTables(table.replace("৬০-৬৫", "৬০")),
    "ঢাকা খুচরা ১৫-০১-২০২৫",
    "2025-01-15",
  );
  assert.equal(fixed.prices[0].maximum, 60);
});
test("TCB rejects unverified dates, missing units, unreadable reports and out-of-scope sources", () => {
  for (const heading of [
    "Dhaka retail",
    "Dhaka retail 16-01-2025",
    "Chittagong retail 15-01-2025",
  ])
    assert.throws(() =>
      parseTcbTables(htmlTables(table), heading, "2025-01-15"),
    );
  assert.throws(() =>
    parseTcbTables(
      htmlTables(table.replace("কেজি", "")),
      "Dhaka retail 15-01-2025",
      "2025-01-15",
    ),
  );
  assert.throws(() =>
    parseTcbTables([], "Dhaka retail 15-01-2025", "2025-01-15"),
  );
  for (const url of [
    "http://tcb.gov.bd/test",
    "https://127.0.0.1/a.pdf",
    "https://tcb.gov.bd.evil.test/a",
    "https://user:pass@tcb.gov.bd/a",
    "https://objectstorage.ap-dcc-gazipur-1.oraclecloud15.com/office-other/a.pdf",
  ])
    assert.throws(() => safeTcbUrl(url));
});
test("TCB source connector follows a dated official listing and preserves the report date", async () => {
  const urls: string[] = [];
  const provider = new TcbProvider((async (url: any, init?: RequestInit) => {
    urls.push(String(url));
    assert.equal(init?.redirect, "manual");
    return new Response(
      String(url) === TCB_URL
        ? '<table><tr><td>ঢাকা খুচরা বাজারদর</td><td>১৫-০১-২০২৫</td><td><a href="/pages/daily-rmps/report-test">দেখুন</a></td></tr></table>'
        : `<main>${table}</main>`,
    );
  }) as typeof fetch);
  const report = await provider.report("2025-01-16");
  assert.equal(urls.length, 2);
  assert.equal(report.date, "2025-01-15");
  assert.equal(report.sourceId, "tcb");
  assert.equal(report.prices[0].minimum, 60);
});
test("TCB redirects cannot reach private hosts or downgrade HTTPS", async () => {
  for (const location of [
    "http://tcb.gov.bd/plain",
    "https://127.0.0.1/private",
    "https://example.com/report.pdf",
  ]) {
    let calls = 0;
    const provider = new TcbProvider((async () => {
      calls++;
      return new Response(null, { status: 302, headers: { location } });
    }) as typeof fetch);
    await assert.rejects(provider.report("2025-01-15"));
    assert.equal(calls, 1);
  }
});
function fixturePdf() {
  const commands = ["BT /F1 12 Tf 50 700 Td (Dhaka retail 15-01-2025) Tj ET"];
  for (const y of [650, 620, 590]) commands.push(`50 ${y} m 480 ${y} l S`);
  for (const x of [50, 250, 320, 480]) commands.push(`${x} 590 m ${x} 650 l S`);
  for (const [x, y, text] of [
    [60, 630, "Commodity"],
    [260, 630, "Unit"],
    [330, 630, "Current price"],
    [60, 600, "Rice"],
    [260, 600, "kg"],
    [330, 600, "60-65"],
  ])
    commands.push(`BT /F1 12 Tf ${x} ${y} Td (${text}) Tj ET`);
  const content = commands.join("\n");
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    `<< /Length ${Buffer.byteLength(content)} >>\nstream\n${content}\nendstream`,
  ];
  let pdf = "%PDF-1.4\n";
  const offsets = [0];
  for (let i = 0; i < objects.length; i++) {
    offsets.push(Buffer.byteLength(pdf));
    pdf += `${i + 1} 0 obj\n${objects[i]}\nendobj\n`;
  }
  const xref = Buffer.byteLength(pdf);
  pdf += `xref\n0 6\n0000000000 65535 f \n${offsets
    .slice(1)
    .map((o) => String(o).padStart(10, "0") + " 00000 n \n")
    .join("")}trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  return Buffer.from(pdf);
}
test("TCB connector extracts a text PDF table through the actual PDF parser", async () => {
  const provider = new TcbProvider((async (url: any) => {
    if (String(url) === TCB_URL)
      return new Response(
        '<table><tr><td>ঢাকা খুচরা</td><td>১৫-০১-২০২৫</td><td><a href="/pages/daily-rmps/pdf-test">দেখুন</a></td></tr></table>',
      );
    if (String(url).endsWith(".pdf")) return new Response(fixturePdf());
    return new Response(
      '<main><a href="https://tcb.gov.bd/test-report.pdf">Report PDF</a></main>',
    );
  }) as typeof fetch);
  const report = await provider.report("2025-01-15");
  assert.equal(report.date, "2025-01-15");
  assert.equal(report.prices[0].commodity, "Rice");
  assert.equal(report.prices[0].minimum, 60);
  assert.equal(report.prices[0].unit, "kg");
});
class Store implements PriceStore {
  rows: OfficialReport[] = [];
  async save(report: OfficialReport) {
    this.rows.push(structuredClone(report));
  }
  async latest(source: string, market: string, basis: string, date: string) {
    return (
      this.rows
        .filter(
          (r) =>
            r.sourceId === source &&
            r.market.id === market &&
            r.basis === basis &&
            r.date <= date,
        )
        .sort((a, b) => b.date.localeCompare(a.date))[0] || null
    );
  }
}
test("hub persists source observations, survives recreation, and labels stale fallback without cross-source contamination", async () => {
  const store = new Store();
  const first = new MarketHub(
    store,
    {
      report: async () => {
        throw Error("offline");
      },
    },
    { report: async () => structuredClone(fixture) },
  );
  const value = await first.report({ source: "tcb", date: "2025-01-16" });
  assert.equal(store.rows.length, 1);
  assert.equal(value.availability, "not_published");
  assert.equal(value.date, "2025-01-15");
  const restarted = new MarketHub(
    store,
    {
      report: async () => {
        throw Error("offline");
      },
    },
    {
      report: async () => {
        throw Error("offline");
      },
    },
  );
  const saved = await restarted.report({ source: "tcb", date: "2025-01-16" });
  assert.equal(saved.stale, true);
  assert.equal(saved.availability, "source_unavailable");
  assert.equal(saved.date, "2025-01-15");
  assert.equal(saved.fetchedAt, fixture.fetchedAt);
  await assert.rejects(
    restarted.report({ source: "dam", market: "263", date: "2025-01-16" }),
    (e: any) => e.code === "PRICE_SOURCE_UNAVAILABLE",
  );
  await assert.rejects(
    restarted.report({ source: "tcb", date: "2025-01-14" }),
    (e: any) => e.code === "PRICE_SOURCE_UNAVAILABLE",
  );
});
test("hub serves recent persisted reports without fetching again, and rejects unsupported TCB market/basis", async () => {
  const store = new Store();
  store.rows.push({ ...fixture, fetchedAt: new Date().toISOString() });
  const hub = new MarketHub(store, undefined, {
    report: async () => {
      throw Error("should not fetch");
    },
  });
  assert.equal(
    (await hub.report({ source: "tcb", date: "2025-01-15" })).stale,
    false,
  );
  await assert.rejects(
    hub.report({ source: "tcb", market: "263", date: "2025-01-15" }),
  );
  await assert.rejects(
    hub.report({ source: "tcb", basis: "wholesale", date: "2025-01-15" }),
  );
});
test("price worker syncs both sources on startup and hourly, and stops scheduling on shutdown", async (context) => {
  context.mock.timers.enable({ apis: ["setTimeout", "setInterval"] });
  const calls: unknown[] = [];
  const stop = startPriceWorker({
    report: async (query) => {
      calls.push(query);
      return structuredClone(fixture);
    },
  });
  context.mock.timers.tick(1000);
  await new Promise<void>((resolve) => setImmediate(resolve));
  assert.equal(calls.length, 2);
  context.mock.timers.tick(3_600_000);
  await new Promise<void>((resolve) => setImmediate(resolve));
  assert.equal(calls.length, 4);
  stop();
  context.mock.timers.tick(3_600_000);
  await new Promise<void>((resolve) => setImmediate(resolve));
  assert.equal(calls.length, 4);
});
