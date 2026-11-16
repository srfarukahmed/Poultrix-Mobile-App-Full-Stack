import { batchPerformance, money } from "../../../domain";
import type { Entity, User, Workspace } from "../../../domain/types";
import type { PdfSection } from "../../../services/pdfDocument";
export function batchReportSections(
  db: Workspace,
  user: User,
  batches: Entity[],
): PdfSection[] {
  const total = batchPerformance(
    db,
    user,
    batches.map((b) => b.id),
  );
  return [
    {
      title: "Totals",
      columns: ["Metric", "Value"],
      rows: [
        ["Batches", batches.length],
        ["Live birds", total.birds],
        ["Costs", money(total.costs)],
        ["Revenue", money(total.revenue)],
        ["Profit", money(Math.max(0, total.profit))],
        ["Loss", money(Math.max(0, -total.profit))],
        ["Net profit / loss", money(total.profit)],
        ["Recorded mortality", total.mortality],
      ],
    },
    {
      title: "Batch calculations",
      columns: ["Batch", "Costs", "Revenue", "Profit", "Loss"],
      rows: batches.map((b) => {
        const p = batchPerformance(db, user, [b.id]);
        return [
          b.name,
          money(p.costs),
          money(p.revenue),
          money(Math.max(0, p.profit)),
          money(Math.max(0, -p.profit)),
        ];
      }),
    },
    ...batches.map((b) => {
      const p = batchPerformance(db, user, [b.id]);
      return {
        title: b.name,
        columns: ["Metric", "Value"],
        rows: [
          ["Calculation", b.status === "Closed" ? "Final" : "To date"],
          ["Live birds", p.birds],
          ["Chick cost", money(p.placement)],
          ["Feed cost", money(p.feed)],
          ["Medicine cost", money(p.medicine)],
          ["Other expenses", money(p.expenses)],
          ["Costs", money(p.costs)],
          ["Revenue", money(p.revenue)],
          ["Net profit / loss", money(p.profit)],
          ["Recorded mortality", p.mortality],
        ],
      };
    }),
  ];
}
