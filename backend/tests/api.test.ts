import test, { before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import mongoose from "mongoose";
import { MongoMemoryReplSet } from "mongodb-memory-server";
import { randomUUID, randomBytes } from "node:crypto";
import path from "node:path";
import fs from "node:fs/promises";
import sharp from "sharp";
import net from "node:net";
import { startMailWorker } from "../src/modules/mail/worker.js";
import { tokenHash } from "../src/lib/passwords.js";
import { createApp } from "../src/app.js";
import { MarketHub } from "../src/modules/market/hub.js";
import { MarketReports, MongoPriceStore } from "../src/modules/market/store.js";
import type { OfficialReport } from "../src/modules/market/service.js";
import { loadConfig, type Config } from "../src/config.js";
import { connectDatabase } from "../src/db/connection.js";
import {
  Accounts,
  GoogleChallenges,
  Records,
  Meta,
  Sessions,
  Commands,
  Resets,
  Media,
  MailJobs,
} from "../src/db/models.js";
import { seedDemo } from "../src/scripts/provision.js";
import {signImages} from "../src/modules/workspace/snapshot.js";
import {
  saveRecord,
  cartChange,
  checkout,
  transition,
  stock,
  birds,
} from "../src/domain/index.js";
import type { Workspace, User, Entity } from "../src/domain/types.js";

let mongo: MongoMemoryReplSet,
  app: ReturnType<typeof createApp>,
  config: Config;
const demoPassword = "Poultrix123!";
before(
  async () => {
    mongo = await MongoMemoryReplSet.create({
      binary: { downloadDir: path.resolve(".cache/mongodb") },
      replSet: { count: 1, storageEngine: "wiredTiger" },
    });
    config = loadConfig({
      NODE_ENV: "test",
      MONGODB_URI: mongo.getUri("poultrix_test_" + randomUUID()),
      ACCESS_TOKEN_SECRET: randomBytes(48).toString("hex"),
      MEDIA_SIGNING_SECRET: randomBytes(48).toString("hex"),
      PUBLIC_BASE_URL: "http://localhost:5000",
      MEDIA_ROOT: path.resolve(".cache/test-media"),
    });
    await connectDatabase(config);
    app = createApp(config);
  },
  { timeout: 240000 },
);
beforeEach(async () => {
  assert.match(mongoose.connection.name, /^poultrix_test_/);
  await mongoose.connection.db!.collection("media_blobs.files").deleteMany({});
  await mongoose.connection.db!.collection("media_blobs.chunks").deleteMany({});
  for (const model of [
    GoogleChallenges,
    MarketReports,
    Records,
    Accounts,
    Sessions,
    Commands,
    Resets,
    Media,
    MailJobs,
  ])
    await mongoose.connection
      .db!.collection(model.collection.name)
      .deleteMany({});
  await Meta.updateOne({ _id: "global" }, { $set: { revision: 0 } });
  await seedDemo(demoPassword);
});
after(async () => {
  await mongoose.disconnect();
  await mongo?.stop();
});
async function login(role = "user") {
  const result = await request(app)
    .post("/api/v1/auth/login")
    .send({ email: `faruk@${role}.com`, password: demoPassword });
  assert.equal(result.status, 200, JSON.stringify(result.body));
  return result.body as {
    accessToken: string;
    refreshToken: string;
    user: User;
    workspace: Workspace;
  };
}
const bearer = (token: string) => ({ Authorization: `Bearer ${token}` });
function diff(before: Workspace, next: Workspace) {
  const changes: any[] = [];
  for (const k of Object.keys(next)) {
    if (!Array.isArray(next[k]) || k === "audit") continue;
    const old = before[k] as Entity[],
      rows = next[k] as Entity[];
    for (const r of old)
      if (!rows.some((x) => x.id === r.id))
        changes.push({ collection: k, id: r.id, operation: "delete" });
    for (const r of rows)
      if (JSON.stringify(old.find((x) => x.id === r.id)) !== JSON.stringify(r))
        changes.push({
          collection: k,
          id: r.id,
          operation: old.some((x) => x.id === r.id) ? "update" : "create",
          data: r,
        });
  }
  return changes;
}
async function commit(
  session: Awaited<ReturnType<typeof login>>,
  next: Workspace,
  reason?: string,
) {
  const result = await request(app)
    .post("/api/v1/workspace/commands")
    .set(bearer(session.accessToken))
    .send({
      revision: session.workspace.revision,
      requestId: randomUUID(),
      changes: diff(session.workspace, next),
      reason,
    });
  return result;
}
async function refreshed(s: Awaited<ReturnType<typeof login>>) {
  const result = await request(app)
    .get("/api/v1/workspace")
    .set(bearer(s.accessToken));
  assert.equal(result.status, 200);
  s.workspace = result.body;
  return s;
}

test("official market snapshots persist in MongoDB and remain available through the API after service recreation", async () => {
  const report: OfficialReport = {
    source: "Trading Corporation of Bangladesh",
    sourceId: "tcb",
    sourceUrl: "https://tcb.gov.bd/pages/daily-rmps/report",
    district: "Dhaka",
    market: {
      id: "dhaka-city",
      name: "Dhaka city markets",
      nameBn: "ঢাকা মহানগরীর বাজার",
    },
    date: "2025-01-15",
    basis: "retail",
    currency: "BDT",
    fetchedAt: "2025-01-15T12:00:00Z",
    stale: false,
    status: "published",
    prices: [
      { commodity: "Rice", unit: "kg", group: "", minimum: 60, maximum: 65 },
    ],
  };
  const session = await login();
  const live = createApp(
    config,
    new MarketHub(new MongoPriceStore(), undefined, {
      report: async () => report,
    }),
  );
  const result = await request(live)
    .get("/api/v1/market-prices?source=tcb&date=2025-01-16")
    .set(bearer(session.accessToken));
  assert.equal(result.status, 200, JSON.stringify(result.body));
  assert.equal(result.body.date, "2025-01-15");
  assert.equal(await MarketReports.countDocuments(), 1);
  const offline = createApp(
    config,
    new MarketHub(new MongoPriceStore(), undefined, {
      report: async () => {
        throw Error("source offline");
      },
    }),
  );
  const saved = await request(offline)
    .get("/api/v1/market-prices?source=tcb&date=2025-01-16")
    .set(bearer(session.accessToken));
  assert.equal(saved.status, 200);
  assert.equal(saved.body.stale, true);
  assert.equal(saved.body.availability, "source_unavailable");
  assert.equal(saved.body.fetchedAt, report.fetchedAt);
  assert.equal(saved.body.prices[0].minimum, 60);
  const wrongMarket = await request(offline)
    .get("/api/v1/market-prices?source=tcb&market=263&date=2025-01-16")
    .set(bearer(session.accessToken));
  assert.equal(wrongMarket.status, 422);
});

test("official market endpoints require authentication and allow every platform role", async () => {
  assert.equal((await request(app).get("/api/v1/market-prices")).status, 401);
  assert.equal(
    (await request(app).get("/api/v1/market-prices/markets")).status,
    401,
  );
  for (const role of ["user", "seller", "buyer", "admin"]) {
    const session = await login(role);
    const result = await request(app)
      .get("/api/v1/market-prices/markets")
      .set(bearer(session.accessToken));
    assert.equal(result.status, 200);
    assert.equal(result.body.district, "Dhaka");
    assert.equal(result.body.markets.length, 4);
    assert.equal(
      (
        await request(app)
          .get("/api/v1/market-prices?date=2025-02-30")
          .set(bearer(session.accessToken))
      ).status,
      422,
    );
  }
});

test("public registration cannot grant Admin; credentials never enter snapshots", async () => {
  const bad = await request(app).post("/api/v1/auth/register").send({
    name: "Attacker",
    email: "admin@test.com",
    password: demoPassword,
    role: "Admin",
  });
  assert.equal(bad.status, 422);
  const result = await request(app).post("/api/v1/auth/register").send({
    name: "New Farmer",
    email: "new@test.com",
    password: demoPassword,
    role: "Farmer",
  });
  assert.equal(result.status, 201);
  assert.equal(result.body.user.role, "Farmer");
  assert.ok(!JSON.stringify(result.body).includes("passwordHash"));
  assert.ok(!JSON.stringify(result.body).includes(demoPassword));
  assert.equal(result.body.workspace.feedUnitVersion, 2);
  const unknown = await request(app)
    .post("/api/v1/auth/login")
    .send({ email: "missing@test.com", password: "incorrect" });
  const wrong = await request(app)
    .post("/api/v1/auth/login")
    .send({ email: "faruk@user.com", password: "incorrect" });
  assert.equal(unknown.status, 401);
  assert.deepEqual(unknown.body.error.code, wrong.body.error.code);
});
test("role snapshots hide private farms and counterpart email addresses; sellers cannot write farms", async () => {
  const seller = await login("seller"),
    buyer = await login("buyer"),
    farmer = await login();
  assert.equal(seller.workspace.farms.length, 0);
  assert.equal(buyer.workspace.farms.length, 0);
  assert.ok(farmer.workspace.farms.length > 0);
  assert.ok(buyer.workspace.products.length > 0);
  assert.ok(
    buyer.workspace.products.every(
      (p) => !p.batchId && typeof p.availableQuantity === "number",
    ),
  );
  assert.equal(buyer.workspace.users.find((u) => u.id === "seller")?.email, "");
  const result = await request(app)
    .post("/api/v1/workspace/commands")
    .set(bearer(seller.accessToken))
    .send({
      revision: seller.workspace.revision,
      requestId: randomUUID(),
      changes: [
        {
          collection: "farms",
          id: "illegal",
          operation: "create",
          data: {
            id: "illegal",
            owner: "seller",
            name: "Fake",
            location: "Dhaka",
            type: "Layer",
            contact: "123",
          },
        },
      ],
    });
  assert.equal(result.status, 403);
  assert.equal(await Records.countDocuments({ kind: "farms" }), 1);
});
test("farm creation preserves client IDs, rejects foreign references and logs bag consumption atomically", async () => {
  const s = await login();
  let next = saveRecord(s.workspace, s.user, "farms", {
    name: "New farm",
    location: "Dhaka",
    type: "Sonali",
    contact: "01711111111",
  });
  let result = await commit(s, next);
  assert.equal(result.status, 200, JSON.stringify(result.body));
  assert.ok(result.body.farms.some((r: Entity) => r.id === next.farms[0].id));
  s.workspace = result.body;
  next = saveRecord(s.workspace, s.user, "logs", {
    batchId: "batch1",
    date: new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Dhaka" }),
    feedId: "feed1",
    feed: 1.25,
    mortality: 2,
  });
  result = await commit(s, next);
  assert.equal(result.status, 200, JSON.stringify(result.body));
  assert.equal(stock(result.body, "feed", "feed1"), 8.75);
  assert.equal(birds(result.body, "batch1"), 998);
  const before = await Meta.findById("global").lean();
  const invalid = {
    collection: "sheds",
    id: "bad-shed",
    operation: "create",
    data: {
      id: "bad-shed",
      owner: "farmer",
      name: "Wrong owner farm",
      farmId: "does-not-exist",
      capacity: 100,
      status: "Available",
    },
  };
  result = await request(app)
    .post("/api/v1/workspace/commands")
    .set(bearer(s.accessToken))
    .send({
      revision: result.body.revision,
      requestId: randomUUID(),
      changes: [invalid],
    });
  assert.equal(result.status, 422);
  assert.equal(
    (await Meta.findById("global").lean())?.revision,
    before?.revision,
  );
});
test("idempotency returns the original result; stale and reused-different requests cannot overwrite data", async () => {
  const s = await login(),
    next = saveRecord(s.workspace, s.user, "farms", {
      name: "Exactly once",
      location: "Dhaka",
      type: "Broiler",
      contact: "123",
    });
  const body = {
    revision: s.workspace.revision,
    requestId: randomUUID(),
    changes: diff(s.workspace, next),
  };
  const first = await request(app)
    .post("/api/v1/workspace/commands")
    .set(bearer(s.accessToken))
    .send(body);
  assert.equal(first.status, 200);
  const again = await request(app)
    .post("/api/v1/workspace/commands")
    .set(bearer(s.accessToken))
    .send(body);
  assert.equal(again.status, 200);
  assert.equal(first.body.revision, again.body.revision);
  assert.equal(
    await Records.countDocuments({
      kind: "farms",
      "data.name": "Exactly once",
    }),
    1,
  );
  const changed = await request(app)
    .post("/api/v1/workspace/commands")
    .set(bearer(s.accessToken))
    .send({ ...body, action: "different" });
  assert.equal(changed.status, 409);
  const stale = await request(app)
    .post("/api/v1/workspace/commands")
    .set(bearer(s.accessToken))
    .send({ ...body, requestId: randomUUID() });
  assert.equal(stale.status, 409);
});
test("buyer checkout derives seller, price and totals; reservation and dispatch are canonical", async () => {
  const b = await login("buyer");
  let r = await commit(b, cartChange(b.workspace, b.user, "prod2", 2));
  assert.equal(r.status, 200, JSON.stringify(r.body));
  b.workspace = r.body;
  const orderProposal = checkout(b.workspace, b.user, "Dhaka delivery address");
  r = await commit(b, orderProposal);
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.equal(r.body.orders[0].total, 700);
  assert.equal(r.body.orders[0].owner, "seller");
  assert.equal(r.body.cart.length, 0);
  const seller = await login("seller");
  let order = seller.workspace.orders[0];
  for (const status of ["Accepted", "Preparing", "Dispatched", "Delivered"]) {
    r = await commit(
      seller,
      transition(seller.workspace, seller.user, order.id, status),
    );
    assert.equal(r.status, 200, JSON.stringify(r.body));
    seller.workspace = r.body;
  }
  assert.equal(
    seller.workspace.products.find((p) => p.id === "prod2")!.quantity,
    78,
  );
  await refreshed(b);
  r = await commit(b, transition(b.workspace, b.user, order.id, "Completed"));
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.equal(r.body.orders[0].status, "Completed");
});
test("tampered checkout totals, forged owners and client audit rows are rejected", async () => {
  const b = await login("buyer");
  let r = await commit(b, cartChange(b.workspace, b.user, "prod2", 1));
  assert.equal(r.status, 200);
  b.workspace = r.body;
  const next = checkout(b.workspace, b.user, "Dhaka address");
  next.orders[0].total = 1;
  r = await commit(b, next);
  assert.equal(r.status, 403);
  assert.equal(await Records.countDocuments({ kind: "orders" }), 0);
  const f = await login();
  r = await request(app)
    .post("/api/v1/workspace/commands")
    .set(bearer(f.accessToken))
    .send({
      revision: f.workspace.revision,
      requestId: randomUUID(),
      changes: [
        {
          collection: "audit",
          id: "forged",
          operation: "create",
          data: { id: "forged", owner: "admin" },
        },
      ],
    });
  assert.equal(r.status, 403);
});
test("refresh rotation detects replay and logout revokes access immediately", async () => {
  const s = await login();
  const rotated = await request(app)
    .post("/api/v1/auth/refresh")
    .send({ refreshToken: s.refreshToken });
  assert.equal(rotated.status, 200);
  const replay = await request(app)
    .post("/api/v1/auth/refresh")
    .send({ refreshToken: s.refreshToken });
  assert.equal(replay.status, 401);
  const killed = await request(app)
    .get("/api/v1/workspace")
    .set(bearer(rotated.body.accessToken));
  assert.equal(killed.status, 401);
  const fresh = await login();
  assert.equal(
    (
      await request(app)
        .post("/api/v1/auth/logout")
        .send({ refreshToken: fresh.refreshToken })
    ).status,
    204,
  );
  assert.equal(
    (await request(app).get("/api/v1/workspace").set(bearer(fresh.accessToken)))
      .status,
    401,
  );
});
test("a refresh token cannot cross a credential version even if bulk revocation missed an in-flight session", async () => {
  const old = await login();
  await Accounts.updateOne({ _id: old.user.id }, { $inc: { authVersion: 1 } });
  const result = await request(app)
    .post("/api/v1/auth/refresh")
    .send({ refreshToken: old.refreshToken });
  assert.equal(result.status, 401);
  assert.equal(
    (await Sessions.findOne({ userId: old.user.id }).lean())?.revoked,
    true,
  );
  const fresh = await login();
  assert.equal(
    (await request(app).get("/api/v1/workspace").set(bearer(fresh.accessToken)))
      .status,
    200,
  );
});

test("password change requires the current password and revokes every existing session", async () => {
  const first = await login(),
    second = await login();
  await request(app)
    .post("/api/v1/auth/recover")
    .send({ email: first.user.email });
  const pending = await MailJobs.findOne().lean();
  const oldResetToken = new URL(
    pending!.text!.split("\n").find((line) => line.startsWith("http"))!,
  ).searchParams.get("token");
  const wrong = await request(app)
    .post("/api/v1/auth/password")
    .set(bearer(first.accessToken))
    .send({ currentPassword: "incorrect", newPassword: "UpdatedPassword123!" });
  assert.equal(wrong.status, 401);
  const changed = await request(app)
    .post("/api/v1/auth/password")
    .set(bearer(first.accessToken))
    .send({
      currentPassword: demoPassword,
      newPassword: "UpdatedPassword123!",
    });
  assert.equal(changed.status, 204);
  assert.equal(
    (
      await request(app)
        .post("/api/v1/auth/reset")
        .send({ token: oldResetToken, newPassword: "MustNotReplace123!" })
    ).status,
    400,
  );
  for (const session of [first, second]) {
    assert.equal(
      (
        await request(app)
          .get("/api/v1/workspace")
          .set(bearer(session.accessToken))
      ).status,
      401,
    );
    assert.equal(
      (
        await request(app)
          .post("/api/v1/auth/refresh")
          .send({ refreshToken: session.refreshToken })
      ).status,
      401,
    );
  }
  assert.equal(
    (
      await request(app)
        .post("/api/v1/auth/login")
        .send({ email: "faruk@user.com", password: demoPassword })
    ).status,
    401,
  );
  assert.equal(
    (
      await request(app)
        .post("/api/v1/auth/login")
        .send({ email: "faruk@user.com", password: "UpdatedPassword123!" })
    ).status,
    200,
  );
});

test("password recovery is non-enumerating, one time and revokes existing sessions", async () => {
  const s = await login();
  const found = await request(app)
    .post("/api/v1/auth/recover")
    .send({ email: "faruk@user.com" });
  const missing = await request(app)
    .post("/api/v1/auth/recover")
    .send({ email: "absent@test.com" });
  assert.equal(found.status, 200);
  assert.deepEqual(found.body, missing.body);
  const job = await MailJobs.findOne().lean();
  assert.ok(job?.text);
  const token = new URL(
    job!.text!.split("\n").find((line) => line.startsWith("http"))!,
  ).searchParams.get("token")!;
  const sibling = randomBytes(32).toString("hex");
  await Resets.create({
    hash: tokenHash(sibling),
    userId: s.user.id,
    expiresAt: new Date(Date.now() + 1800000),
  });
  const savedReset = await Resets.findOne({ hash: tokenHash(token) }).lean();
  assert.equal(job!.expiresAt!.getTime(), savedReset!.expiresAt!.getTime());
  assert.equal(
    (
      await request(app)
        .post("/api/v1/auth/reset")
        .send({ token, newPassword: "Replacement123!" })
    ).status,
    204,
  );
  assert.equal(
    (
      await request(app)
        .post("/api/v1/auth/reset")
        .send({ token, newPassword: "Another123!" })
    ).status,
    400,
  );
  assert.equal(
    (
      await request(app)
        .post("/api/v1/auth/reset")
        .send({ token: sibling, newPassword: "MustNotReplace123!" })
    ).status,
    400,
  );
  assert.equal(
    (await request(app).get("/api/v1/workspace").set(bearer(s.accessToken)))
      .status,
    401,
  );
  assert.equal(
    (
      await request(app)
        .post("/api/v1/auth/login")
        .send({ email: "faruk@user.com", password: "Replacement123!" })
    ).status,
    200,
  );
});
test("admin-only moderation requires a reason and suspension invalidates the target session", async () => {
  const a = await login("admin"),
    b = await login("buyer");
  let next = structuredClone(a.workspace);
  next.users.find((u) => u.id === "buyer")!.status = "Suspended";
  let r = await commit(a, next);
  assert.equal(r.status, 422);
  r = await commit(a, next, "Policy violation reviewed");
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.equal(
    (await request(app).get("/api/v1/workspace").set(bearer(b.accessToken)))
      .status,
    401,
  );
  assert.ok(r.body.audit.some((e: Entity) => e.owner === "admin"));
});
test("media validates bytes, canonicalizes signed URLs and enforces ownership", async () => {
  const s = await login();
  const image = await sharp({
    create: { width: 8, height: 8, channels: 3, background: "#aaddff" },
  })
    .png()
    .toBuffer();
  let r = await request(app)
    .post("/api/v1/media")
    .set(bearer(s.accessToken))
    .send({
      base64: image.toString("base64"),
      mimeType: "image/png",
      fileName: "image.png",
    });
  assert.equal(r.status, 201, JSON.stringify(r.body));
  const url = new URL(r.body.url);
  const get = await request(app).get(url.pathname + url.search);
  assert.equal(get.status, 200);
  assert.match(get.headers["content-type"], /image\/jpeg/);
  assert.equal(
    (
      await request(app).get(
        url.pathname + "?expires=0&signature=" + "0".repeat(64),
      )
    ).status,
    403,
  );
  const next = structuredClone(s.workspace);
  next.users.find((u) => u.id === s.user.id)!.photo = r.body.url;
  r = await commit(s, next);
  assert.equal(r.status, 200, JSON.stringify(r.body));
  const other = await login("buyer");
  const evil = structuredClone(other.workspace);
  evil.users.find((u) => u.id === other.user.id)!.photo = r.body.users.find(
    (u: User) => u.id === s.user.id,
  ).photo;
  assert.equal((await commit(other, evil)).status, 403);
  assert.equal(
    (
      await request(app)
        .post("/api/v1/media")
        .set(bearer(s.accessToken))
        .send({
          base64: Buffer.from("not an image").toString("base64"),
          mimeType: "image/png",
          fileName: "bad.png",
        })
    ).status,
    422,
  );
});
test("two requests from the same revision cannot overspend or overwrite each other", async () => {
  const s = await login();
  const create = (name: string) => ({
    revision: s.workspace.revision,
    requestId: randomUUID(),
    changes: diff(
      s.workspace,
      saveRecord(s.workspace, s.user, "farms", {
        name,
        location: "Dhaka",
        type: "Layer",
        contact: "123",
      }),
    ),
  });
  const replies = await Promise.all([
    request(app)
      .post("/api/v1/workspace/commands")
      .set(bearer(s.accessToken))
      .send(create("Concurrent A")),
    request(app)
      .post("/api/v1/workspace/commands")
      .set(bearer(s.accessToken))
      .send(create("Concurrent B")),
  ]);
  assert.deepEqual(replies.map((r) => r.status).sort(), [200, 409]);
  assert.equal(await Records.countDocuments({ kind: "farms" }), 2);
});

test("only the seller can append manual payment records", async () => {
  const buyer = await login("buyer");
  let r = await commit(
    buyer,
    cartChange(buyer.workspace, buyer.user, "prod1", 30),
  );
  assert.equal(r.status, 200);
  buyer.workspace = r.body;
  r = await commit(
    buyer,
    checkout(buyer.workspace, buyer.user, "Dhaka delivery"),
  );
  assert.equal(r.status, 200);
  const farmer = await login();
  const order = farmer.workspace.orders[0];
  let next = structuredClone(farmer.workspace);
  next.orders[0].paid = 100;
  next.orders[0].payments = [
    {
      amount: 100,
      reference: "Cash receipt 001",
      by: "farmer",
      date: new Date().toISOString(),
    },
  ];
  r = await commit(farmer, next);
  assert.equal(r.status, 200, JSON.stringify(r.body));
  farmer.workspace = r.body;
  assert.equal(r.body.orders[0].paid, 100);
  await refreshed(buyer);
  next = structuredClone(buyer.workspace);
  next.orders[0].paid = 200;
  next.orders[0].payments.push({
    amount: 100,
    reference: "forged",
    by: "buyer",
    date: new Date().toISOString(),
  });
  r = await commit(buyer, next);
  assert.equal(r.status, 403);
  assert.equal(
    (await Records.findOne({ kind: "orders", key: order.id }).lean())?.data
      .paid,
    100,
  );
});
test("task completion creates the next recurring task from server-controlled data", async () => {
  const s = await login();
  const next = structuredClone(s.workspace),
    task = next.tasks[0];
  task.status = "Completed";
  task.completedAt = new Date().toISOString();
  const date = new Date(task.date + "T12:00:00Z");
  date.setUTCDate(date.getUTCDate() + 1);
  next.tasks.push({
    ...task,
    id: randomUUID(),
    status: "Pending",
    date: date.toISOString().slice(0, 10),
    completedAt: undefined,
  });
  const r = await commit(s, next);
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.equal(r.body.tasks.length, 2);
  assert.equal(
    r.body.tasks.find((t: Entity) => t.id === "task1").status,
    "Completed",
  );
});
test("product publication is admin-only and a seller cannot self-publish or use protected fields", async () => {
  const seller = await login("seller");
  const existing = seller.workspace.products.find((p) => p.id === "prod2")!;
  const next = saveRecord(
    seller.workspace,
    seller.user,
    "products",
    { ...existing, description: "Updated description" },
    existing.id,
  );
  const r = await commit(seller, next);
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.equal(
    r.body.products.find((p: Entity) => p.id === "prod2").status,
    "Pending Review",
  );
  seller.workspace = r.body;
  const forged = structuredClone(seller.workspace);
  forged.products.find((p) => p.id === "prod2")!.status = "Published";
  assert.equal((await commit(seller, forged)).status, 403);
  const admin = await login("admin");
  const approved = structuredClone(admin.workspace);
  approved.products.find((p) => p.id === "prod2")!.status = "Published";
  assert.equal(
    (await commit(admin, approved, "Listing details reviewed")).status,
    200,
  );
});
test("malformed dates and secret/mass-assignment payloads fail without a partial write", async () => {
  const s = await login();
  const bad = {
    collection: "logs",
    id: "invalid-date",
    operation: "create",
    data: {
      id: "invalid-date",
      owner: "farmer",
      batchId: "batch1",
      feedId: "feed1",
      date: "2026-02-31",
      feed: 1,
      mortality: 0,
    },
  };
  let r = await request(app)
    .post("/api/v1/workspace/commands")
    .set(bearer(s.accessToken))
    .send({
      revision: s.workspace.revision,
      requestId: randomUUID(),
      changes: [bad],
    });
  assert.equal(r.status, 422);
  assert.equal(await Records.countDocuments({ kind: "logs" }), 0);
  const next = structuredClone(s.workspace);
  next.users.find((u) => u.id === s.user.id)!.role = "Admin";
  r = await commit(s, next);
  assert.equal(r.status, 403);
  const payload = JSON.parse(JSON.stringify(bad));
  payload.data.password = "injected";
  r = await request(app)
    .post("/api/v1/workspace/commands")
    .set(bearer(s.accessToken))
    .send({
      revision: s.workspace.revision,
      requestId: randomUUID(),
      changes: [payload],
    });
  assert.equal(r.status, 422);
});

test("final live-weight invoices require buyer acknowledgement and dispatch deducts birds once", async () => {
  const f = await login();
  let next = saveRecord(f.workspace, f.user, "products", {
    name: "Live flock listing",
    category: "Live birds",
    description: "Farm birds",
    price: 100,
    quantity: 100,
    unit: "bird",
    minimum: 1,
    location: "Gazipur",
    delivery: "Pickup",
    date: new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Dhaka" }),
    batchId: "batch1",
  });
  let r = await commit(f, next);
  assert.equal(r.status, 200, JSON.stringify(r.body));
  const productId = r.body.products.find(
    (p: Entity) => p.name === "Live flock listing",
  ).id;
  const a = await login("admin");
  next = structuredClone(a.workspace);
  next.products.find((p) => p.id === productId)!.status = "Published";
  r = await commit(a, next, "Reviewed live bird listing");
  assert.equal(r.status, 200, JSON.stringify(r.body));
  const b = await login("buyer");
  r = await commit(b, cartChange(b.workspace, b.user, productId, 3));
  assert.equal(r.status, 200);
  b.workspace = r.body;
  r = await commit(b, checkout(b.workspace, b.user, "Pickup address Gazipur"));
  assert.equal(r.status, 200, JSON.stringify(r.body));
  await refreshed(f);
  const order = f.workspace.orders.find((o) => o.productId === productId)!;
  for (const status of ["Accepted", "Preparing"]) {
    r = await commit(f, transition(f.workspace, f.user, order.id, status));
    assert.equal(r.status, 200, JSON.stringify(r.body));
    f.workspace = r.body;
  }
  next = structuredClone(f.workspace);
  next.orders.find((o) => o.id === order.id)!.settlement = {
    kg: 10.15,
    rate: 75.25,
    original: 300,
    acknowledged: false,
  };
  r = await commit(f, next);
  assert.equal(r.status, 200, JSON.stringify(r.body));
  f.workspace = r.body;
  const forged = structuredClone(f.workspace);
  forged.orders.find((o) => o.id === order.id)!.status = "Dispatched";
  r = await commit(f, forged);
  assert.equal(r.status, 422);
  await refreshed(b);
  next = structuredClone(b.workspace);
  const invoice = next.orders.find((o) => o.id === order.id)!;
  invoice.settlement.acknowledged = true;
  invoice.total = 10.15 * 75.25;
  invoice.history.push({
    status: "Final weight accepted",
    date: new Date().toISOString(),
  });
  r = await commit(b, next);
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.equal(
    r.body.orders.find((o: Entity) => o.id === order.id).total,
    763.79,
  );
  await refreshed(f);
  r = await commit(f, transition(f.workspace, f.user, order.id, "Dispatched"));
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.equal(birds(r.body, "batch1"), 997);
});

test("idempotent replies cannot restore a previous role’s private workspace", async () => {
  const f = await login();
  const next = saveRecord(f.workspace, f.user, "farms", {
    name: "Private before role change",
    location: "Dhaka",
    type: "Layer",
    contact: "123",
  });
  const body = {
    revision: f.workspace.revision,
    requestId: randomUUID(),
    changes: diff(f.workspace, next),
  };
  assert.equal(
    (
      await request(app)
        .post("/api/v1/workspace/commands")
        .set(bearer(f.accessToken))
        .send(body)
    ).status,
    200,
  );
  const admin = await login("admin"),
    changed = structuredClone(admin.workspace);
  changed.users.find((u) => u.id === "farmer")!.role = "Buyer";
  assert.equal(
    (await commit(admin, changed, "Role reassignment reviewed")).status,
    200,
  );
  const current = await login();
  assert.equal(current.user.role, "Buyer");
  assert.equal(current.workspace.farms.length, 0);
  const replay = await request(app)
    .post("/api/v1/workspace/commands")
    .set(bearer(current.accessToken))
    .send(body);
  assert.equal(replay.status, 409);
  assert.ok(
    !JSON.stringify(replay.body).includes("Private before role change"),
  );
});
test("a suspended seller cannot receive checkout from an existing cart", async () => {
  const b = await login("buyer");
  const added = await commit(b, cartChange(b.workspace, b.user, "prod2", 1));
  assert.equal(added.status, 200);
  b.workspace = added.body;
  const a = await login("admin"),
    next = structuredClone(a.workspace);
  next.users.find((u) => u.id === "seller")!.status = "Suspended";
  assert.equal(
    (await commit(a, next, "Trading account suspended")).status,
    200,
  );
  await refreshed(b);
  assert.equal(
    b.workspace.products.find((p) => p.id === "prod2")!.availableQuantity,
    0,
  );
  const staleClient = structuredClone(b.workspace);
  staleClient.products.find((p) => p.id === "prod2")!.availableQuantity = 80;
  const order = checkout(staleClient, b.user, "Dhaka address");
  const result = await commit(b, order);
  assert.equal(result.status, 422);
  assert.equal(await Records.countDocuments({ kind: "orders" }), 0);
});

test("incorrect scalar field types are validation errors and never commit a partial write", async () => {
  const session = await login();
  for (const [collection, data] of [
    [
      "farms",
      { name: 42, location: "Dhaka", type: "Sonali", contact: "01700000000" },
    ],
    [
      "feed",
      {
        name: "Invalid bag type",
        brand: "Supplier",
        lot: "INVALID",
        date: "2026-11-16",
        expiry: "2028-12-31",
        bags: true,
        cost: 100,
      },
    ],
  ] as const) {
    const id = randomUUID();
    const result = await request(app)
      .post("/api/v1/workspace/commands")
      .set(bearer(session.accessToken))
      .send({
        revision: session.workspace.revision,
        requestId: randomUUID(),
        changes: [
          {
            collection,
            id,
            operation: "create",
            data: { ...data, id, owner: session.user.id },
          },
        ],
      });
    assert.equal(result.status, 422, JSON.stringify(result.body));
    assert.equal(
      await Records.countDocuments({ kind: collection, key: id }),
      0,
    );
  }
  const latest = await request(app)
    .get("/api/v1/workspace")
    .set(bearer(session.accessToken));
  assert.equal(latest.body.revision, session.workspace.revision);
});

test("records and sessions survive a database reconnect and API recreation", async () => {
  const session = await login();
  const farm = saveRecord(session.workspace, session.user, "farms", {
    name: "Persisted after reconnect",
    location: "Dhaka",
    type: "Sonali",
    contact: "01712345678",
  });
  const saved = await commit(session, farm);
  assert.equal(saved.status, 200);
  await mongoose.disconnect();
  await connectDatabase(config);
  app = createApp(config);
  const read = await request(app)
    .get("/api/v1/workspace")
    .set(bearer(session.accessToken));
  assert.equal(read.status, 200);
  assert.equal(read.body.revision, saved.body.revision);
  assert.ok(
    read.body.farms.some(
      (row: Entity) => row.name === "Persisted after reconnect",
    ),
  );
});

test("SMTP outbox worker delivers only to a local test sink and marks the job sent", async () => {
  let received = "";
  const sockets = new Set<net.Socket>();
  const server = net.createServer((socket) => {
    sockets.add(socket);
    socket.on("close", () => sockets.delete(socket));
    socket.setEncoding("utf8");
    socket.write("220 localhost ESMTP\r\n");
    let buffer = "",
      inData = false;
    socket.on("data", (chunk) => {
      buffer += chunk;
      let end;
      while ((end = buffer.indexOf("\r\n")) >= 0) {
        const line = buffer.slice(0, end);
        buffer = buffer.slice(end + 2);
        if (inData) {
          if (line === ".") {
            inData = false;
            socket.write("250 accepted\r\n");
          } else received += line + "\n";
          continue;
        }
        if (/^EHLO/i.test(line))
          socket.write("250-localhost\r\n250 SIZE 1000000\r\n");
        else if (/^HELO|MAIL FROM|RCPT TO|RSET|NOOP/i.test(line))
          socket.write("250 ok\r\n");
        else if (/^DATA/i.test(line)) {
          inData = true;
          socket.write("354 send message\r\n");
        } else if (/^QUIT/i.test(line)) {
          socket.end("221 bye\r\n");
        } else socket.write("250 ok\r\n");
      }
    });
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const port = (server.address() as net.AddressInfo).port;
  const job = await MailJobs.create({
    to: "test@example.com",
    subject: "Poultrix local test",
    text: "Local recovery delivery check",
    expiresAt: new Date(Date.now() + 60000),
  });
  const stop = startMailWorker({
    ...config,
    SMTP_HOST: "127.0.0.1",
    SMTP_PORT: port,
    SMTP_SECURE: "false",
  });
  try {
    const end = Date.now() + 7000;
    let sent = false;
    while (Date.now() < end) {
      if ((await MailJobs.findById(job._id).lean())?.status === "sent") {
        sent = true;
        break;
      }
      await new Promise((resolve) => setTimeout(resolve, 50));
    }
    assert.equal(sent, true);
    assert.ok(received.includes("Local recovery delivery check"));
    assert.equal((await MailJobs.findById(job._id).lean())?.text, "");
  } finally {
    stop();
    for (const socket of sockets) socket.destroy();
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});

test("Google sign-in verifies proof, consumes the nonce once and cannot grant or change Admin roles", async () => {
  let nonce=""; let verified=true;
  const googleApp=createApp({...config,googleClientIds:["test.apps.googleusercontent.com"]},undefined,async(_token,audience)=>{
    assert.deepEqual(audience,["test.apps.googleusercontent.com"]);
    return {sub:"google-new-account-1",email:"google-new@example.com",emailVerified:verified,name:"Google Farmer",nonce};
  });
  const proof=async()=>{
    const r=await request(googleApp).post("/api/v1/auth/google/challenge").send({});
    assert.equal(r.status,200);nonce=r.body.nonce;
    return {idToken:"g".repeat(120),challengeId:r.body.challengeId};
  };
  const first=await proof();
  const chooseRole=await request(googleApp).post("/api/v1/auth/google").send(first);
  assert.equal(chooseRole.status,422);assert.equal(chooseRole.body.error.code,"GOOGLE_ROLE_REQUIRED");
  assert.ok(await GoogleChallenges.findById(first.challengeId));
  let result=await request(googleApp).post("/api/v1/auth/google").send({...first,role:"Farmer"});
  assert.equal(result.status,200,JSON.stringify(result.body));assert.equal(result.body.user.role,"Farmer");assert.equal(result.body.user.signInMethod,"google");
  assert.equal(result.body.user.googleConnected,true);assert.ok(!JSON.stringify(result.body.workspace).includes("google-new-account-1"));
  assert.equal((await request(googleApp).post("/api/v1/auth/google").send({...first,role:"Farmer"})).status,401);
  result=await request(googleApp).post("/api/v1/auth/google").send({...await proof(),role:"Seller"});
  assert.equal(result.status,200);assert.equal(result.body.user.role,"Farmer");
  assert.equal((await request(googleApp).post("/api/v1/auth/google").send({...await proof(),role:"Admin"})).status,422);
  verified=false;
  assert.equal((await request(googleApp).post("/api/v1/auth/google").send({...await proof(),role:"Buyer"})).status,401);
  verified=true;
  const mismatch=await proof();nonce="f".repeat(64);
  assert.equal((await request(googleApp).post("/api/v1/auth/google").send(mismatch)).status,401);
});

test("Google email does not auto-link an existing account; linking requires current password and matching identity",async()=>{
  const googleApp=createApp({...config,googleClientIds:["test.apps.googleusercontent.com"]},undefined,async()=>identity);
  const identity={sub:"google-existing-user",email:"faruk@user.com",emailVerified:true,name:"Faruk",nonce:""};
  const proof=async()=>{const r=await request(googleApp).post("/api/v1/auth/google/challenge").send({});identity.nonce=r.body.nonce;return {idToken:"g".repeat(120),challengeId:r.body.challengeId};};
  const existing=await request(googleApp).post("/api/v1/auth/google").send({...await proof(),role:"Farmer"});
  assert.equal(existing.status,409);assert.equal(existing.body.error.code,"GOOGLE_LINK_REQUIRED");
  const user=await login();
  const bad=await request(googleApp).post("/api/v1/auth/google/link").set(bearer(user.accessToken)).send({...await proof(),currentPassword:"incorrect"});
  assert.equal(bad.status,401);
  const linked=await request(googleApp).post("/api/v1/auth/google/link").set(bearer(user.accessToken)).send({...await proof(),currentPassword:demoPassword});
  assert.equal(linked.status,204,JSON.stringify(linked.body));
  const signed=await request(googleApp).post("/api/v1/auth/google").send(await proof());
  assert.equal(signed.status,200);assert.equal(signed.body.user.id,user.user.id);assert.equal(signed.body.user.role,"Farmer");
  await Accounts.updateOne({_id:user.user.id},{$set:{status:"Suspended"}});
  assert.equal((await request(googleApp).post("/api/v1/auth/google").send(await proof())).status,403);
});

test("unconfigured Google auth is explicit and does not create a pretend session",async()=>{
  const result=await request(app).post("/api/v1/auth/google/challenge").send({});
  assert.equal(result.status,503);assert.equal(result.body.error.code,"GOOGLE_NOT_CONFIGURED");
  const providers=await request(app).get("/api/v1/auth/providers");
  assert.equal(providers.status,200);assert.equal(providers.body.google.enabled,false);assert.equal(providers.body.google.clientId,null);
});

test("images persist in GridFS, decode correctly after API recreation and refresh only for authorized users",async()=>{
  const owner=await login();
  const bytes=await sharp({create:{width:24,height:18,channels:3,background:"#88ccff"}}).png().toBuffer();
  const uploaded=await request(app).post("/api/v1/media").set(bearer(owner.accessToken)).send({base64:bytes.toString("base64"),mimeType:"image/png",fileName:"test.png"});
  assert.equal(uploaded.status,201,JSON.stringify(uploaded.body));const url=new URL(uploaded.body.url),id=url.pathname.split("/").at(-1)!;
  const meta=await Media.findById(id).lean();assert.equal(meta?.storage,"mongo");assert.ok(meta?.gridId);
  assert.equal(await mongoose.connection.db!.collection("media_blobs.files").countDocuments(),1);
  assert.equal(await fs.stat(path.join(config.MEDIA_ROOT,`${id}.jpg`)).then(()=>true).catch(()=>false),false);
  const restarted=createApp(config);
  const image=await request(restarted).get(url.pathname+url.search);assert.equal(image.status,200);
  const decoded=await sharp(image.body).metadata();assert.equal(decoded.format,"jpeg");assert.equal(decoded.width,24);assert.equal(decoded.height,18);
  const refreshed=await request(restarted).get(`/api/v1/media/${id}/url`).set(bearer(owner.accessToken));assert.equal(refreshed.status,200);
  const buyer=await login("buyer");
  assert.equal((await request(restarted).get(`/api/v1/media/${id}/url`).set(bearer(buyer.accessToken))).status,403);
  assert.equal((await request(restarted).get(`/api/v1/media/${id}/url`)).status,401);
  const signed=signImages({photo:`media://${id}`,notes:`media://${id}`,nested:{description:`media://${id}`}},config);
  assert.match(signed.photo,/signature=/);assert.equal(signed.notes,`media://${id}`);assert.equal(signed.nested.description,`media://${id}`);
});

test("legacy disk images remain readable when new image storage uses GridFS",async()=>{
  const owner=await login();const diskApp=createApp({...config,MEDIA_STORAGE:"disk"});
  const bytes=await sharp({create:{width:8,height:8,channels:3,background:"#ffffff"}}).png().toBuffer();
  const upload=await request(diskApp).post("/api/v1/media").set(bearer(owner.accessToken)).send({base64:bytes.toString("base64"),mimeType:"image/png",fileName:"legacy.png"});
  assert.equal(upload.status,201);const url=new URL(upload.body.url);const id=url.pathname.split("/").at(-1)!;
  await Media.updateOne({_id:id},{$unset:{storage:1}});
  assert.equal((await request(app).get(url.pathname+url.search)).status,200);
});
