import mongoose from "mongoose";
import { loadConfig } from "../config.js";
import { connectDatabase } from "../db/connection.js";
import { provisionAdmin } from "./provision.js";
async function main() {
  const config = loadConfig();
  await connectDatabase(config);
  await provisionAdmin(
    process.env.ADMIN_EMAIL || "",
    process.env.ADMIN_NAME || "",
    process.env.ADMIN_PASSWORD || "",
  );
  console.log(
    "Administrator created. Remove ADMIN_PASSWORD from the environment after provisioning.",
  );
}
main()
  .catch((error) => {
    console.error(
      error?.code === 11000 ? "Account already exists." : error.message,
    );
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
