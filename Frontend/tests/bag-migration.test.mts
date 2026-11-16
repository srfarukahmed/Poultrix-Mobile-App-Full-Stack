import test from "node:test";
import assert from "node:assert/strict";
import {
  initialState,
  normalizeFeedUnits,
  stock,
  saveRecord,
  activeBatchSummary,
  batchPerformance,
  feedLowStock,
  today,
} from "../src/domain/index.ts";
test("new feed receipts and consumption work without kg information", () => {
  const s = initialState(),
    u = s.users[0];
  const receipt = saveRecord(s, u, "feed", {
    name: "Bag receipt",
    brand: "Supplier",
    lot: "LOT-2",
    date: today(),
    expiry: "2028-12-31",
    bags: 6,
    cost: 600,
  });
  const lot = receipt.feed[0];
  assert.equal(stock(receipt, "feed", lot.id), 6);
  const consumed = saveRecord(receipt, u, "logs", {
    batchId: "batch1",
    date: today(),
    feedId: lot.id,
    feed: 1.25,
    mortality: 0,
  });
  assert.equal(stock(consumed, "feed", lot.id), 4.75);
  assert.equal(batchPerformance(consumed, u, ["batch1"]).feed, 125);
});
test("legacy kg logs migrate to bags using only the recorded lot ratio", () => {
  const old = initialState();
  delete old.feedUnitVersion;
  old.logs.push({
    id: "legacy",
    owner: "farmer",
    batchId: "batch1",
    feedId: "feed1",
    feed: 25,
    mortality: 0,
  });
  old.wastage.push({ id: "w", owner: "farmer", feedId: "feed1", quantity: 50 });
  const next = normalizeFeedUnits(old);
  assert.equal(next.logs[0].feed, 0.5);
  assert.equal(next.wastage[0].quantity, 1);
  assert.equal(stock(next, "feed", "feed1"), 8.5);
  assert.equal(old.logs[0].feed, 25);
  assert.equal(batchPerformance(next, next.users[0], ["batch1"]).feed, 1600);
  assert.equal(normalizeFeedUnits(next), next);
});
test("missing legacy bag ratio is preserved and corrected through the feed form without inventing weights", () => {
  const old = initialState();
  delete old.feedUnitVersion;
  delete old.feed[0].bags;
  old.logs.push({
    id: "legacy",
    owner: "farmer",
    batchId: "batch1",
    feedId: "feed1",
    feed: 25,
    mortality: 0,
  });
  const next = normalizeFeedUnits(old);
  assert.equal(next.feed[0].needsBagConversion, true);
  assert.equal(next.logs[0].feedKg, 25);
  assert.equal(batchPerformance(next, next.users[0], ["batch1"]).feed, 1600);
  const corrected = saveRecord(
    next,
    next.users[0],
    "feed",
    { ...next.feed[0], bags: 10 },
    "feed1",
  );
  assert.equal(corrected.logs[0].feed, 0.5);
  assert.equal(corrected.feed[0].needsBagConversion, false);
  assert.equal(stock(corrected, "feed", "feed1"), 9.5);
});
test("inactive and cleaning sheds pause active totals without losing the lifetime batch calculation", () => {
  const s = initialState(),
    u = s.users[0];
  for (const status of ["Cleaning", "Inactive"]) {
    const paused = saveRecord(
      s,
      u,
      "sheds",
      { ...s.sheds[0], status },
      "shed1",
    );
    assert.equal(activeBatchSummary(paused, u).active, 1);
    assert.equal(activeBatchSummary(paused, u).costs, 90000);
    assert.equal(batchPerformance(paused, u, ["batch1"]).costs, 45000);
    assert.equal(batchPerformance(paused, u, ["batch1"]).profit, -45000);
  }
});
test("five-bag warning and fractional bag stock are exact", () => {
  assert.equal(feedLowStock(5), true);
  assert.equal(feedLowStock(5.1), false);
  const s = initialState();
  s.logs.push(
    {
      id: "1",
      owner: "farmer",
      feedId: "feed1",
      batchId: "batch1",
      feed: 4.7,
      mortality: 0,
    },
    {
      id: "2",
      owner: "farmer",
      feedId: "feed1",
      batchId: "batch1",
      feed: 0.3,
      mortality: 0,
    },
  );
  assert.equal(stock(s, "feed", "feed1"), 5);
});
