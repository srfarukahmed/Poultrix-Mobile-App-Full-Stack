import mongoose from "mongoose";
import { loadConfig } from "../config.js";
import { MarketHub } from "../modules/market/hub.js";
import { MarketReports } from "../modules/market/store.js";
const config = loadConfig();
try {
  await mongoose.connect(config.MONGODB_URI, {
    serverSelectionTimeoutMS: 15000,
  });
  await MarketReports.init();
  const hub = new MarketHub();
  const requested = process.argv[2];
  if (requested && !["dam", "tcb"].includes(requested))
    throw Error("Use dam or tcb");
  const results = await Promise.allSettled(
    (requested ? [requested] : ["dam", "tcb"]).map(async (source) => {
      const report = await hub.report({ source });
      return {
        source,
        reportDate: report.date,
        observations: report.prices.length,
        stale: report.stale,
        availability: report.availability,
      };
    }),
  );
  console.log(
    JSON.stringify(
      results.map((r) =>
        r.status === "fulfilled"
          ? r.value
          : {
              status: "unavailable",
              message: "Source unavailable or no verified report found.",
            },
      ),
      null,
      2,
    ),
  );
  if (results.some((r) => r.status === "rejected")) process.exitCode = 1;
} catch {
  console.error(
    "Price sync failed. Check database connection and source availability.",
  );
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
