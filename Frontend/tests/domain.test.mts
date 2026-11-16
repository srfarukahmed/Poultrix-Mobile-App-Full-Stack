import test from "node:test";
import assert from "node:assert/strict";
import {
  initialState,
  can,
  visible,
  birds,
  stock,
  available,
  saveRecord,
  removeRecord,
  cartChange,
  checkout,
  transition,
  summary,
  today,
} from "../src/domain/index.ts";
const fixture = () => {
  const s = initialState();
  return {
    s,
    f: s.users[0],
    seller: s.users[1],
    buyer: s.users[2],
    admin: s.users[3],
  };
};
const daily = (extra = {}) => ({
  batchId: "batch1",
  date: today(),
  feedId: "feed1",
  feed: 0.5,
  water: "",
  mortality: 2,
  sample: 10,
  weight: 15,
  temperature: "",
  humidity: "",
  notes: "",
  ...extra,
});

test("roles separate farm access from selling and buying", () => {
  const { s, f, seller, buyer, admin } = fixture();
  assert.ok(can(f, "logs"));
  assert.ok(can(f, "products"));
  assert.ok(!can(seller, "logs"));
  assert.ok(!can(buyer, "products"));
  assert.ok(can(admin, "logs"));
  assert.equal(visible(s, seller, "farms").length, 0);
  assert.throws(() => saveRecord(s, buyer, "farms", {}), /cannot access/);
});
test("daily log deducts feed and mortality once without mutating previous state", () => {
  const { s, f } = fixture();
  const next = saveRecord(s, f, "logs", daily());
  assert.equal(stock(next, "feed", "feed1"), 9.5);
  assert.equal(birds(next, "batch1"), 998);
  assert.equal(stock(s, "feed", "feed1"), 10);
  const updated = saveRecord(
    next,
    f,
    "logs",
    daily({ feed: 0.6, mortality: 3 }),
    next.logs[0].id,
  );
  assert.equal(stock(updated, "feed", "feed1"), 9.4);
  assert.equal(birds(updated, "batch1"), 997);
});
test("duplicate daily entries are rejected", () => {
  const { s, f } = fixture();
  const next = saveRecord(s, f, "logs", daily());
  assert.throws(() => saveRecord(next, f, "logs", daily()), /already exists/);
});
test("stock and mortality cannot become negative", () => {
  const { s, f } = fixture();
  assert.throws(
    () => saveRecord(s, f, "logs", daily({ feed: 10.1 })),
    /exceeds available/,
  );
  assert.throws(
    () => saveRecord(s, f, "logs", daily({ mortality: 1001 })),
    /exceeds remaining/,
  );
});
test("missing measurements remain different from zero and require paired sample values", () => {
  const { s, f } = fixture();
  const next = saveRecord(s, f, "logs", daily());
  assert.equal(next.logs[0].water, "");
  assert.throws(
    () => saveRecord(s, f, "logs", daily({ sample: 0, weight: 3 })),
    /both sampled/,
  );
});
test("shed capacity and existing occupancy block invalid placements", () => {
  const { s, f } = fixture();
  const b = { ...s.batches[0], quantity: 1600 };
  delete b.id;
  assert.throws(
    () => saveRecord(s, f, "batches", b),
    /already has an active batch/,
  );
});
test("historical and referenced records are protected from deletion", () => {
  const { s, f } = fixture();
  assert.throws(() => removeRecord(s, f, "farms", "farm1"), /Referenced/);
  assert.throws(() => removeRecord(s, f, "batches", "batch1"), /Historical/);
});
test("unreferenced records support create, update and delete", () => {
  const { s, f } = fixture();
  let n = saveRecord(s, f, "farms", {
    name: "New farm",
    location: "Dhaka",
    type: "Broiler",
    contact: "01712345678",
    notes: "",
  });
  const id = n.farms[0].id;
  n = saveRecord(n, f, "farms", { ...n.farms[0], name: "Renamed" }, id);
  assert.equal(n.farms[0].name, "Renamed");
  n = removeRecord(n, f, "farms", id);
  assert.equal(n.farms.length, 1);
  assert.equal(n.audit.length, 3);
});
test("farm record ownership is checked", () => {
  const { s, seller } = fixture();
  assert.throws(
    () =>
      saveRecord(
        s,
        seller,
        "farms",
        { ...s.farms[0], name: "Stolen" },
        "farm1",
      ),
    /cannot access/,
  );
});
test("expired health stock cannot be administered", () => {
  const { s, f } = fixture();
  s.medicines[0].expiry = "2020-01-01";
  assert.throws(
    () =>
      saveRecord(s, f, "treatments", {
        batchId: "batch1",
        medicineId: "med1",
        date: today(),
        quantity: 5,
        route: "Recorded route",
        instruction: "Professional instruction",
        status: "Administered",
        withdrawal: "",
        followup: "",
      }),
    /Expired/,
  );
});
test("scheduled health records do not consume inventory", () => {
  const { s, f } = fixture();
  const n = saveRecord(s, f, "treatments", {
    batchId: "batch1",
    medicineId: "med1",
    date: today(),
    quantity: 5,
    route: "Recorded route",
    instruction: "Professional instruction",
    status: "Scheduled",
    withdrawal: "",
    followup: "",
  });
  assert.equal(stock(n, "medicines", "med1"), 1000);
});
test("egg damage cannot exceed collected eggs", () => {
  const { s, f } = fixture();
  assert.throws(
    () =>
      saveRecord(s, f, "eggs", {
        batchId: "batch2",
        date: today(),
        quantity: 20,
        damaged: 21,
        grade: "A",
        pack: 30,
      }),
    /Damaged/,
  );
});
test("only buyer can use checkout", () => {
  const { s, f, seller } = fixture();
  assert.throws(() => cartChange(s, f, "prod1", 30), /Only buyers/);
  assert.throws(() => checkout(s, seller, "Dhaka"), /Only buyers/);
});
test("checkout splits products and clears only buyer cart", () => {
  const { s, buyer } = fixture();
  let n = cartChange(s, buyer, "prod1", 30);
  n = cartChange(n, buyer, "prod2", 2);
  n = checkout(n, buyer, "Dhaka");
  assert.equal(n.orders.length, 2);
  assert.equal(n.cart.length, 0);
  assert.equal(n.products[0].quantity, 600);
});
test("acceptance reserves stock, cancellation releases it", () => {
  const { s, buyer, f } = fixture();
  let n = checkout(cartChange(s, buyer, "prod1", 30), buyer, "Dhaka");
  const id = n.orders[0].id;
  n = transition(n, f, id, "Accepted");
  assert.equal(available(n, n.products[0]), 570);
  assert.equal(n.products[0].quantity, 600);
  n = transition(n, f, id, "Cancelled");
  assert.equal(available(n, n.products[0]), 600);
});
test("dispatch deducts physical stock exactly once and only buyer completes", () => {
  const { s, buyer, f, seller } = fixture();
  let n = checkout(cartChange(s, buyer, "prod1", 30), buyer, "Dhaka");
  const id = n.orders[0].id;
  assert.throws(() => transition(n, seller, id, "Accepted"), /another role/);
  for (const status of ["Accepted", "Preparing", "Dispatched", "Delivered"])
    n = transition(n, f, id, status);
  assert.equal(n.products[0].quantity, 570);
  assert.throws(() => transition(n, f, id, "Completed"), /another role/);
  n = transition(n, buyer, id, "Completed");
  assert.throws(() => transition(n, f, id, "Dispatched"), /Invalid order/);
});
test("pending settlement requires buyer acknowledgement before dispatch", () => {
  const { s, buyer, f } = fixture();
  let n = checkout(cartChange(s, buyer, "prod1", 30), buyer, "Dhaka");
  const id = n.orders[0].id;
  n = transition(n, f, id, "Accepted");
  n = transition(n, f, id, "Preparing");
  n.orders[0].settlement = { acknowledged: false };
  assert.throws(() => transition(n, f, id, "Dispatched"), /acknowledge/);
});
test("admin price entry requires source and cannot be published by farmer", () => {
  const { s, f, admin } = fixture();
  const p = {
    name: "Broiler",
    location: "Dhaka",
    date: today(),
    basis: "Retail",
    unit: "kg",
    minimum: 170,
    maximum: 180,
    source: "Source report",
    url: "Report 2026-01",
    status: "Published",
  };
  assert.throws(() => saveRecord(s, f, "prices", p), /Only Admin/);
  assert.throws(
    () => saveRecord(s, admin, "prices", { ...p, source: "" }),
    /Source name/,
  );
  assert.equal(saveRecord(s, admin, "prices", p).prices.length, 1);
});
test("admin changes require reason and retain previous values", () => {
  const { s, admin } = fixture();
  assert.throws(
    () =>
      saveRecord(
        s,
        admin,
        "farms",
        { ...s.farms[0], name: "Corrected" },
        "farm1",
      ),
    /reason/,
  );
  const n = saveRecord(
    s,
    admin,
    "farms",
    { ...s.farms[0], name: "Corrected", reason: "Owner requested correction" },
    "farm1",
  );
  assert.equal(n.audit[0].before.name, "Greenfield Poultry");
  assert.equal(n.farms[0].owner, "farmer");
});
test("inventory purchases counted once, consumption does not duplicate expense", () => {
  const { s, f } = fixture();
  const before = summary(s, f);
  const n = saveRecord(s, f, "logs", daily());
  assert.equal(summary(n, f).costs, before.costs);
});
test("review requires completed order", () => {
  const { s, buyer } = fixture();
  assert.throws(
    () =>
      saveRecord(s, buyer, "reviews", {
        orderId: "unknown",
        rating: "5",
        description: "Great",
      }),
    /accessible/,
  );
});
test("negative, fractional bird and invalid date inputs rejected", () => {
  const { s, f } = fixture();
  assert.throws(
    () => saveRecord(s, f, "logs", daily({ mortality: -1 })),
    /non-negative/,
  );
  assert.throws(
    () => saveRecord(s, f, "logs", daily({ mortality: 0.5 })),
    /whole number/,
  );
  assert.throws(
    () => saveRecord(s, f, "logs", daily({ date: "2026-02-30" })),
    /valid YYYY/,
  );
});

test("arrival and removal reconcile batch bird balance", () => {
  const { s, f } = fixture();
  let n = saveRecord(s, f, "movements", {
    batchId: "batch1",
    date: today(),
    type: "Arrival",
    targetId: "",
    quantity: 20,
    reason: "Additional chicks received",
  });
  assert.equal(birds(n, "batch1"), 1020);
  n = saveRecord(n, f, "movements", {
    batchId: "batch1",
    date: today(),
    type: "Removal",
    targetId: "",
    quantity: 15,
    reason: "Manual sale reference",
  });
  assert.equal(birds(n, "batch1"), 1005);
  assert.throws(
    () => removeRecord(n, f, "movements", n.movements[0].id),
    /Historical/,
  );
});
test("feed wastage reconciles stock without repeating purchase cost", () => {
  const { s, f } = fixture();
  const n = saveRecord(s, f, "wastage", {
    feedId: "feed1",
    date: today(),
    quantity: 2.5,
    reason: "Damaged bag",
  });
  assert.equal(stock(n, "feed", "feed1"), 7.5);
  assert.equal(summary(n, f).costs, summary(s, f).costs);
});
test("transfer requires different compatible destination", () => {
  const { s, f } = fixture();
  assert.throws(
    () =>
      saveRecord(s, f, "movements", {
        batchId: "batch1",
        date: today(),
        type: "Transfer",
        targetId: "batch2",
        quantity: 10,
        reason: "Move",
      }),
    /same production type/,
  );
  assert.throws(
    () =>
      saveRecord(s, f, "movements", {
        batchId: "batch1",
        date: today(),
        type: "Transfer",
        targetId: "batch1",
        quantity: 10,
        reason: "Move",
      }),
    /different destination/,
  );
});
test("multiple listings cannot reserve the same linked bird stock twice", () => {
  const { s, buyer, f } = fixture();
  s.products.push(
    {
      ...s.products[0],
      id: "birdsA",
      name: "Birds A",
      category: "Live birds",
      unit: "bird",
      quantity: 1000,
      minimum: 1,
      batchId: "batch1",
    },
    {
      ...s.products[0],
      id: "birdsB",
      name: "Birds B",
      category: "Live birds",
      unit: "bird",
      quantity: 1000,
      minimum: 1,
      batchId: "batch1",
    },
  );
  let n = checkout(cartChange(s, buyer, "birdsA", 800), buyer, "Dhaka");
  n = transition(n, f, n.orders[0].id, "Accepted");
  assert.equal(
    available(
      n,
      n.products.find((x) => x.id === "birdsB"),
    ),
    200,
  );
  assert.throws(() => cartChange(n, buyer, "birdsB", 300), /available stock/);
});
