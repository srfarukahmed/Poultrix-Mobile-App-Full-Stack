import { z } from "zod";
import { MARKETS, priceQuery, type OfficialReport } from "./service.js";

export const DAM_PORTAL =
  "https://moa-services.com/market-directory/market-daily-price-report";
const API = "https://moa-services.com/agri-service/";
const mappedMarkets: Record<string, number> = {
  "263": 8,
  "262": 11,
  "615": 168,
  "255": 162,
};
const item = z
  .object({
    value: z.number(),
    text_en: z.string(),
    text_bn: z.string().optional(),
  })
  .passthrough();
const catalogSchema = z.object({
  success: z.literal(true),
  data: z.object({
    marketList: z.array(
      item.extend({ division_id: z.number(), district_id: z.number() }),
    ),
    commodityNameList: z.array(item),
    commodityGroupList: z.array(item),
    measurementUnitList: z.array(item),
  }),
});
type Catalog = z.infer<typeof catalogSchema>["data"];
const rowSchema = z.object({
  commodity_id: z.number(),
  com_grp_id: z.number(),
  unit_retail: z.number(),
  unit_wholesale: z.number(),
  r_lowestPrice: z.union([z.string(), z.number()]).nullable(),
  r_highestPrice: z.union([z.string(), z.number()]).nullable(),
  w_lowestPrice: z.union([z.string(), z.number()]).nullable(),
  w_highestPrice: z.union([z.string(), z.number()]).nullable(),
});
export class DamPortalProvider {
  private catalog?: { data: Catalog; until: number };
  constructor(
    private fetcher: typeof fetch = fetch,
    private now: () => number = Date.now,
  ) {}
  private async read(
    path: string,
    signal: AbortSignal,
    body?: unknown,
  ): Promise<unknown> {
    const response = await this.fetcher(API + path, {
      signal,
      redirect: "error",
      method: body ? "POST" : "GET",
      headers: {
        Accept: "application/json",
        ...(body ? { "Content-Type": "application/json" } : {}),
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
    if (!response.ok || !response.body) throw Error("DAM_PORTAL_UNAVAILABLE");
    const reader = response.body.getReader();
    let size = 0;
    const chunks: Uint8Array[] = [];
    try {
      while (true) {
        const next = await reader.read();
        if (next.done) break;
        size += next.value.length;
        if (size > 8_000_000) {
          await reader.cancel();
          throw Error("DAM_PORTAL_RESPONSE_TOO_LARGE");
        }
        chunks.push(next.value);
      }
    } finally {
      reader.releaseLock();
    }
    return JSON.parse(Buffer.concat(chunks).toString("utf8"));
  }
  async report(input: unknown): Promise<OfficialReport> {
    const query = priceQuery.parse(input),
      signal = AbortSignal.timeout(22_000);
    if (!this.catalog || this.catalog.until < this.now())
      this.catalog = {
        data: catalogSchema.parse(
          await this.read("common-all-dropdowns", signal),
        ).data,
        until: this.now() + 6 * 3600_000,
      };
    const catalog = this.catalog.data,
      selected = catalog.marketList.find(
        (m) => m.value === mappedMarkets[query.market],
      );
    if (!selected || selected.district_id !== 47)
      throw Error("DAM_MARKET_MAPPING_CHANGED");
    const market = MARKETS.find((m) => m.id === query.market)!;
    const empty: OfficialReport = {
      source: "Department of Agricultural Marketing",
      sourceId: "dam",
      sourceUrl: DAM_PORTAL,
      district: "Dhaka",
      market,
      date: query.date,
      requestedDate: query.date,
      basis: query.basis,
      currency: "BDT",
      fetchedAt: new Date(this.now()).toISOString(),
      stale: false,
      status: "no_data",
      availability: "not_published",
      prices: [],
    };
    const pull = async (date: string) => {
      const raw = await this.read(
        "crop-price-info/reports/price-report/market-daily-price-report",
        signal,
        {
          division_id: [selected.division_id],
          district_id: [selected.district_id],
          upazila_id: [],
          market_id: [selected.value],
          price_type_id: [query.basis === "retail" ? "Retail" : "Wholesale"],
          select_type: "Daily",
          year: 0,
          month_id: 0,
          week_id: 0,
          price_date: date,
        },
      );
      const envelope = z
        .object({ success: z.boolean(), data: z.array(rowSchema).optional() })
        .parse(raw);
      if (!envelope.success) {
        if ((raw as { message?: string }).message !== "data Not found!")
          throw Error("DAM_REPORT_REJECTED");
        return [];
      }
      if (!envelope.data) throw Error("DAM_REPORT_FORMAT");
      return envelope.data.flatMap((row) => {
        const min = Number(
            query.basis === "retail" ? row.r_lowestPrice : row.w_lowestPrice,
          ),
          max = Number(
            query.basis === "retail" ? row.r_highestPrice : row.w_highestPrice,
          );
        if (min === 0 && max === 0) return [];
        const commodity = catalog.commodityNameList.find(
            (c) => c.value === row.commodity_id,
          ),
          unit = catalog.measurementUnitList.find(
            (u) =>
              u.value ===
              (query.basis === "retail" ? row.unit_retail : row.unit_wholesale),
          ),
          group = catalog.commodityGroupList.find(
            (g) => g.value === row.com_grp_id,
          );
        if (
          !commodity ||
          !unit ||
          !Number.isFinite(min) ||
          !Number.isFinite(max) ||
          min <= 0 ||
          max < min
        )
          throw Error("DAM_PRICE_OR_UNIT_FORMAT");
        return [
          {
            commodity: commodity.text_en,
            commodityBn: commodity.text_bn,
            unit: unit.text_en,
            unitBn: unit.text_bn,
            group: group?.text_en || "",
            minimum: min,
            maximum: max,
          },
        ];
      });
    };
    let prices = await pull(query.date);
    if (prices.length)
      return { ...empty, prices, status: "published", availability: "fresh" };
    // The scroll endpoint only supplies candidate observation dates. Prices still
    // come from the requested market and basis, never from national averages.
    const scroll = z
      .object({
        success: z.literal(true),
        data: z.array(
          z.object({ price_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/) }),
        ),
      })
      .parse(
        await this.read(
          "crop-price-info/reports/price-report/daily-price-scroll",
          signal,
        ),
      );
    const dates = [...new Set(scroll.data.map((r) => r.price_date))]
      .filter(
        (d) =>
          d < query.date &&
          Date.parse(query.date) - Date.parse(d) <= 7 * 86400_000,
      )
      .sort()
      .reverse()
      .slice(0, 3);
    for (const date of dates) {
      prices = await pull(date);
      if (prices.length)
        return {
          ...empty,
          date,
          prices,
          status: "published",
          availability: "not_published",
        };
    }
    return empty;
  }
}
