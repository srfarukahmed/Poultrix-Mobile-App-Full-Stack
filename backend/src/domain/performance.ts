import { birds, visible } from "./selectors.js";
import type { Entity, User, Workspace } from "./types.js";

import { isActiveBatch } from "./batchStatus.js";
export { isActiveBatch } from "./batchStatus.js";

/** Batch costs use consumed inventory at recorded purchase cost, never the whole shared lot. */
export function batchPerformance(s: Workspace, u: User, batchIds: string[]) {
  const selected = visible(s, u, "batches").filter((b) =>
    batchIds.includes(b.id),
  );
  const ids = new Set(selected.map((b) => b.id));
  const logs = visible(s, u, "logs").filter((r) => ids.has(r.batchId));
  const unitCost = (rows: Entity[], id: string) => {
    const row = rows.find((r) => r.id === id);
    return row && row.quantity > 0 ? Number(row.cost || 0) / row.quantity : 0;
  };
  const placement = selected.reduce((n, r) => n + Number(r.cost || 0), 0);
  const feed = logs.reduce(
    (n, r) =>
      n +
      (r.feedUnit === "kg-legacy"
        ? Number(r.feedKg || 0) * unitCost(s.feed, r.feedId)
        : Number(r.feed || 0) *
          (() => {
            const lot = s.feed.find((l) => l.id === r.feedId);
            return lot && lot.bags > 0 ? Number(lot.cost || 0) / lot.bags : 0;
          })()),
    0,
  );
  const medicine = visible(s, u, "treatments")
    .filter((r) => ids.has(r.batchId) && r.status === "Administered")
    .reduce(
      (n, r) =>
        n + Number(r.quantity || 0) * unitCost(s.medicines, r.medicineId),
      0,
    );
  const finance = visible(s, u, "finance").filter((r) => ids.has(r.batchId));
  const expenses = finance
    .filter((r) => r.kind === "Expense")
    .reduce((n, r) => n + Number(r.amount || 0), 0);
  const revenue =
    finance
      .filter((r) => r.kind === "Revenue")
      .reduce((n, r) => n + Number(r.amount || 0), 0) +
    s.orders
      .filter(
        (r) =>
          ids.has(r.batchId) &&
          (u.role === "Admin" || r.owner === u.id) &&
          ["Delivered", "Completed"].includes(r.status),
      )
      .reduce((n, r) => n + Number(r.total || 0), 0);
  return {
    birds: selected.reduce((n, r) => n + birds(s, r.id), 0),
    active: selected.length,
    mortality: logs.reduce((n, r) => n + Number(r.mortality || 0), 0),
    placement,
    feed,
    medicine,
    expenses,
    costs: placement + feed + medicine + expenses,
    revenue,
    profit: revenue - (placement + feed + medicine + expenses),
  };
}
export function activeBatchSummary(s: Workspace, u: User) {
  return batchPerformance(
    s,
    u,
    visible(s, u, "batches")
      .filter((r) => isActiveBatch(s, r))
      .map((r) => r.id),
  );
}
