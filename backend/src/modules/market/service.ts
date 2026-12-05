import { load } from "cheerio";
import { z } from "zod";
import { HttpError } from "../../lib/errors.js";

export const SOURCE_URL =
  "https://market.dam.gov.bd/market_daily_price_report?L=E";
// Public DAM market identifiers, in Dhaka Sadar. Never accept an arbitrary upstream URL.
export const MARKETS = [
  { id: "263", name: "Karwan Bazar", nameBn: "কারওয়ান বাজার" },
  { id: "262", name: "Mirpur 1 Number Bazar", nameBn: "মিরপুর ১ নম্বর বাজার" },
  { id: "615", name: "New Market", nameBn: "নিউ মার্কেট" },
  { id: "255", name: "Dhaka Sadar", nameBn: "ঢাকা সদর" },
] as const;
export function dhakaToday() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Dhaka",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}
export const priceQuery = z
  .object({
    market: z.enum(["263", "262", "615", "255"]).default("263"),
    basis: z.enum(["retail", "wholesale"]).default("retail"),
    date: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/)
      .default(dhakaToday)
      .refine((v) => {
        const date = new Date(`${v}T00:00:00Z`);
        return (
          Number.isFinite(+date) &&
          date.toISOString().slice(0, 10) === v &&
          v >= "2010-01-01" &&
          v <= dhakaToday()
        );
      }, "Choose a valid date up to today in Bangladesh."),
  })
  .strict();
export type PriceQuery = z.infer<typeof priceQuery>;
export interface OfficialPrice {
  commodity: string;
  commodityBn?: string;
  group: string;
  unit: string;
  unitBn?: string;
  minimum: number;
  maximum: number;
}
export interface OfficialReport {
  source:
    | "Department of Agricultural Marketing"
    | "Trading Corporation of Bangladesh";
  sourceId?: "dam" | "tcb";
  documentUrl?: string;
  requestedDate?: string;
  availability?: "fresh" | "not_published" | "source_unavailable";
  sourceUrl: string;
  market: { id: string; name: string; nameBn: string };
  district: "Dhaka";
  date: string;
  basis: "retail" | "wholesale";
  currency: "BDT";
  fetchedAt: string;
  stale: boolean;
  status: "published" | "no_data";
  prices: OfficialPrice[];
}
const text = (v: string) => v.replace(/\s+/g, " ").trim();
export function parseReport(html: string, query: PriceQuery): OfficialPrice[] {
  const $ = load(html),
    area = $("#printArea");
  const heading = text(area.find(".breadcrumb").text());
  const [year, month, day] = query.date.split("-");
  const market = MARKETS.find((m) => m.id === query.market)!;
  if (
    !heading.includes(`Date: ${day}/${month}/${year}`) ||
    !heading.includes(`Market - ${market.name}`)
  )
    throw new Error("DAM_REPORT_FORMAT");
  const table = area.find("table").first();
  const headers = text(table.find("th").text());
  if (
    !headers.includes("Measurement Unit") ||
    !headers.includes(
      query.basis === "retail" ? "Retail Price" : "Wholesale Price",
    )
  )
    throw new Error("DAM_REPORT_FORMAT");
  const prices: OfficialPrice[] = [];
  let group = "";
  table.find("tr").each((_i, row) => {
    const cells = $(row).children("td");
    if (cells.length < 3) return;
    const values = cells.map((_j, cell) => text($(cell).text())).get();
    // DAM uses rowspans for commodity groups; subsequent rows have three cells.
    if (values.length === 4) group = values.shift()!;
    if (values.length !== 3) return;
    const [commodity, unit, price] = values;
    if (values.every((v) => /^\d+$/.test(v))) return; // Numbered table heading.
    if (
      !price ||
      /^(?:[-–—]+|n\/?a|0(?:\.0+)?(?:\s*[-–—]\s*0(?:\.0+)?)?)$/i.test(price)
    )
      return;
    const match = price
      .replace(/,/g, "")
      .match(/^(\d+(?:\.\d+)?)\s*[-–—]\s*(\d+(?:\.\d+)?)$/);
    if (!match) throw new Error("DAM_PRICE_FORMAT");
    const minimum = Number(match[1]),
      maximum = Number(match[2]);
    if (!commodity || !unit || minimum <= 0 || maximum < minimum)
      throw new Error("DAM_PRICE_FORMAT");
    prices.push({ commodity, group, unit, minimum, maximum });
  });
  return prices;
}

export class MarketPriceService {
  private cache = new Map<
    string,
    { report: OfficialReport; expires: number }
  >();
  private pending = new Map<string, Promise<OfficialReport>>();
  private retryAfter = new Map<string, number>();
  constructor(
    private readonly fetcher: typeof fetch = fetch,
    private readonly now: () => number = Date.now,
  ) {}
  async report(input: unknown): Promise<OfficialReport> {
    const query = priceQuery.parse(input),
      key = JSON.stringify(query),
      old = this.cache.get(key);
    if (old && old.expires > this.now()) return structuredClone(old.report);
    if ((this.retryAfter.get(key) || 0) > this.now())
      return structuredClone(this.unavailable(old));
    let pending = this.pending.get(key);
    if (!pending) {
      pending = this.pull(query)
        .then((report) => {
          if (this.cache.size >= 200)
            this.cache.delete(this.cache.keys().next().value!);
          this.cache.set(key, {
            report,
            expires: this.now() + (report.prices.length ? 600_000 : 60_000),
          });
          this.retryAfter.delete(key);
          return report;
        })
        .catch(() => {
          if (this.retryAfter.size >= 200) this.retryAfter.clear();
          this.retryAfter.set(key, this.now() + 60_000);
          return this.unavailable(old);
        })
        .finally(() => this.pending.delete(key));
      this.pending.set(key, pending);
    }
    return structuredClone(await pending);
  }
  private unavailable(old?: {
    report: OfficialReport;
    expires: number;
  }): OfficialReport {
    if (old && this.now() - Date.parse(old.report.fetchedAt) < 86_400_000)
      return { ...old.report, stale: true };
    throw new HttpError(
      503,
      "PRICE_SOURCE_UNAVAILABLE",
      "The official price source is temporarily unavailable. Try again later.",
    );
  }
  private async pull(query: PriceQuery): Promise<OfficialReport> {
    const cookies = new Map<string, string>();
    const deadline = AbortSignal.timeout(22_000);
    const read = async (body?: URLSearchParams) => {
      const response = await this.fetcher(SOURCE_URL, {
        method: body ? "POST" : "GET",
        redirect: "error",
        signal: deadline,
        headers: {
          Accept: "text/html",
          Cookie: [...cookies].map(([k, v]) => `${k}=${v}`).join("; "),
          ...(body
            ? {
                "Content-Type": "application/x-www-form-urlencoded",
                Referer: SOURCE_URL,
              }
            : {}),
        },
        body,
      });
      if (!response.ok) throw new Error("DAM_HTTP_ERROR");
      for (const cookie of response.headers.getSetCookie()) {
        const first = cookie.split(";")[0],
          index = first.indexOf("=");
        if (index > 0)
          cookies.set(first.slice(0, index), first.slice(index + 1));
      }
      if (Number(response.headers.get("content-length") || 0) > 2_000_000)
        throw new Error("DAM_RESPONSE_TOO_LARGE");
      const reader = response.body!.getReader();
      const chunks: Uint8Array[] = [];
      let size = 0;
      try {
        while (true) {
          const chunk = await reader.read();
          if (chunk.done) break;
          size += chunk.value.length;
          if (size > 2_000_000) {
            await reader.cancel();
            throw new Error("DAM_RESPONSE_TOO_LARGE");
          }
          chunks.push(chunk.value);
        }
      } finally {
        reader.releaseLock();
      }
      return Buffer.concat(chunks).toString("utf8");
    };
    const form = load(await read());
    const token = form('input[name="csrf_webspice_tkn"]').val();
    if (typeof token !== "string" || !token)
      throw new Error("DAM_FORM_CHANGED");
    const market = MARKETS.find((m) => m.id === query.market)!;
    const body = new URLSearchParams({
      csrf_webspice_tkn: token,
      "Division_id[]": "1|Dhaka",
      "district_id[]": "1|Dhaka",
      "sub_district_id[]": "178|Dhaka Sadar",
      "market_id[]": `${market.id}|${market.name}`,
      "PriceType_id[]": query.basis === "retail" ? "4" : "5",
      date: query.date,
      filter: "Generate Report",
    });
    const prices = parseReport(await read(body), query);
    return {
      source: "Department of Agricultural Marketing",
      sourceUrl: SOURCE_URL,
      district: "Dhaka",
      market,
      date: query.date,
      basis: query.basis,
      currency: "BDT",
      fetchedAt: new Date(this.now()).toISOString(),
      stale: false,
      status: prices.length ? "published" : "no_data",
      prices,
    };
  }
}
