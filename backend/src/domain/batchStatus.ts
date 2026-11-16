import type { Entity, Workspace } from "./types.js";
export const isActiveBatch = (s: Workspace, b: Entity) =>
  b.status !== "Closed" &&
  s.sheds.find((r) => r.id === b.shedId)?.status === "Available";
