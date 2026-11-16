import type { Workspace } from "./types.js";

/** Legacy kg records convert only when a lot has an explicit, recorded bag-to-kg ratio. */
export function reconcileFeedLot(s: Workspace, id: string) {
  const lot = s.feed.find((r) => r.id === id);
  if (!lot) return;
  const ratio = Number(lot.quantity) / Number(lot.bags);
  if (!Number.isFinite(ratio) || ratio <= 0) return;
  for (const r of s.logs.filter(
    (r) => r.feedId === id && r.feedUnit === "kg-legacy",
  )) {
    r.feed = Number((Number(r.feedKg || 0) / ratio).toFixed(6));
    r.feedUnit = "bag";
  }
  for (const r of s.wastage.filter(
    (r) => r.feedId === id && r.feedUnit === "kg-legacy",
  )) {
    r.quantity = Number((Number(r.quantityKg || 0) / ratio).toFixed(6));
    r.feedUnit = "bag";
  }
  lot.needsBagConversion = false;
}
export function normalizeFeedUnits(input: Workspace): Workspace {
  if (input.feedUnitVersion === 2) return input;
  if (input.feedUnitVersion !== undefined && input.feedUnitVersion !== 1)
    throw new Error("Unsupported feed unit format.");
  const s = JSON.parse(JSON.stringify(input)) as Workspace;
  s.feedUnitVersion = 2;
  for (const lot of s.feed) {
    lot.threshold = 5;
    lot.needsBagConversion = true;
    for (const log of s.logs.filter((r) => r.feedId === lot.id)) {
      log.feedKg = Number(log.feed || 0);
      log.feed = 0;
      log.feedUnit = "kg-legacy";
    }
    for (const row of (s.wastage || []).filter((r) => r.feedId === lot.id)) {
      row.quantityKg = Number(row.quantity || 0);
      row.quantity = 0;
      row.feedUnit = "kg-legacy";
    }
    reconcileFeedLot(s, lot.id);
  }
  return s;
}
export const feedLowStock = (remaining: number) => remaining <= 5;
