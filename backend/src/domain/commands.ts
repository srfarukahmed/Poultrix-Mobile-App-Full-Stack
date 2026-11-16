import { HttpError } from "../lib/errors.js";
import { modules } from "./catalog.js";
import { reconcileFeedLot } from "./feedUnits.js";
import { initialState } from "./seed.js";
import {
  available,
  birds,
  can,
  eggStock,
  related,
  stock,
} from "./selectors.js";
import type { Entity, User, Workspace } from "./types.js";
import { clone, today, uid } from "./utils.js";
const structuredClone = clone;
function fail(message: string): never {
  throw new HttpError(422, "VALIDATION", message);
}
function audit(
  s: Workspace,
  u: User,
  action: string,
  detail: string,
  before: Entity | null = null,
  after: Entity | null = null,
) {
  s.audit.unshift({
    id: uid(),
    owner: u.id,
    name: action,
    description: detail,
    before,
    after,
    date: new Date().toISOString(),
  });
  s.notifications.unshift({
    id: uid(),
    owner: u.id,
    name: action,
    description: detail,
    date: today(),
    read: false,
  });
}
export function saveRecord(
  state: Workspace,
  user: User,
  key: string,
  values: Record<string, any>,
  id?: string,
  proposedId?: string,
) {
  const s = structuredClone(state);
  if (!can(user, key)) fail("This role cannot access this module.");
  if (modules[key].adminOnly && user.role !== "Admin")
    fail("Only Admin can publish market prices.");
  const old = s[key].find((x: Entity) => x.id === id);
  if (old && old.owner !== user.id && user.role !== "Admin")
    fail("Record belongs to another user.");
  const v = { ...values };
  for (const [field, label, type = "text", ref = ""] of modules[key].fields) {
    const value = v[field];
    if (
      ![
        "optional",
        "optionalNumber",
        "optionalDate",
        "optionalRef",
        "image",
      ].includes(type) &&
      String(value ?? "").trim() === ""
    )
      fail(`${label} is required.`);
    if (
      ["number", "optionalNumber"].includes(type) &&
      value !== "" &&
      value != null
    ) {
      v[field] = Number(value);
      if (!Number.isFinite(v[field]) || v[field] < 0)
        fail(`${label} must be a non-negative number.`);
    }
    if (["date", "optionalDate"].includes(type) && value) {
      if (
        !/^\d{4}-\d{2}-\d{2}$/.test(value) ||
        new Date(value + "T12:00:00Z").toISOString().slice(0, 10) !== value
      )
        fail(`${label}: use a valid YYYY-MM-DD date.`);
    }
    if (
      type === "select" &&
      !(
        key === "products" && field === "category"
          ? (s.categories || initialState().categories)
              .filter((x: Entity) => x.status === "Active")
              .map((x: Entity) => x.name)
          : ref.split("|")
      ).includes(value)
    )
      fail(`Invalid ${label}.`);
    if (
      ["ref", "optionalRef"].includes(type) &&
      value &&
      !related(s, user, ref).some((x: Entity) => x.id === value)
    )
      fail(`Select an accessible ${label.toLowerCase()}.`);
  }
  if (user.role === "Admin" && old && !v.reason?.trim())
    fail("A reason is required for administrative corrections.");
  if (
    key === "feed" &&
    v.bags !== undefined &&
    v.bags !== "" &&
    !Number.isInteger(v.bags)
  )
    fail("Received bags must be a whole number.");
  if (key === "feed") {
    if (!Number.isInteger(Number(v.bags)) || Number(v.bags) <= 0)
      fail("Enter a positive whole number of received bags.");
    if (old?.needsBagConversion && !(Number(v.quantity) > 0))
      fail("Enter received kg to convert legacy feed records.");
    v.threshold = 5;
    v.needsBagConversion = false;
  }
  const whole = [
    "quantity",
    "mortality",
    "sample",
    "damaged",
    "pack",
    "capacity",
    "age",
  ];
  for (const f of whole) {
    if (
      v[f] !== undefined &&
      v[f] !== "" &&
      !Number.isInteger(Number(v[f])) &&
      !(
        f === "quantity" &&
        ["feed", "medicines", "treatments", "products", "wastage"].includes(key)
      )
    )
      fail(`${f} must be a whole number.`);
  }
  const excluding = { ...s, [key]: s[key].filter((x: Entity) => x.id !== id) };
  if (key === "categories") {
    if (
      s.categories.some(
        (x: Entity) =>
          x.id !== id && x.name.toLowerCase() === v.name.toLowerCase(),
      )
    )
      fail("Category name already exists.");
    if (
      old &&
      old.name !== v.name &&
      s.products.some((x: Entity) => x.category === old.name)
    )
      fail(
        "Referenced category names cannot change. Disable the category instead.",
      );
  }
  if (key === "movements") {
    if (old)
      fail(
        "Bird movements are retained. Add a compensating movement with a reason.",
      );
    if (v.quantity < 1) fail("Bird count must be positive.");
    const source = s.batches.find((x: Entity) => x.id === v.batchId);
    if (!source) fail("Batch not found.");
    if (source.status === "Closed")
      fail("Closed batches cannot receive movements.");
    if (
      ["Transfer", "Removal"].includes(v.type) &&
      v.quantity > birds(s, v.batchId)
    )
      fail("Movement exceeds available birds.");
    if (v.type === "Transfer" && (!v.targetId || v.targetId === v.batchId))
      fail("Select a different destination batch.");
    const destination =
      v.type === "Transfer"
        ? s.batches.find((x: Entity) => x.id === v.targetId)
        : source;
    if (!destination) fail("Batch not found.");
    if (destination.status === "Closed") fail("Destination batch is closed.");
    if (v.type === "Transfer" && destination.type !== source.type)
      fail("Transfer batches must use the same production type.");
    if (
      v.type !== "Removal" &&
      birds(s, destination.id) + v.quantity >
        s.sheds.find((x: Entity) => x.id === destination.shedId)!.capacity
    )
      fail("Movement exceeds destination shed capacity.");
  }
  if (key === "wastage") {
    if (s.feed.find((r: Entity) => r.id === v.feedId)?.needsBagConversion)
      fail("Set received bags in feed inventory before recording consumption.");
    v.feedUnit = "bag";
    if (v.quantity <= 0 || v.quantity > stock(excluding, "feed", v.feedId))
      fail("Enter positive wastage within available feed stock.");
  }
  if (key === "sheds") {
    if (s.farms.find((x: Entity) => x.id === v.farmId)?.status === "Archived")
      fail("Restore the farm before assigning sheds.");
    const occupied = s.batches.filter(
      (x: Entity) => x.shedId === id && x.status !== "Closed",
    );
    if (occupied.some((x: Entity) => birds(s, x.id) > v.capacity))
      fail("Capacity cannot be below current occupancy.");
  }
  if (key === "batches") {
    if (old)
      fail(
        "Placement records are immutable. Close a depleted batch or create a new batch.",
      );
    if (v.quantity <= 0) fail("A batch needs at least one bird.");
    const shed = s.sheds.find((x: Entity) => x.id === v.shedId);
    if (!shed) fail("Shed not found.");
    if (
      s.farms.find((x: Entity) => x.id === shed.farmId)?.status === "Archived"
    )
      fail("Restore the farm before placing a batch.");
    if (shed.status !== "Available") fail("Shed is not available.");
    if (
      s.batches.some(
        (x: Entity) => x.shedId === v.shedId && x.status !== "Closed",
      )
    )
      fail("This shed already has an active batch.");
    if (v.quantity > shed.capacity)
      fail("Bird quantity exceeds shed capacity.");
  }
  if (
    ["logs", "eggs", "treatments"].includes(key) &&
    s.batches.find((x: Entity) => x.id === v.batchId)?.status === "Closed"
  )
    fail("Closed batches cannot receive new records.");
  if (key === "logs") {
    if (s.feed.find((r: Entity) => r.id === v.feedId)?.needsBagConversion)
      fail("Set received bags in feed inventory before recording consumption.");
    v.feedUnit = "bag";
    if (
      s.logs.some(
        (x: Entity) =>
          x.id !== id && x.batchId === v.batchId && x.date === v.date,
      )
    )
      fail("A daily log already exists for this batch and date.");
    if (v.mortality > birds(excluding, v.batchId))
      fail("Mortality exceeds remaining birds.");
    if (v.feed > stock(excluding, "feed", v.feedId))
      fail("Feed use exceeds available stock.");
    if (Number(v.sample) > 0 !== Number(v.weight) > 0)
      fail("Provide both sampled birds and their total weight.");
    if (v.sample > birds(excluding, v.batchId))
      fail("Sample count exceeds birds.");
    if (v.humidity > 100) fail("Humidity cannot exceed 100%.");
  }
  if (key === "eggs") {
    if (v.damaged > v.quantity) fail("Damaged eggs exceed collection.");
    if (v.pack < 1) fail("Pack size must be positive.");
    if (eggStock(excluding, v.batchId) + v.quantity - v.damaged < 0)
      fail("Correction would make egg stock negative.");
  }
  if (key === "treatments" && v.status === "Administered") {
    const med = s.medicines.find((x: Entity) => x.id === v.medicineId);
    if (!med) fail("Supply not found.");
    if (med.expiry < v.date) fail("Expired supplies cannot be administered.");
    if (v.quantity > stock(excluding, "medicines", v.medicineId))
      fail("Usage exceeds stock.");
  }
  if (["feed", "medicines"].includes(key) && old) {
    const used =
      (key === "feed" ? Number(old.bags || 0) : old.quantity) -
      stock(s, key, old.id);
    if ((key === "feed" ? v.bags : v.quantity) < used)
      fail("Received quantity cannot be less than stock already used.");
  }
  if (key === "finance" && v.paid > v.amount)
    fail("Payment cannot exceed transaction amount.");
  if (key === "prices" && v.maximum < v.minimum)
    fail("Maximum price must be at least minimum price.");
  if (key === "products") {
    if (
      ["bird", "egg", "bag", "piece"].includes(v.unit) &&
      (!Number.isInteger(v.quantity) || !Number.isInteger(v.minimum))
    )
      fail("Count-based stock and minimum orders must be whole numbers.");
    if (v.minimum < 1 || v.minimum > v.quantity || v.price <= 0)
      fail("Check price, minimum order and quantity.");
    if (
      user.role === "Farmer" &&
      !(s.categories || initialState().categories).some(
        (x: Entity) =>
          x.name === v.category &&
          x.group === "Farm produce" &&
          x.status === "Active",
      )
    )
      fail("Farmers list farm-produced birds, eggs or chicks.");
    if (v.batchId && !["bird", "egg"].includes(v.unit))
      fail("Linked farm stock must use bird or egg units.");
    if (v.batchId && (v.category === "Eggs") !== (v.unit === "egg"))
      fail("Match the unit to linked stock.");
    if (
      v.batchId &&
      v.quantity >
        (v.category === "Eggs" ? eggStock(s, v.batchId) : birds(s, v.batchId))
    )
      fail("Listing exceeds linked farm stock.");
    if (
      old &&
      s.orders.some(
        (x: Entity) =>
          x.productId === id &&
          !["Completed", "Cancelled", "Rejected"].includes(x.status),
      )
    )
      fail("Finish active orders before editing this listing.");
    v.status =
      user.role === "Admin"
        ? v.status || old?.status || "Pending Review"
        : "Pending Review";
  }
  if (
    key === "reviews" &&
    s.reviews.some((x: Entity) => x.orderId === v.orderId && x.id !== id)
  )
    fail("This order already has a review.");
  const row = {
    ...old,
    ...v,
    id: old?.id || proposedId || uid(),
    owner: old?.owner || user.id,
    status:
      v.status ||
      old?.status ||
      (["tasks"].includes(key)
        ? "Pending"
        : ["complaints"].includes(key)
          ? "Submitted"
          : undefined),
  };
  if (id) s[key] = s[key].map((x: Entity) => (x.id === id ? row : x));
  else s[key].unshift(row);
  audit(
    s,
    user,
    old ? "Record updated" : "Record created",
    `${modules[key].title}: ${row.name || row.id}`,
    old,
    row,
  );
  if (key === "feed") reconcileFeedLot(s, row.id);
  return s;
}
export function removeRecord(
  state: Workspace,
  u: User,
  key: string,
  id: string,
  reason = "",
) {
  const s = structuredClone(state),
    r = s[key].find((x: Entity) => x.id === id);
  if (!can(u, key) || !r || (r.owner !== u.id && u.role !== "Admin"))
    fail("Not permitted.");
  if (u.role === "Admin" && !reason.trim()) fail("Enter a correction reason.");
  if (
    [
      "logs",
      "finance",
      "treatments",
      "eggs",
      "batches",
      "movements",
      "wastage",
    ].includes(key)
  )
    fail("Historical records are retained. Use an edit or reversal instead.");
  const linked: Record<string, [string, string][]> = {
    farms: [["sheds", "farmId"]],
    sheds: [["batches", "shedId"]],
    feed: [
      ["logs", "feedId"],
      ["wastage", "feedId"],
    ],
    medicines: [["treatments", "medicineId"]],
    products: [["orders", "productId"]],
  };
  if (
    key === "categories" &&
    s.products.some((x: Entity) => x.category === r.name)
  )
    fail(
      "Referenced categories cannot be deleted. Disable the category instead.",
    );
  if (
    (linked[key] || []).some(([table, field]) =>
      s[table].some((x: Entity) => x[field] === id),
    )
  )
    fail("Referenced records cannot be deleted. Archive or retain them.");
  s[key] = s[key].filter((x: Entity) => x.id !== id);
  audit(s, u, "Record removed", `${key}: ${r.name}. ${reason}`, r, null);
  return s;
}
export function cartChange(
  state: Workspace,
  u: User,
  id: string,
  quantity: number,
) {
  if (u.role !== "Buyer") fail("Only buyers can use the cart.");
  const s = structuredClone(state),
    p = s.products.find((x: Entity) => x.id === id);
  if (!p || p.status !== "Published") fail("Product unavailable.");
  if (
    quantity !== 0 &&
    (!Number.isInteger(quantity) ||
      quantity < p.minimum ||
      quantity > available(s, p))
  )
    fail("Check minimum order and available stock.");
  s.cart = s.cart.filter(
    (x: Entity) => !(x.owner === u.id && x.productId === id),
  );
  if (quantity)
    s.cart.push({ id: uid(), owner: u.id, productId: id, quantity });
  return s;
}
export function checkout(state: Workspace, u: User, address: string) {
  if (u.role !== "Buyer") fail("Only buyers can checkout.");
  if (!address?.trim()) fail("Delivery address is required.");
  let s = structuredClone(state);
  const rows = s.cart.filter((x: Entity) => x.owner === u.id);
  if (!rows.length) fail("Your cart is empty.");
  for (const row of rows) {
    const p = s.products.find((x: Entity) => x.id === row.productId);
    if (!p || p.status !== "Published" || row.quantity > available(s, p))
      fail("Stock changed. Review your cart.");
    s.orders.unshift({
      id: uid(),
      owner: p.owner,
      buyer: u.id,
      productId: p.id,
      name: p.name,
      category: p.category,
      batchId: p.batchId,
      quantity: row.quantity,
      unit: p.unit,
      price: p.price,
      total: row.quantity * p.price,
      paid: 0,
      address,
      status: "Placed",
      date: today(),
      history: [{ status: "Placed", date: new Date().toISOString() }],
    });
  }
  s.cart = s.cart.filter((x: Entity) => x.owner !== u.id);
  audit(
    s,
    u,
    "Order placed",
    `${rows.length} separate product orders created.`,
  );
  return s;
}
export function transition(
  state: Workspace,
  u: User,
  id: string,
  next: string,
  reason = "",
) {
  const s = structuredClone(state),
    o = s.orders.find((x: Entity) => x.id === id);
  if (!o) fail("Order not found.");
  const admin = u.role === "Admin",
    seller = u.id === o.owner && ["Farmer", "Seller"].includes(u.role),
    buyer = u.id === o.buyer && u.role === "Buyer";
  const allowed: Record<string, string[]> = {
    Placed: ["Accepted", "Rejected", "Cancelled"],
    Accepted: ["Preparing", "Cancelled"],
    Preparing: ["Dispatched"],
    Dispatched: ["Delivered"],
    Delivered: ["Completed"],
  };
  if (!allowed[o.status]?.includes(next)) fail("Invalid order transition.");
  if (
    next === "Completed"
      ? !buyer && !admin
      : next === "Cancelled"
        ? !buyer && !seller && !admin
        : !seller && !admin
  )
    fail("This action belongs to another role.");
  if (next === "Cancelled" && o.status === "Accepted" && !seller && !admin)
    fail("Contact the seller to cancel an accepted order.");
  if (admin && !reason.trim()) fail("An admin reason is required.");
  const p = s.products.find((x: Entity) => x.id === o.productId);
  if (!p) fail("Product unavailable.");
  if (next === "Accepted" && o.quantity > available(s, p))
    fail("Insufficient available stock.");
  if (next === "Dispatched") {
    if (o.settlement && !o.settlement.acknowledged)
      fail("Buyer must acknowledge the final weight invoice first.");
    if (p.quantity < o.quantity) fail("Insufficient physical stock.");
    if (o.batchId) {
      if (
        s.treatments.some(
          (x: Entity) =>
            x.batchId === o.batchId &&
            x.status === "Administered" &&
            x.withdrawal &&
            x.withdrawal >= today(),
        )
      )
        fail("Withdrawal period requires review before dispatch.");
      if (
        o.quantity >
        (o.category === "Eggs" ? eggStock(s, o.batchId) : birds(s, o.batchId))
      )
        fail("Linked farm stock is insufficient.");
    }
    p.quantity -= o.quantity;
    o.deducted = true;
    if (!p.quantity) p.status = "Sold Out";
  }
  o.status = next;
  o.history.push({ status: next, date: new Date().toISOString() });
  audit(s, u, `Order ${next}`, `${o.name}. ${reason}`);
  s.notifications.unshift({
    id: uid(),
    owner: u.id === o.buyer ? o.owner : o.buyer,
    name: `Order ${next}`,
    description: o.name,
    date: today(),
    read: false,
  });
  return s;
}
