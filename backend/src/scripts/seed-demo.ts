import mongoose from "mongoose";
import { loadConfig } from "../config.js";
import { connectDatabase } from "../db/connection.js";
import { seedDemo } from "./provision.js";
async function main() {
  const config = loadConfig();
  if (
    config.NODE_ENV === "production" ||
    process.env.ALLOW_DEMO_SEED !== "true" ||
    !process.argv.includes("--confirm")
  )
    throw new Error(
      "Demo seeding requires development mode, ALLOW_DEMO_SEED=true and --confirm.",
    );
  await connectDatabase(config);
  await seedDemo(process.env.DEMO_PASSWORD || "");
  console.log(
    "Created four local demo accounts and sample records. No existing data was deleted.",
  );
}
main()
  .catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
