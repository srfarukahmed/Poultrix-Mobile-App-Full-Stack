import mongoose from "mongoose";
import { createApp } from "./app.js";
import { loadConfig } from "./config.js";
import { connectDatabase } from "./db/connection.js";
import { startMailWorker } from "./modules/mail/worker.js";
import { MarketHub, startPriceWorker } from "./modules/market/hub.js";
async function main() {
  const config = loadConfig();
  await connectDatabase(config);
  const stopMail = startMailWorker(config);
  const marketHub = new MarketHub();
  const stopPrices = startPriceWorker(marketHub);
  const server = createApp(config, marketHub).listen(
    config.PORT,
    "0.0.0.0",
    () => console.log(`Poultrix API listening on port ${config.PORT}`),
  );
  let closing = false;
  const stop = () => {
    if (closing) return;
    closing = true;
    stopMail();
    stopPrices();
    const timeout = setTimeout(() => process.exit(1), 10000);
    timeout.unref();
    server.close(() => {
      void mongoose.disconnect().then(() => {
        clearTimeout(timeout);
        process.exit(0);
      });
    });
  };
  process.on("SIGTERM", stop);
  process.on("SIGINT", stop);
}
main().catch((error) => {
  console.error(
    error?.name === "ZodError"
      ? "Invalid server environment; check .env.example."
      : error?.message?.includes("replica")
        ? error.message
        : "Server startup failed. Check configuration and MongoDB availability.",
  );
  process.exitCode = 1;
});
