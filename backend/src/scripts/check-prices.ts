import { dhakaToday } from "../modules/market/service.js";
import { DamPortalProvider } from "../modules/market/dam.js";
import { TcbProvider } from "../modules/market/tcb.js";
const service = new DamPortalProvider();
try {
  const report =
    process.argv[2] === "tcb"
      ? await new TcbProvider().report(process.argv[3] || dhakaToday())
      : await service.report({
          ...(process.argv[2] ? { date: process.argv[2] } : {}),
          ...(process.argv[3] ? { market: process.argv[3] } : {}),
        });
  console.log(
    JSON.stringify(
      {
        connected: true,
        source: report.source,
        market: report.market.name,
        date: report.date,
        status: report.status,
        observations: report.prices.length,
        fetchedAt: report.fetchedAt,
        stale: report.stale,
        sample: report.prices.slice(0, 3),
      },
      null,
      2,
    ),
  );
} catch (error: any) {
  console.error(
    JSON.stringify({
      connected: false,
      code:
        error?.cause?.code ||
        error?.code ||
        (error?.name === "ZodError"
          ? "VALIDATION"
          : "PRICE_SOURCE_UNAVAILABLE"),
      message:
        "Official price source check failed. No sample prices were substituted.",
    }),
  );
  process.exitCode = 1;
}
