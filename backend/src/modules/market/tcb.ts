import { load } from "cheerio";
import type { OfficialPrice, OfficialReport } from "./service.js";
import { priceQuery } from "./service.js";

export const TCB_URL = "https://tcb.gov.bd/pages/daily-rmps";
const allowed = new Set([
  "tcb.gov.bd",
  "www.tcb.gov.bd",
  "tcb.portal.gov.bd",
  "objectstorage.ap-dcc-gazipur-1.oraclecloud15.com",
]);
export function safeTcbUrl(value: string, base = TCB_URL) {
  const url = new URL(value, base);
  if (
    url.protocol !== "https:" ||
    !allowed.has(url.hostname) ||
    url.username ||
    url.password ||
    (url.port && url.port !== "443")
  )
    throw Error("TCB_UNTRUSTED_LINK");
  if (
    url.hostname.includes("oraclecloud") &&
    !url.pathname.includes("/office-tcb/")
  )
    throw Error("TCB_UNTRUSTED_DOCUMENT");
  return url.href;
}
const ascii = (s: string) =>
  s.replace(/[০-৯]/g, (c) => String("০১২৩৪৫৬৭৮৯".indexOf(c)));
const clean = (s: string) => s.replace(/\s+/g, " ").trim();
const compact = (s: string) => clean(s).replace(/\s/g, "").toLowerCase();
export function tcbDate(text: string): string | undefined {
  const value = ascii(text);
  const match = value.match(/\b(\d{1,2})[-/.](\d{1,2})[-/.](20\d{2})\b/);
  let date: string | undefined;
  if (match)
    date = `${match[3]}-${match[2].padStart(2, "0")}-${match[1].padStart(2, "0")}`;
  else {
    const months = [
      "জানুয়ারি",
      "ফেব্রুয়ারি",
      "মার্চ",
      "এপ্রিল",
      "মে",
      "জুন",
      "জুলাই",
      "আগস্ট",
      "সেপ্টেম্বর",
      "অক্টোবর",
      "নভেম্বর",
      "ডিসেম্বর",
    ];
    const normalized = value
      .normalize("NFC")
      .replace(/জানুয়ারি/g, "জানুয়ারি")
      .replace(/ফেব্রুয়ারি/g, "ফেব্রুয়ারি");
    const named = normalized.match(
      new RegExp(`(\\d{1,2})\\s*(${months.join("|")})\\s*(20\\d{2})`),
    );
    if (named)
      date = `${named[3]}-${String(months.indexOf(named[2]) + 1).padStart(2, "0")}-${named[1].padStart(2, "0")}`;
  }
  if (
    !date ||
    !Number.isFinite(Date.parse(date)) ||
    new Date(date).toISOString().slice(0, 10) !== date
  )
    return undefined;
  return date;
}
export function parseTcbTables(
  tables: string[][][],
  heading: string,
  requestedDate: string,
) {
  const date = tcbDate(heading);
  if (
    !date ||
    date > requestedDate ||
    !/ঢাকা|Dhaka/i.test(heading) ||
    !/খুচরা|retail/i.test(heading)
  )
    throw Error("TCB_REPORT_DATE_OR_SCOPE");
  const prices: OfficialPrice[] = [];
  for (const table of tables) {
    const headerIndex = table.findIndex(
      (row) =>
        row.some((c) => /পণ্য|দ্রব্য|commodit/i.test(c)) &&
        row.some((c) => /আজকের|বর্তমান|today|current/i.test(c)),
    );
    if (headerIndex < 0) continue;
    const headers = table[headerIndex].map(compact);
    const nameIndex = headers.findIndex((c) => /পণ্য|দ্রব্য|commodit/.test(c));
    const priceIndex = headers.findIndex((c) =>
      /আজকের|বর্তমান|today|current/.test(c),
    );
    const unitIndex = headers.findIndex((c) => /একক|unit/.test(c));
    for (const row of table.slice(headerIndex + 1)) {
      const commodity = clean(row[nameIndex] || ""),
        raw = ascii(row[priceIndex] || "").replace(/,/g, "");
      if (
        !commodity ||
        !raw ||
        /^(?:[-–—]+|n\/?a|0(?:\.0+)?(?:\s*[-–—]\s*0(?:\.0+)?)?)$/i.test(
          raw.trim(),
        )
      )
        continue;
      const range = raw
        .trim()
        .match(/^(\d+(?:\.\d+)?)(?:\s*[-–—]\s*(\d+(?:\.\d+)?))?$/);
      const unit = clean(
        unitIndex >= 0
          ? row[unitIndex] || ""
          : commodity.match(
              /(?:প্রতি\s*)?(কেজি|লিটার|হালি|ডজন|পিস|kg|litre|liter|dozen)/i,
            )?.[1] || "",
      );
      if (
        !range ||
        !unit ||
        +range[1] <= 0 ||
        +(range[2] || range[1]) < +range[1]
      )
        throw Error("TCB_PRICE_OR_UNIT_FORMAT");
      prices.push({
        commodity,
        unit,
        group: "",
        minimum: +range[1],
        maximum: +(range[2] || range[1]),
      });
    }
  }
  if (!prices.length) throw Error("TCB_REPORT_REQUIRES_REVIEW");
  return { date, prices };
}
export function htmlTables(html: string) {
  const $ = load(html);
  return $("table")
    .map((_i, table) => [
      $(table)
        .find("tr")
        .map((_j, row) => [
          $(row)
            .children("td,th")
            .map((_k, cell) => clean($(cell).text()))
            .get(),
        ])
        .get(),
    ])
    .get() as string[][][];
}

export class TcbProvider {
  constructor(private fetcher: typeof fetch = fetch) {}
  async report(date: string): Promise<OfficialReport> {
    date = priceQuery.shape.date.parse(date);
    const signal = AbortSignal.timeout(22_000);
    const read = async (url: string, pdf = false) => {
      let current = safeTcbUrl(url);
      let response: Response | undefined;
      for (let redirects = 0; redirects <= 3; redirects++) {
        response = await this.fetcher(current, {
          signal,
          redirect: "manual",
          headers: { Accept: pdf ? "application/pdf" : "text/html" },
        });
        if (![301, 302, 303, 307, 308].includes(response.status)) break;
        const location = response.headers.get("location");
        await response.body?.cancel();
        if (!location || redirects === 3) throw Error("TCB_REDIRECT_LIMIT");
        current = safeTcbUrl(location, current);
      }
      if (!response) throw Error("TCB_HTTP_ERROR");
      if (!response.ok || !response.body) throw Error("TCB_HTTP_ERROR");
      const reader = response.body.getReader();
      const chunks: Uint8Array[] = [];
      let length = 0;
      try {
        while (true) {
          const chunk = await reader.read();
          if (chunk.done) break;
          length += chunk.value.length;
          if (length > 5_000_000) {
            await reader.cancel();
            throw Error("TCB_RESPONSE_TOO_LARGE");
          }
          chunks.push(chunk.value);
        }
      } finally {
        reader.releaseLock();
      }
      return Buffer.concat(chunks);
    };
    const index = (await read(TCB_URL)).toString("utf8"),
      $ = load(index);
    const candidates: { url: string; date: string }[] = [];
    $("a[href]").each((_i, a) => {
      const href = $(a).attr("href") || "",
        row = $(a).closest("tr");
      if (
        !href.includes("/daily-rmps/") ||
        !/খুচরা/.test(row.text() || $(a).text()) ||
        !/ঢাকা|Dhaka/i.test(row.text())
      )
        return;
      const observed = tcbDate(row.text());
      if (observed && observed <= date)
        candidates.push({ url: safeTcbUrl(href), date: observed });
    });
    candidates.sort((a, b) => b.date.localeCompare(a.date));
    if (!candidates.length) throw Error("TCB_CATALOG_FORMAT_OR_NO_REPORT");
    const url = candidates[0].url,
      detail = (await read(url)).toString("utf8"),
      page = load(detail);
    const content = page(
      "main, article, .content-body, .content-details",
    ).first();
    const body = content.length ? content : page("body");
    let parsed: ReturnType<typeof parseTcbTables> | undefined;
    try {
      const tables = htmlTables(body.html() || "");
      const tableText = tables.flat(2).join(" ");
      const tableDate = tcbDate(tableText);
      // A page's publication/update date is not proof of the commodity observation date.
      if (tableDate)
        parsed = parseTcbTables(
          tables,
          `Dhaka retail ${tableDate.slice(8)}-${tableDate.slice(5, 7)}-${tableDate.slice(0, 4)}`,
          date,
        );
    } catch {
      /* Try the linked source PDF; never guess at a scan or unknown unit. */
    }
    let documentUrl = url;
    if (!parsed) {
      const links = body
        .find("a[href], iframe[src]")
        .map((_i, a) => page(a).attr("href") || page(a).attr("src") || "")
        .get()
        .filter((href) => /\.pdf(?:\?|$)/i.test(href));
      if (!links.length) throw Error("TCB_REPORT_REQUIRES_REVIEW");
      documentUrl = safeTcbUrl(links[0], url);
      const data = await read(documentUrl, true);
      if (data.subarray(0, 5).toString() !== "%PDF-")
        throw Error("TCB_NOT_PDF");
      const { PDFParse } = await import("pdf-parse");
      const parser = new PDFParse({ data, isEvalSupported: false });
      try {
        const text = await parser.getText({ first: 2 });
        if (text.total > 2) throw Error("TCB_REPORT_REQUIRES_REVIEW");
        const result = await parser.getTable({ first: 2 });
        parsed = parseTcbTables(
          result.pages.flatMap((p) => p.tables),
          text.text,
          date,
        );
      } finally {
        await parser.destroy();
      }
    }
    return {
      source: "Trading Corporation of Bangladesh",
      sourceId: "tcb",
      sourceUrl: url,
      documentUrl,
      district: "Dhaka",
      market: {
        id: "dhaka-city",
        name: "Dhaka city markets",
        nameBn: "ঢাকা মহানগরীর বাজার",
      },
      date: parsed.date,
      basis: "retail",
      currency: "BDT",
      fetchedAt: new Date().toISOString(),
      stale: false,
      status: "published",
      prices: parsed.prices,
    };
  }
}
