import test from "node:test";
import assert from "node:assert/strict";
import {
  activeBatchSummary,
  batchPerformance,
  initialState,
  saveRecord,
  today,
} from "../src/domain/index.ts";
import { greetingForTime } from "../src/shared/utils/greeting.ts";
import {
  buildPdfHtml,
  collectionSection,
} from "../src/services/pdfDocument.ts";
test("active dashboard excludes closed batches and allocates shared inventory by actual use", () => {
  const s = initialState(),
    u = s.users[0];
  s.batches[1].status = "Closed";
  s.logs.push({
    id: "log",
    owner: u.id,
    batchId: "batch1",
    feedId: "feed1",
    feed: 0.5,
    mortality: 2,
  });
  s.logs.push({
    id: "old-log",
    owner: u.id,
    batchId: "batch2",
    feedId: "feed1",
    feed: 2,
    mortality: 10,
  });
  s.finance.push(
    {
      id: "expense",
      owner: u.id,
      batchId: "batch1",
      kind: "Expense",
      amount: 2000,
    },
    {
      id: "sale",
      owner: u.id,
      batchId: "batch1",
      kind: "Revenue",
      amount: 5000,
    },
    {
      id: "old-sale",
      owner: u.id,
      batchId: "batch2",
      kind: "Revenue",
      amount: 9000,
    },
  );
  s.treatments.push(
    {
      id: "treatment",
      owner: u.id,
      batchId: "batch1",
      medicineId: "med1",
      quantity: 100,
      status: "Administered",
    },
    {
      id: "scheduled",
      owner: u.id,
      batchId: "batch1",
      medicineId: "med1",
      quantity: 50,
      status: "Scheduled",
    },
  );
  s.orders.push(
    {
      id: "order",
      owner: u.id,
      batchId: "batch1",
      status: "Delivered",
      total: 1000,
    },
    {
      id: "cancelled",
      owner: u.id,
      batchId: "batch1",
      status: "Cancelled",
      total: 99999,
    },
  );
  const p = activeBatchSummary(s, u);
  assert.equal(p.active, 1);
  assert.equal(p.birds, 998);
  assert.equal(p.mortality, 2);
  assert.equal(p.costs, 45000 + 1600 + 120 + 2000);
  assert.equal(p.revenue, 6000);
  assert.equal(batchPerformance(s, s.users[1], ["batch1"]).costs, 0);
  s.batches[0].status = "Closed";
  assert.deepEqual(activeBatchSummary(s, u), {
    birds: 0,
    active: 0,
    mortality: 0,
    placement: 0,
    feed: 0,
    medicine: 0,
    expenses: 0,
    costs: 0,
    revenue: 0,
    profit: 0,
  });
});
test("feed bags are the stock unit and kg is optional information", () => {
  const s = initialState(),
    u = s.users[0],
    values = { ...s.feed[0], bags: 12 };
  const next = saveRecord(s, u, "feed", values, "feed1");
  assert.equal(next.feed[0].bags, 12);
  assert.equal(next.feed[0].quantity, 500);
  assert.throws(
    () => saveRecord(s, u, "feed", { ...values, bags: 1.5 }, "feed1"),
    /whole number/,
  );
});
test("greetings follow local location time throughout the day", () => {
  for (const [hour, text] of [
    [1, "Good night"],
    [8, "Good morning"],
    [14, "Good afternoon"],
    [18, "Good evening"],
    [22, "Good night"],
  ] as const)
    assert.equal(
      greetingForTime(
        Date.parse(`2026-11-12T${String(hour).padStart(2, "0")}:00:00Z`),
        "UTC",
      ),
      text,
    );
  assert.equal(
    greetingForTime(Date.parse("2026-11-12T13:00:00Z"), "Asia/Dhaka"),
    "Good evening",
  );
});
test("PDF tables escape user content, omit passwords and resolve record references", () => {
  const s = initialState();
  s.users[0].password = "never-export-me";
  const section = collectionSection("users", s.users, s);
  const html = buildPdfHtml({
    title: "Report",
    language: "en",
    sections: [
      section,
      {
        title: "Notes",
        columns: ["Name"],
        rows: [["<script>alert(1)</script>"]],
      },
    ],
  });
  assert.ok(!html.includes("never-export-me"));
  assert.ok(!html.includes("<script>"));
  assert.ok(html.includes("&lt;script&gt;"));
  assert.ok(html.includes("Faruk Ahmed"));
  const shed = collectionSection("sheds", s.sheds, s);
  assert.ok(JSON.stringify(shed).includes("Greenfield Poultry"));
});
