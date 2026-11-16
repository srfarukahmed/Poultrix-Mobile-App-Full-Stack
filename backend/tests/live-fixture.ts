import { MongoMemoryReplSet } from "mongodb-memory-server";
import { randomBytes } from "node:crypto";
import path from "node:path";
import mongoose from "mongoose";
import { loadConfig } from "../src/config.js";
import { connectDatabase } from "../src/db/connection.js";
import { seedDemo } from "../src/scripts/provision.js";
import { createApp } from "../src/app.js";
const mongo = await MongoMemoryReplSet.create({
  binary: { downloadDir: path.resolve(".cache/mongodb") },
  replSet: { count: 1, storageEngine: "wiredTiger" },
});
const config = loadConfig({
  NODE_ENV: "test",
  PORT: "5120",
  MONGODB_URI: mongo.getUri("poultrix_test_live"),
  ACCESS_TOKEN_SECRET: randomBytes(48).toString("hex"),
  MEDIA_SIGNING_SECRET: randomBytes(48).toString("hex"),
  PUBLIC_BASE_URL: "http://localhost:5120",
  CORS_ORIGINS: "http://localhost:8110",
  MEDIA_ROOT: path.resolve(".cache/live-media"),
});
await connectDatabase(config);
await seedDemo("Poultrix123!");
const server = createApp(config).listen(5120, "127.0.0.1", () =>
  console.log("Live MongoDB-backed test API ready on port 5120"),
);
async function stop() {
  server.close();
  await mongoose.disconnect();
  await mongo.stop();
  process.exit(0);
}
process.on("SIGINT", () => void stop());
process.on("SIGTERM", () => void stop());
