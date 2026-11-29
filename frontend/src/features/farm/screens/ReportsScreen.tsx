import { View } from "react-native";
import { Text } from "../../../app/providers/LocaleProvider";
import type { WorkspaceController } from "../../../app/WorkspaceController";
import { batchPerformance, isActiveBatch, money } from "../../../domain";
import { Button, Card, Choices, Empty, Pill } from "../../../shared/ui";
import { batchReportSections } from "../utils/batchReport";

export function ReportsScreen({
  db,
  exportPdfDocument,
  filter,
  own,
  pageTitle,
  setFilter,
  stat,
  styles,
  user,
}: Pick<
  WorkspaceController,
  | "db"
  | "exportPdfDocument"
  | "filter"
  | "own"
  | "pageTitle"
  | "setFilter"
  | "stat"
  | "styles"
  | "user"
>) {
  if (!["Farmer", "Admin"].includes(user.role))
    return <Empty title="Farm reports are restricted" />;
  const batches = own("batches");
  const selected =
    filter === "All"
      ? batches.filter((b) => isActiveBatch(db, b))
      : filter === "History"
        ? batches
        : batches.filter((b) => b.id === filter);
  const totals = batchPerformance(
    db,
    user,
    selected.map((b) => b.id),
  );
  const exportSelection = () =>
    exportPdfDocument(
      "Farm report",
      batchReportSections(db, user, selected),
      filter === "All"
        ? "Active batches"
        : filter === "History"
          ? "All batches"
          : selected[0]?.name,
    );
  return (
    <>
      {pageTitle(
        "Reports",
        "",
        <Button secondary icon="download-outline" onPress={exportSelection}>
          Export PDF
        </Button>,
      )}
      <Card>
        <Choices
          options={[
            { value: "All", label: "Active batches" },
            { value: "History", label: "All batches" },
            ...batches.map((b) => ({ value: b.id, label: b.name })),
          ]}
          value={filter}
          onChange={setFilter}
        />
        <Text style={[styles.small, { marginTop: 16 }]}>
          Final for closed batches. To date for other batches.
        </Text>
      </Card>
      <View style={styles.stats}>
        {stat("Costs", money(totals.costs), "wallet-outline")}
        {stat("Revenue", money(totals.revenue), "trending-up-outline")}
        {stat(
          "Profit",
          money(Math.max(0, totals.profit)),
          "add-circle-outline",
        )}
        {stat(
          "Loss",
          money(Math.max(0, -totals.profit)),
          "remove-circle-outline",
        )}
      </View>
      {selected.length === 0 && <Empty title="No active batches" />}
      {selected.map((b) => {
        const p = batchPerformance(db, user, [b.id]);
        return (
          <Card key={b.id}>
            <View
              style={[
                styles.row,
                { justifyContent: "space-between", flexWrap: "wrap" },
              ]}
            >
              <Text style={styles.h3}>{b.name}</Text>
              <Pill>
                {b.status === "Closed"
                  ? "Final"
                  : isActiveBatch(db, b)
                    ? "Active"
                    : "Paused"}
              </Pill>
            </View>
            <View style={{ marginTop: 18 }}>
              {[
                ["Chick cost", p.placement],
                ["Feed cost", p.feed],
                ["Medicine cost", p.medicine],
                ["Other expenses", p.expenses],
                ["Costs", p.costs],
                ["Revenue", p.revenue],
                ["Profit", Math.max(0, p.profit)],
                ["Loss", Math.max(0, -p.profit)],
              ].map(([label, value]) => (
                <View
                  key={label}
                  style={[
                    styles.listRow,
                    { justifyContent: "space-between", gap: 12 },
                  ]}
                >
                  <Text style={styles.body}>{label}</Text>
                  <Text style={styles.h3}>{money(value)}</Text>
                </View>
              ))}
            </View>
            <View style={{ marginTop: 16 }}>
              <Button
                small
                secondary
                icon="download-outline"
                onPress={() =>
                  exportPdfDocument(
                    "Batch report",
                    batchReportSections(db, user, [b]),
                    b.name,
                  )
                }
              >
                Export batch PDF
              </Button>
            </View>
          </Card>
        );
      })}
    </>
  );
}
