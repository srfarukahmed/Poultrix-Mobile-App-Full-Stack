import { randomUUID } from "node:crypto";
import { z } from "zod";
import {
  modules,
  saveRecord,
  removeRecord,
  checkout,
  transition,
  cartChange,
  birds,
  stock,
  eggStock,
  reserved,
  today,
} from "../../domain/index.js";
import type {
  Workspace,
  User,
  Entity,
  WorkspaceMutation,
  RecordPatch,
} from "../../domain/types.js";
import { assert, reject, clean, safeKeys, stable } from "../../lib/errors.js";
import { event } from "../../db/connection.js";
import type { Config } from "../../config.js";
import { canonicalPhoto } from "../media/service.js";

const id = z.string().regex(/^[a-zA-Z0-9:_-]{1,120}$/);
const patch = z
  .object({
    collection: z.string().max(40),
    id,
    operation: z.enum(["create", "update", "delete"]),
    data: z.record(z.string(), z.unknown()).optional(),
  })
  .strict();
export const commandSchema = z
  .object({
    revision: z.string().regex(/^r\d+$/),
    requestId: id,
    action: z.string().max(150).optional(),
    reason: z.string().max(2000).optional(),
    changes: z.array(patch).min(1).max(500),
  })
  .strict();
const ignoredClientFields = new Set([
  "history",
  "completedAt",
  "availableQuantity",
  "reason",
]);
const statusValues = [
  "Placed",
  "Accepted",
  "Preparing",
  "Dispatched",
  "Delivered",
  "Completed",
  "Cancelled",
  "Rejected",
];
function owned(row: Entity | undefined, actor: User) {
  assert(
    row && (row.owner === actor.id || actor.role === "Admin"),
    "Record is not accessible.",
    403,
  );
  return row;
}
function changed(a: Entity, b: Record<string, unknown>) {
  return Object.keys(b).filter(
    (k) => stable(a[k]) !== stable(b[k]) && !ignoredClientFields.has(k),
  );
}
function only(keys: string[], allowed: string[]) {
  assert(
    keys.every((k) => allowed.includes(k)),
    "This operation includes protected fields.",
    403,
  );
}
function reasonFor(command: WorkspaceMutation, actor: User) {
  const value =
    command.changes.find((p) => typeof p.data?.reason === "string")?.data
      ?.reason ||
    command.reason ||
    "";
  assert(typeof value === "string", "Invalid administrative reason.");
  if (actor.role === "Admin")
    assert(
      value.trim().length >= 8,
      "An administrative reason of at least eight characters is required.",
    );
  return value;
}
function financialNumber(value: unknown, label: string) {
  const n = Number(value);
  assert(Number.isFinite(n) && n > 0 && n <= 1e12, `Invalid ${label}.`);
  return n;
}

async function prepare(
  command: WorkspaceMutation,
  full: Workspace,
  actor: User,
  config: Config,
) {
  safeKeys(command);
  for (const p of command.changes) {
    assert(
      Object.keys(full).includes(p.collection) &&
        Array.isArray(full[p.collection]) &&
        p.collection !== "audit",
      "Unsupported command collection.",
      403,
    );
    if (p.operation !== "delete") {
      assert(
        p.data && p.data.id === p.id,
        "Record ID must match the change ID.",
      );
      assert(
        (p.collection === "orders" && p.operation === "create") ||
          (p.collection === "notifications" && p.operation === "create") ||
          p.data.owner === undefined ||
          p.data.owner ===
            (full[p.collection].find((r: Entity) => r.id === p.id)?.owner ||
              actor.id),
        "Ownership cannot be changed.",
        403,
      );
      const old = full[p.collection].find((r: Entity) => r.id === p.id);
      if ("photo" in p.data)
        p.data.photo = await canonicalPhoto(
          p.data.photo,
          actor.id,
          old?.photo,
          config,
        );
    }
  }
}

export async function executeProposal(
  original: Workspace,
  actor: User,
  input: unknown,
  config: Config,
): Promise<Workspace> {
  const command = commandSchema.parse(input) as WorkspaceMutation;
  await prepare(command, original, actor, config);
  const reason = reasonFor(command, actor);
  let next = clean(original);
  const main = command.changes.filter((p) => p.collection !== "notifications");
  assert(
    main.length > 0 ||
      command.changes.every(
        (p) => p.collection === "notifications" && p.operation === "update",
      ),
    "Client notifications cannot be created.",
    403,
  );
  const orderChanges = main.filter((p) => p.collection === "orders");
  if (orderChanges.some((p) => p.operation === "create")) {
    assert(
      actor.role === "Buyer" &&
        orderChanges.every((p) => p.operation === "create"),
      "Only buyers place orders.",
      403,
    );
    const proposed = orderChanges.map((p) => p.data!);
    assert(
      proposed.length ===
        original.cart.filter((r) => r.owner === actor.id).length,
      "Checkout must include the current cart.",
    );
    assert(
      original.cart
        .filter((r) => r.owner === actor.id)
        .every((r) => {
          const p = original.products.find((p) => p.id === r.productId),
            seller = original.users.find((u) => u.id === p?.owner);
          return (
            p?.status === "Published" &&
            seller?.status === "Active" &&
            ["Farmer", "Seller", "Admin"].includes(seller.role) &&
            original.categories.some(
              (c) => c.name === p.category && c.status === "Active",
            )
          );
        }),
      "A cart item is no longer available.",
    );
    const address = z
      .string()
      .trim()
      .min(3)
      .max(1000)
      .parse(proposed[0]?.address);
    assert(
      proposed.every((p) => p.address === address),
      "Checkout addresses must match.",
    );
    next = checkout(original, actor, address);
    assert(
      next.orders
        .filter((r) => !original.orders.some((o) => o.id === r.id))
        .every((o) => Number.isFinite(o.total) && o.total <= 1e12),
      "Order total exceeds the supported range.",
    );
    const fresh = next.orders.filter(
      (r) => !original.orders.some((o) => o.id === r.id),
    );
    for (const row of fresh) {
      const candidate = orderChanges.filter(
        (p) => p.data!.productId === row.productId,
      );
      assert(candidate.length === 1, "Checkout product mismatch.");
      row.id = candidate[0].id;
    }
  } else if (orderChanges.length) {
    assert(
      orderChanges.length === 1,
      "One order action is allowed per request.",
    );
    next = orderOperation(next, actor, orderChanges[0], reason);
  } else if (main.some((p) => p.collection === "users")) {
    assert(
      main.length === 1 && main[0].operation === "update",
      "User creation/deletion uses authentication endpoints.",
      403,
    );
    const p = main[0],
      row = ownedUser(next, actor, p.id);
    const data = p.data!;
    const fields = changed(row, data);
    if (row.id === actor.id) {
      only(fields, [
        "name",
        "email",
        "phone",
        "address",
        "business",
        "photo",
        "notifications",
      ]);
      const profile = z
        .object({
          name: z.string().trim().min(2).max(100),
          email: z.string().trim().email().max(254),
          phone: z.string().max(30).optional(),
          address: z.string().max(1000).optional(),
          business: z.string().max(2000).optional(),
          photo: z.string().optional(),
          notifications: z.boolean().optional(),
        })
        .parse(data);
      assert(
        !next.users.some(
          (u) =>
            u.id !== row.id &&
            u.email.toLowerCase() === profile.email.toLowerCase(),
        ),
        "Email already in use.",
        409,
      );
      Object.assign(row, profile, { email: profile.email.toLowerCase() });
    } else {
      assert(actor.role === "Admin", "Admin access required.", 403);
      only(fields, ["role", "status", "verification"]);
      if (fields.includes("role")) {
        assert(
          ["Farmer", "Seller", "Buyer"].includes(String(data.role)),
          "Admin roles are provisioned through the CLI only.",
          403,
        );
        assert(
          !next.orders.some(
            (o) =>
              (o.owner === row.id || o.buyer === row.id) &&
              !["Completed", "Cancelled", "Rejected"].includes(o.status),
          ),
          "Resolve active orders before changing role.",
        );
        row.role = data.role as User["role"];
      }
      if (fields.includes("status")) {
        assert(
          ["Active", "Suspended"].includes(String(data.status)),
          "Invalid account status.",
        );
        row.status = data.status as User["status"];
      }
      if (fields.includes("verification")) {
        assert(data.verification === "Verified", "Invalid identity review.");
        row.verification = "Verified";
      }
    }
    event(
      next,
      actor,
      "Account updated",
      reason || "Profile updated",
      original.users.find((u) => u.id === row.id),
      row,
    );
  } else if (main.some((p) => p.collection === "cart")) {
    assert(actor.role === "Buyer", "Only buyers use the cart.", 403);
    const rows = main.filter((p) => p.collection === "cart");
    const entry = rows.find((p) => p.operation !== "delete");
    const old = original.cart.find((r) => r.id === rows[0].id);
    const product = String(entry?.data?.productId || old?.productId || "");
    assert(product, "Cart record not found.");
    assert(
      rows.every(
        (p) =>
          (p.data?.productId ||
            original.cart.find((r) => r.id === p.id)?.productId) === product,
      ),
      "Update one cart product at a time.",
    );
    if (entry) {
      const productRow = next.products.find((p) => p.id === product),
        seller = next.users.find((u) => u.id === productRow?.owner);
      assert(
        productRow?.status === "Published" &&
          seller?.status === "Active" &&
          ["Farmer", "Seller", "Admin"].includes(seller.role) &&
          next.categories.some(
            (c) => c.name === productRow.category && c.status === "Active",
          ),
        "Product unavailable.",
      );
      const quantity = financialNumber(entry.data!.quantity, "cart quantity");
      next = cartChange(next, actor, product, quantity);
      const row = next.cart.find(
        (r) => r.owner === actor.id && r.productId === product,
      )!;
      row.id = entry.id;
    } else {
      assert(
        rows.every((p) =>
          original.cart.some((r) => r.id === p.id && r.owner === actor.id),
        ),
        "Cart record not accessible.",
        403,
      );
      next.cart = next.cart.filter(
        (r) => !(r.owner === actor.id && r.productId === product),
      );
    }
  } else if (main.some((p) => p.collection === "saved")) {
    assert(
      actor.role === "Buyer" && main.length === 1,
      "Only buyers save marketplace products.",
      403,
    );
    const p = main[0];
    if (p.operation === "delete") {
      owned(
        next.saved.find((r) => r.id === p.id),
        actor,
      );
      next.saved = next.saved.filter((r) => r.id !== p.id);
    } else {
      assert(p.operation === "create", "Saved records cannot be edited.");
      const product = next.products.find(
        (r) => r.id === p.data!.productId && r.status === "Published",
      );
      assert(product, "Product unavailable.");
      assert(
        !next.saved.some(
          (r) => r.owner === actor.id && r.productId === product.id,
        ),
        "Already saved.",
      );
      next.saved.push({ id: p.id, owner: actor.id, productId: product.id });
    }
  } else if (!main.length) {
    for (const p of command.changes) {
      const row = owned(
        next.notifications.find((r) => r.id === p.id),
        actor,
      );
      assert(
        row.owner === actor.id,
        "Only your notifications may be updated.",
        403,
      );
      only(changed(row, p.data!), ["read"]);
      assert(typeof p.data!.read === "boolean", "Invalid read status.");
      row.read = p.data!.read;
    }
  } else {
    const task = main.find(
      (p) =>
        p.collection === "tasks" &&
        p.operation === "update" &&
        p.data?.status === "Completed" &&
        original.tasks.find((r) => r.id === p.id)?.status !== "Completed",
    );
    if (task) {
      const row = owned(
        next.tasks.find((r) => r.id === task.id),
        actor,
      );
      assert(
        actor.role === "Farmer" || actor.role === "Admin",
        "Farm access required.",
        403,
      );
      only(changed(row, task.data!), ["status"]);
      row.status = "Completed";
      row.completedAt = new Date().toISOString();
      if (row.recurrence !== "None") {
        const date = new Date(row.date + "T12:00:00Z");
        date.setUTCDate(
          date.getUTCDate() + (row.recurrence === "Daily" ? 1 : 7),
        );
        const proposed = main.find(
          (p) => p.collection === "tasks" && p.operation === "create",
        );
        assert(proposed, "Recurring task is missing.");
        const { completedAt, ...copy } = row;
        next.tasks.push({
          ...copy,
          id: proposed.id,
          status: "Pending",
          date: date.toISOString().slice(0, 10),
        });
      }
      event(
        next,
        actor,
        "Task completed",
        reason || row.name,
        undefined,
        row,
        true,
      );
    } else {
      assert(
        main.length === 1,
        "One primary operation is allowed per request.",
      );
      const p = main[0];
      assert(modules[p.collection], "Unsupported record type.", 403);
      assert(
        actor.role === "Admin" ||
          (!modules[p.collection].adminOnly &&
            modules[p.collection].roles.includes(actor.role)),
        "Role cannot write this collection.",
        403,
      );
      const old = next[p.collection].find((r: Entity) => r.id === p.id);
      if (p.operation === "delete") {
        next = removeRecord(next, actor, p.collection, p.id, reason);
      } else if (p.collection === "batches" && p.operation === "update") {
        const row = owned(old, actor);
        assert(
          actor.role === "Farmer" || actor.role === "Admin",
          "Farm access required.",
          403,
        );
        only(changed(row, p.data!), ["status"]);
        assert(
          p.data!.status === "Closed" &&
            row.status !== "Closed" &&
            birds(next, row.id) === 0,
          "Only a depleted open batch can be closed.",
        );
        row.status = "Closed";
        event(
          next,
          actor,
          "Batch closed",
          reason || row.name,
          original.batches.find((b) => b.id === row.id),
          row,
          true,
        );
      } else if (
        p.collection === "farms" &&
        old &&
        changed(old, p.data!).includes("status")
      ) {
        const row = owned(old, actor);
        only(changed(row, p.data!), ["status"]);
        assert(
          ["Archived", "Active"].includes(String(p.data!.status)),
          "Invalid farm status.",
        );
        if (p.data!.status === "Archived")
          assert(
            !next.batches.some(
              (b) =>
                b.status !== "Closed" &&
                next.sheds.find((s) => s.id === b.shedId)?.farmId === row.id,
            ),
            "Close open farm batches before archiving.",
          );
        row.status = p.data!.status;
        event(
          next,
          actor,
          "Farm status updated",
          reason || row.name,
          undefined,
          row,
          true,
        );
      } else if (
        p.collection === "complaints" &&
        old &&
        changed(old, p.data!).includes("status")
      ) {
        assert(
          actor.role === "Admin",
          "Only administrators manage complaint status.",
          403,
        );
        only(changed(old, p.data!), ["status", "resolution"]);
        assert(
          [
            "Under Review",
            "Waiting for Information",
            "Resolved",
            "Closed",
          ].includes(String(p.data!.status)),
          "Invalid complaint status.",
        );
        old.status = p.data!.status;
        old.resolution = reason;
        event(
          next,
          actor,
          "Complaint updated",
          reason,
          undefined,
          old,
          true,
          old.owner,
        );
      } else {
        if (old) owned(old, actor);
        const data = p.data!;
        const allowed = new Set([
          "id",
          "owner",
          "status",
          "reason",
          ...modules[p.collection].fields.map((f) => f[0]),
          ...(p.collection === "feed"
            ? ["threshold", "needsBagConversion"]
            : []),
          ...(["logs", "wastage"].includes(p.collection) ? ["feedUnit"] : []),
        ]);
        assert(
          Object.keys(data).every((k) => allowed.has(k)),
          "Unknown or protected record field.",
          403,
        );
        const values: Record<string, any> = {};
        for (const [field, , type] of modules[p.collection].fields) {
          const value = data[field];
          if (value !== undefined) {
            assert(
              ["number", "optionalNumber"].includes(type || "")
                ? ["string", "number"].includes(typeof value)
                : typeof value === "string",
              "Text fields must be strings; numeric fields must be numbers or numeric strings.",
            );
            if (type === "date" || type === "optionalDate") {
              if (value !== "") {
                assert(
                  typeof value === "string" &&
                    /^\d{4}-\d{2}-\d{2}$/.test(value) &&
                    !Number.isNaN(Date.parse(value)) &&
                    new Date(value).toISOString().slice(0, 10) === value,
                  "Use a valid YYYY-MM-DD date.",
                );
              }
            }
            if (
              (type === "number" || type === "optionalNumber") &&
              value !== ""
            )
              assert(
                Number.isFinite(Number(value)) &&
                  Number(value) >= 0 &&
                  Number(value) <= 1e12,
                "Numeric field is outside the supported range.",
              );
            if (typeof value === "string")
              assert(
                value.length <= (type === "image" ? 1500 : 4000),
                "Field is too long.",
              );
            values[field] = value;
          }
        }
        if (actor.role === "Admin") values.reason = reason;
        if (modules[p.collection].fields.some((f) => f[0] === "status"))
          values.status = data.status;
        else if (p.collection === "products" && actor.role === "Admin")
          values.status = data.status;
        else if (old) values.status = old.status;
        else if (["farms", "batches"].includes(p.collection))
          values.status = "Active";
        if (p.collection === "logs" && Number(values.feed) > 0) {
          const lot = next.feed.find((f) => f.id === values.feedId);
          assert(
            lot && lot.expiry >= values.date,
            "Expired feed cannot be consumed.",
          );
        }
        if (["logs", "treatments", "eggs"].includes(p.collection)) {
          const b = next.batches.find((b) => b.id === values.batchId);
          assert(b && values.date >= b.date, "Date is before batch placement.");
        }
        if (p.collection === "treatments") {
          if (values.withdrawal)
            assert(
              values.withdrawal >= values.date,
              "Withdrawal date is before treatment.",
            );
          if (values.followup)
            assert(
              values.followup >= values.date,
              "Follow-up date is before treatment.",
            );
        }
        if (p.collection === "medicines")
          assert(
            Number(values.quantity) > 0,
            "Received medicine must be positive.",
          );
        if (p.collection === "prices" && typeof values.url === "string")
          assert(
            !values.url.includes(":") ||
              /^https?:\/\//i.test(values.url.trim()),
            "Use an HTTP(S) source URL or a text reference.",
          );
        if (p.collection === "finance")
          assert(
            Number(values.amount) > 0,
            "Transaction amount must be positive.",
          );
        next = saveRecord(
          next,
          actor,
          p.collection,
          values,
          p.operation === "update" ? p.id : undefined,
          p.operation === "create" ? p.id : undefined,
        );
      }
    }
  }
  verifyProposal(original, next, command, actor);
  validateBalances(next);
  return clean(next);
}

function ownedUser(s: Workspace, actor: User, id: string) {
  const row = s.users.find((r) => r.id === id);
  assert(
    row && (actor.id === id || actor.role === "Admin"),
    "User record not accessible.",
    403,
  );
  return row;
}
function orderOperation(
  s: Workspace,
  actor: User,
  p: RecordPatch,
  reason: string,
) {
  assert(p.operation === "update", "Orders cannot be deleted.", 403);
  const order = s.orders.find((r) => r.id === p.id);
  assert(
    order &&
      (actor.role === "Admin" ||
        order.owner === actor.id ||
        order.buyer === actor.id),
    "Order not accessible.",
    403,
  );
  const data = p.data!,
    fields = changed(order, data);
  const seller =
    (order.owner === actor.id && ["Farmer", "Seller"].includes(actor.role)) ||
    actor.role === "Admin";
  if (data.status !== order.status) {
    only(fields, ["status", "deducted"]);
    assert(statusValues.includes(String(data.status)), "Invalid order status.");
    return transition(s, actor, p.id, String(data.status), reason);
  }
  if (data.paid !== order.paid) {
    assert(
      seller && !["Cancelled", "Rejected"].includes(order.status),
      "Only the seller records payment.",
      403,
    );
    only(fields, ["paid", "payments"]);
    const amount = financialNumber(
      Number(data.paid) - Number(order.paid),
      "payment",
    );
    assert(amount <= order.total - order.paid, "Payment exceeds the balance.");
    const payments = z
      .array(
        z.object({
          amount: z.number(),
          reference: z.string().trim().min(1).max(500),
          by: z.string(),
          date: z.string(),
        }),
      )
      .parse(data.payments);
    assert(
      payments.length === (order.payments?.length || 0) + 1,
      "Append exactly one payment.",
    );
    const last = payments.at(-1)!;
    assert(
      last.amount === amount && last.by === actor.id,
      "Invalid payment details.",
    );
    order.paid += amount;
    order.payments = [
      ...(order.payments || []),
      {
        amount,
        reference: last.reference,
        by: actor.id,
        date: new Date().toISOString(),
      },
    ];
    event(
      s,
      actor,
      "Payment recorded",
      reason || last.reference,
      undefined,
      order,
      true,
      order.buyer,
    );
    return s;
  }
  if (!order.settlement && data.settlement) {
    assert(
      seller && order.category === "Live birds" && order.status === "Preparing",
      "Settlement is not available.",
      403,
    );
    only(fields, ["settlement"]);
    const proposed = data.settlement as Record<string, unknown>;
    order.settlement = {
      kg: financialNumber(proposed.kg, "weight"),
      rate: financialNumber(proposed.rate, "rate"),
      original: order.total,
      acknowledged: false,
    };
    event(
      s,
      actor,
      "Settlement proposed",
      reason || order.name,
      undefined,
      order,
      true,
      order.buyer,
    );
    return s;
  }
  if (
    order.settlement &&
    !order.settlement.acknowledged &&
    (data.settlement as any)?.acknowledged
  ) {
    assert(
      actor.role === "Buyer" && order.buyer === actor.id,
      "Only the buyer accepts the invoice.",
      403,
    );
    only(fields, ["settlement", "total"]);
    const total = Number(
      (order.settlement.kg * order.settlement.rate).toFixed(2),
    );
    assert(
      Number.isFinite(total) && total <= 1e12,
      "Final invoice is outside the supported range.",
    );
    assert(
      total >= order.paid,
      "Already paid amount exceeds the final invoice.",
    );
    order.total = total;
    order.settlement.acknowledged = true;
    order.history.push({
      status: "Final weight accepted",
      date: new Date().toISOString(),
    });
    event(
      s,
      actor,
      "Final invoice accepted",
      order.name,
      undefined,
      order,
      true,
      order.owner,
    );
    return s;
  }
  return reject("Unsupported order action.");
}
function verifyProposal(
  before: Workspace,
  next: Workspace,
  command: WorkspaceMutation,
  actor: User,
) {
  for (const p of command.changes) {
    if (p.collection === "notifications" && p.operation === "create") continue;
    const old = before[p.collection].find((r: Entity) => r.id === p.id),
      actual = next[p.collection].find((r: Entity) => r.id === p.id);
    if (p.operation === "delete") {
      assert(old && !actual, "Unexpected deletion.", 403);
      continue;
    }
    assert(
      actual && (p.operation !== "create" || !old),
      "Proposed record was not produced by this operation.",
      403,
    );
    for (const [key, value] of Object.entries(p.data!)) {
      if (ignoredClientFields.has(key)) continue;
      if (
        key === "total" &&
        typeof value === "number" &&
        typeof actual[key] === "number" &&
        Math.abs(value - actual[key]) < 0.005
      )
        continue;
      if (key === "payments") {
        const safe = (rows: any) =>
          Array.isArray(rows) ? rows.map(({ date, ...r }: any) => r) : rows;
        assert(
          stable(safe(value)) === stable(safe(actual.payments)),
          "Payment history cannot be rewritten.",
          403,
        );
        continue;
      }
      assert(
        stable(value) === stable(actual[key]),
        `Server rejected a protected or inconsistent field: ${key}.`,
        403,
      );
    }
  }
}
export function validateBalances(s: Workspace) {
  for (const lot of s.feed)
    assert(stock(s, "feed", lot.id) >= -1e-6, "Feed stock cannot be negative.");
  for (const lot of s.medicines)
    assert(
      stock(s, "medicines", lot.id) >= 0,
      "Medicine stock cannot be negative.",
    );
  for (const b of s.batches) {
    assert(
      birds(s, b.id) >= 0 && eggStock(s, b.id) >= 0,
      "Farm stock cannot be negative.",
    );
    const shed = s.sheds.find((r) => r.id === b.shedId);
    assert(shed && birds(s, b.id) <= shed.capacity, "Shed capacity exceeded.");
    for (const eggs of [true, false]) {
      const held = s.orders
        .filter(
          (o) =>
            o.batchId === b.id &&
            (o.category === "Eggs") === eggs &&
            ["Accepted", "Preparing"].includes(o.status),
        )
        .reduce((n, o) => n + o.quantity, 0);
      assert(
        held <= (eggs ? eggStock(s, b.id) : birds(s, b.id)),
        "Reserved farm stock cannot be removed.",
      );
    }
  }
  for (const p of s.products)
    assert(
      p.quantity >= 0 && reserved(s, p.id) <= p.quantity,
      "Reserved product stock cannot be removed.",
    );
}
