import mongoose from "mongoose";
import { loadConfig } from "../config.js";
async function main() {
  const config = loadConfig();
  const client = new mongoose.mongo.MongoClient(config.MONGODB_URI, {
    serverSelectionTimeoutMS: 15000,
    connectTimeoutMS: 10000,
  });
  try {
    await client.connect();
    const db = client.db();
    await db.command({ ping: 1 });
    const hello = await client.db("admin").command({ hello: 1 });
    console.log(
      JSON.stringify({
        connected: true,
        database: db.databaseName,
        replicaSet: typeof hello.setName === "string",
        transactionsSupported: !!hello.setName || hello.msg === "isdbgrid",
      }),
    );
  } finally {
    await client.close();
  }
}
main().catch((error) => {
  const servers = error?.reason?.servers;
  const tlsFailure = servers instanceof Map && [...servers.values()].some(server =>
    /TLS|SSL/.test(String(server.error?.cause?.code || server.error?.code || "")));
  console.error(
    JSON.stringify({
      connected: false,
      error: error?.name || "DatabaseError",
      code: typeof error?.code === "number" ? error.code : undefined,
      diagnostic: tlsFailure ? "TLS_HANDSHAKE_FAILED" : error?.code === 18 ? "AUTHENTICATION_FAILED" : "CONNECTION_UNAVAILABLE",
      message:
        "Read-only connection check failed. Check Atlas network access, database user credentials and URI.",
    }),
  );
  process.exitCode = 1;
});
