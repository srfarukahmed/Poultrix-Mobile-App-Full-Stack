import { z } from "zod";
import { HttpError } from "../../lib/errors.js";
import {
  MarketPriceService,
  priceQuery,
  dhakaToday,
  type OfficialReport,
} from "./service.js";
import { TcbProvider } from "./tcb.js";
import { DamPortalProvider } from "./dam.js";
import { MongoPriceStore, type PriceStore } from "./store.js";

const querySchema = z
  .object({
    source: z.enum(["dam", "tcb"]).default("dam"),
    date: priceQuery.shape.date,
    market: z.string().max(20).optional(),
    basis: z.enum(["retail", "wholesale"]).default("retail"),
  })
  .strict();
export class MarketHub {
  private cache = new Map<
    string,
    { report: OfficialReport | null; until: number; error: boolean }
  >();
  private pending = new Map<string, Promise<OfficialReport>>();
  constructor(
    private store: PriceStore = new MongoPriceStore(),
    private dam: Pick<MarketPriceService, "report"> = new DamPortalProvider(),
    private tcb: Pick<TcbProvider, "report"> = new TcbProvider(),
    private now: () => number = Date.now,
  ) {}
  async report(input: unknown): Promise<OfficialReport> {
    const query = querySchema.parse(input),
      source = query.source;
    const market =
      source === "tcb"
        ? "dhaka-city"
        : priceQuery.shape.market.parse(query.market);
    if (
      source === "tcb" &&
      (query.basis !== "retail" ||
        (query.market && query.market !== "dhaka-city"))
    )
      throw new HttpError(
        422,
        "VALIDATION",
        "TCB supports Dhaka city retail reports only.",
      );
    const key = `${source}/${market}/${query.basis}/${query.date}`;
    const cached = this.cache.get(key);
    if (cached && cached.until > this.now()) {
      if (!cached.report)
        throw new HttpError(
          503,
          "PRICE_SOURCE_UNAVAILABLE",
          "Official report unavailable.",
        );
      return structuredClone(cached.report);
    }
    if (!this.pending.has(key))
      this.pending.set(
        key,
        (async () => {
          const recent = await this.store.latest(
            source,
            market,
            query.basis,
            query.date,
          );
          if (recent && this.now() - Date.parse(recent.fetchedAt) < 600_000) {
            const result = {
              ...recent,
              sourceId: source,
              requestedDate: query.date,
              availability:
                recent.date < query.date
                  ? ("not_published" as const)
                  : ("fresh" as const),
            };
            this.remember(key, result, false);
            return result;
          }
          let result: OfficialReport;
          let unavailable = false;
          try {
            result =
              source === "dam"
                ? await this.dam.report({
                    market,
                    basis: query.basis,
                    date: query.date,
                  })
                : await this.tcb.report(query.date);
          } catch {
            unavailable = true;
            result = null as unknown as OfficialReport;
          }
          if (
            result?.status === "published" &&
            result.prices.length &&
            !result.stale
          ) {
            result = {
              ...result,
              sourceId: source,
              requestedDate: query.date,
              availability:
                result.date < query.date ? "not_published" : "fresh",
            };
            await this.store.save(result);
          } else {
            const saved = await this.store.latest(
              source,
              market,
              query.basis,
              query.date,
            );
            if (saved)
              result = {
                ...saved,
                sourceId: source,
                requestedDate: query.date,
                stale: true,
                availability:
                  unavailable || result?.stale
                    ? "source_unavailable"
                    : "not_published",
              };
            else if (unavailable) {
              this.remember(key, null, true);
              throw new HttpError(
                503,
                "PRICE_SOURCE_UNAVAILABLE",
                "Official report unavailable and no saved report exists.",
              );
            }
          }
          this.remember(key, result, unavailable);
          return result;
        })().finally(() => this.pending.delete(key)),
      );
    return structuredClone(await this.pending.get(key)!);
  }
  private remember(key: string, report: OfficialReport | null, error: boolean) {
    if (this.cache.size >= 200)
      this.cache.delete(this.cache.keys().next().value!);
    this.cache.set(key, {
      report,
      error,
      until: this.now() + (error || !report?.prices.length ? 60_000 : 600_000),
    });
  }
}
export function startPriceWorker(
  hub: Pick<MarketHub, "report"> = new MarketHub(),
) {
  let busy = false,
    stopped = false;
  const tick = async () => {
    if (busy || stopped) return;
    busy = true;
    try {
      const date = dhakaToday();
      const results = await Promise.allSettled([
        hub.report({ source: "dam", market: "263", date, basis: "retail" }),
        hub.report({
          source: "tcb",
          market: "dhaka-city",
          date,
          basis: "retail",
        }),
      ]);
      if (!stopped)
        console.log(
          JSON.stringify({
            event: "market-price-sync",
            sources: results.map((r, i) => ({
              source: i ? "tcb" : "dam",
              status:
                r.status === "fulfilled"
                  ? r.value.stale
                    ? "saved"
                    : r.value.status
                  : "unavailable",
            })),
          }),
        );
    } finally {
      busy = false;
    }
  };
  const startup = setTimeout(() => void tick().catch(() => {}), 1000);
  const interval = setInterval(() => void tick().catch(() => {}), 3_600_000);
  startup.unref();
  interval.unref();
  return () => {
    stopped = true;
    clearTimeout(startup);
    clearInterval(interval);
  };
}
