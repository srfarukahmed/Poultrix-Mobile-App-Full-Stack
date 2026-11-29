import { available, initialState } from "../../domain/index.js";
import type { Workspace, User, Entity } from "../../domain/types.js";
import type { Config } from "../../config.js";
import { clean } from "../../lib/errors.js";
import { createHmac } from "node:crypto";
export function signedMediaUrl(id: string, config: Config) {
  const expires = Math.floor(Date.now() / 1000) + 900;
  const signature = createHmac("sha256", config.MEDIA_SIGNING_SECRET)
    .update(`${id}:${expires}`)
    .digest("hex");
  return `${config.PUBLIC_BASE_URL}/api/v1/media/${id}?expires=${expires}&signature=${signature}`;
}
export function signImages<T>(value: T, config: Config, field?:string): T {
  if (Array.isArray(value)) return value.map((v) => signImages(v, config,field)) as T;
  if (value && typeof value === "object")
    return Object.fromEntries(
      Object.entries(value).map(([k, v]) => [k, signImages(v, config,k)]),
    ) as T;
  if (field === "photo" && typeof value === "string" && /^media:\/\/[a-f0-9-]{36}$/.test(value))
    return signedMediaUrl(value.slice(8), config) as T;
  return value;
}
export function snapshot(
  full: Workspace,
  actor: User,
  config: Config,
  sign = true,
): Workspace {
  const state = {
    version: 1,
    feedUnitVersion: 2,
    revision: full.revision,
    users: [],
  } as unknown as Workspace;
  for (const k of Object.keys(initialState()))
    if (Array.isArray(full[k])) state[k] = [];
  if (actor.role === "Admin")
    return sign ? signImages(clean(full), config) : clean(full);
  const own = (k: string) =>
    full[k].filter((r: Entity) => r.owner === actor.id);
  if (actor.role === "Farmer")
    for (const k of [
      "farms",
      "sheds",
      "batches",
      "logs",
      "feed",
      "medicines",
      "treatments",
      "eggs",
      "finance",
      "tasks",
      "movements",
      "wastage",
    ])
      state[k] = own(k);
  state.orders = full.orders.filter(
    (r) => r.owner === actor.id || r.buyer === actor.id,
  );
  state.notifications = own("notifications");
  state.complaints = own("complaints");
  state.reviews = own("reviews");
  state.categories = full.categories.filter((r) => r.status === "Active");
  state.prices = full.prices.filter((r) => r.status === "Published");
  const involvedProducts = new Set(
    [...state.orders, ...own("cart"), ...own("saved")].map((r) => r.productId),
  );
  if (actor.role === "Buyer") {
    state.cart = own("cart");
    state.saved = own("saved");
    state.products = full.products
      .filter(
        (p) =>
          (p.status === "Published" &&
            full.users.some(
              (u) =>
                u.id === p.owner &&
                u.status === "Active" &&
                ["Farmer", "Seller", "Admin"].includes(u.role),
            ) &&
            full.categories.some(
              (c) => c.name === p.category && c.status === "Active",
            )) ||
          involvedProducts.has(p.id),
      )
      .map((p) => {
        const { batchId, reason, ...publicRow } = p;
        const seller = full.users.find((u) => u.id === p.owner);
        const permitted =
          p.status === "Published" &&
          seller?.status === "Active" &&
          ["Farmer", "Seller", "Admin"].includes(seller.role) &&
          full.categories.some(
            (c) => c.name === p.category && c.status === "Active",
          );
        return {
          ...publicRow,
          availableQuantity: permitted ? available(full, p) : 0,
        } as Entity;
      });
    state.orders = state.orders.map((o) => {
      const { batchId, ...publicOrder } = o;
      return publicOrder as Entity;
    });
  } else state.products = own("products");
  const involved = new Set([
    actor.id,
    ...state.orders.flatMap((o) => [o.owner, o.buyer]),
    ...state.products.map((p) => p.owner),
  ]);
  state.users = full.users
    .filter((u) => involved.has(u.id))
    .map((u) =>
      u.id === actor.id
        ? u
        : {
            id: u.id,
            owner: u.id,
            name: u.name,
            email: "",
            role: u.role,
            status: u.status,
            verification: u.verification,
            business: u.business,
            photo: u.photo,
          },
    );
  return sign ? signImages(clean(state), config) : clean(state);
}
