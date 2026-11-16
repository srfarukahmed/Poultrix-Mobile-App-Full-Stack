import type { WorkspaceController } from "../../../app/WorkspaceController";
import { money, stock } from "../../../domain";
import type { Entity } from "../../../domain/types";
export function formatRecordSummary({
  db,
  collection: key,
  row: r,
}: Pick<WorkspaceController, "db"> & { collection: string; row: Entity }) {
  switch (key) {
    case "farms":
      return `${r.location} · ${r.type}`;
    case "sheds":
      return `${db.farms.find((x: any) => x.id === r.farmId)?.name} · ${r.capacity} bird capacity`;
    case "logs":
      return `${r.date} · ${r.feedUnit === "kg-legacy" ? `${r.feedKg} kg awaiting conversion` : `${r.feed} bags feed`} · ${r.mortality} mortality`;
    case "feed":
      return `${r.needsBagConversion ? "Bag count needed" : `${stock(db, "feed", r.id)} bags available`} · ${money(r.cost)} received`;
    case "medicines":
      return `${stock(db, "medicines", r.id)} ${r.unit} · expires ${r.expiry}`;
    case "treatments":
      return `${r.date} · ${r.quantity} used / planned · ${r.route}`;
    case "eggs":
      return `${r.date} · ${r.quantity - r.damaged} saleable · ${r.damaged} damaged`;
    case "finance":
      return `${r.kind} · ${money(r.amount)} · ${money(r.paid)} paid`;
    case "tasks":
      return `Due ${r.date} · ${r.recurrence}`;
    case "complaints":
      return r.description;
    case "reviews":
      return `${r.rating}/5 · ${r.description}`;
    default:
      return r.description || "";
  }
}
