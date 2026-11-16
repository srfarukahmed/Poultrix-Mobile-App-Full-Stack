import type { RecordPatch, Workspace } from "../domain/types";
const PRIVATE_FIELDS = new Set(["password", "accessToken", "refreshToken"]);
function safe(row: Record<string, unknown>): Record<string, unknown> {
  return Object.fromEntries(
    Object.entries(row).filter(([key]) => !PRIVATE_FIELDS.has(key)),
  );
}
/** Send a constrained change set, never the entire locally trusted workspace. The server validates every change atomically. */
export function changesBetween(
  previous: Workspace,
  next: Workspace,
): RecordPatch[] {
  const changes: RecordPatch[] = [];
  for (const collection of Object.keys(next)) {
    if (!Array.isArray(next[collection]) || collection === "audit") continue;
    const before = (previous[collection] || []) as Record<string, unknown>[],
      after = next[collection] as Record<string, unknown>[];
    const idOf = (r: Record<string, unknown>) =>
      String(r.id || `${r.owner}:${r.productId}`);
    const ids = new Set(after.map(idOf));
    for (const old of before)
      if (!ids.has(idOf(old)))
        changes.push({ collection, id: idOf(old), operation: "delete" });
    for (const row of after) {
      const old = before.find((x) => idOf(x) === idOf(row));
      if (JSON.stringify(safe(old || {})) !== JSON.stringify(safe(row)))
        changes.push({
          collection,
          id: idOf(row),
          operation: old ? "update" : "create",
          data: safe(row),
        });
    }
  }
  return changes;
}
