import { isActiveBatch } from "./batchStatus";
import { modules } from "./catalog";
import type { Entity, User, Workspace } from "./types";
export const can = (user: User, key: string) =>
  !!user && (user.role === "Admin" || modules[key]?.roles.includes(user.role));
export const visible = (s: Workspace, u: User, key: string): Entity[] =>
  (s[key] || []).filter((r: Entity) => u.role === "Admin" || r.owner === u.id);
export const birds = (s: Workspace, id: string): number => {
  let b = s.batches.find((x: Entity) => x.id === id);
  return b
    ? Number(b.quantity) +
        (s.movements || [])
          .filter(
            (x: Entity) =>
              (x.type === "Arrival" && x.batchId === id) ||
              (x.type === "Transfer" && x.targetId === id),
          )
          .reduce((a: number, x: Entity) => a + x.quantity, 0) -
        (s.movements || [])
          .filter(
            (x: Entity) =>
              ["Transfer", "Removal"].includes(x.type) && x.batchId === id,
          )
          .reduce((a: number, x: Entity) => a + x.quantity, 0) -
        s.logs
          .filter((x: Entity) => x.batchId === id)
          .reduce((a: number, x: Entity) => a + Number(x.mortality || 0), 0) -
        s.orders
          .filter(
            (x: Entity) =>
              x.deducted && x.batchId === id && x.category !== "Eggs",
          )
          .reduce((a: number, x: Entity) => a + x.quantity, 0)
    : 0;
};
export const stock = (s: Workspace, key: string, id: string): number => {
  const row = s[key].find((x: Entity) => x.id === id);
  if (!row) return 0;
  if (key === "feed")
    return Number(
      (
        Number(row.bags || 0) -
        (s.wastage || [])
          .filter((x: Entity) => x.feedId === id)
          .reduce((a: number, x: Entity) => a + x.quantity, 0) -
        s.logs
          .filter((x: Entity) => x.feedId === id)
          .reduce((a: number, x: Entity) => a + Number(x.feed || 0), 0)
      ).toFixed(6),
    );
  if (key === "medicines")
    return (
      row.quantity -
      s.treatments
        .filter(
          (x: Entity) => x.medicineId === id && x.status === "Administered",
        )
        .reduce((a: number, x: Entity) => a + Number(x.quantity), 0)
    );
  return row.quantity;
};
export const eggStock = (s: Workspace, id: string): number =>
  s.eggs
    .filter((x: Entity) => x.batchId === id)
    .reduce((a: number, x: Entity) => a + x.quantity - x.damaged, 0) -
  s.orders
    .filter(
      (x: Entity) => x.batchId === id && x.category === "Eggs" && x.deducted,
    )
    .reduce((a: number, x: Entity) => a + x.quantity, 0);
export const reserved = (s: Workspace, id: string): number =>
  s.orders
    .filter(
      (x: Entity) =>
        x.productId === id && ["Accepted", "Preparing"].includes(x.status),
    )
    .reduce((a: number, x: Entity) => a + x.quantity, 0);
export const available = (s: Workspace, p: Entity): number => {
  if (!p) return 0;
  if (
    typeof p.availableQuantity === "number" &&
    Number.isFinite(p.availableQuantity)
  )
    return Math.max(0, p.availableQuantity);
  const linkedReserved = p.batchId
    ? s.orders
        .filter(
          (x: Entity) =>
            x.batchId === p.batchId &&
            (x.category === "Eggs") === (p.category === "Eggs") &&
            ["Accepted", "Preparing"].includes(x.status),
        )
        .reduce((a: number, x: Entity) => a + x.quantity, 0)
    : 0;
  return Math.max(
    0,
    Math.min(
      p.quantity - reserved(s, p.id),
      p.batchId
        ? (p.category === "Eggs"
            ? eggStock(s, p.batchId)
            : birds(s, p.batchId)) - linkedReserved
        : Infinity,
    ),
  );
};
export const related = (s: Workspace, u: User, key: string): Entity[] =>
  key === "layerBatches"
    ? visible(s, u, "batches").filter(
        (x: Entity) => x.type === "Layer" && isActiveBatch(s, x),
      )
    : key === "completedOrders"
      ? s.orders.filter(
          (x: Entity) => x.buyer === u.id && x.status === "Completed",
        )
      : key === "orders"
        ? s.orders.filter((x: Entity) => x.buyer === u.id)
        : visible(s, u, key);
export function summary(s: Workspace, u: User) {
  const bs = visible(s, u, "batches");
  const costs =
    ["batches", "feed", "medicines"].reduce(
      (sum: number, k: string) =>
        sum +
        visible(s, u, k).reduce(
          (a: number, x: Entity) => a + Number(x.cost || 0),
          0,
        ),
      0,
    ) +
    visible(s, u, "finance")
      .filter((x: Entity) => x.kind === "Expense")
      .reduce((a: number, x: Entity) => a + x.amount, 0);
  const os = s.orders.filter(
    (x: Entity) =>
      (u.role === "Admin" || x.owner === u.id) &&
      ["Delivered", "Completed"].includes(x.status),
  );
  const manual = visible(s, u, "finance").filter(
    (x: Entity) => x.kind === "Revenue",
  );
  const revenue =
    os.reduce((a: number, x: Entity) => a + x.total, 0) +
    manual.reduce((a: number, x: Entity) => a + x.amount, 0);
  return {
    birds: bs.reduce((a: number, x: Entity) => a + birds(s, x.id), 0),
    active: bs.filter((x: Entity) => x.status !== "Closed").length,
    costs,
    revenue,
    profit: revenue - costs,
    receivable:
      os.reduce((a: number, x: Entity) => a + x.total - x.paid, 0) +
      manual.reduce((a: number, x: Entity) => a + x.amount - x.paid, 0),
    mortality: visible(s, u, "logs").reduce(
      (a: number, x: Entity) => a + x.mortality,
      0,
    ),
  };
}
