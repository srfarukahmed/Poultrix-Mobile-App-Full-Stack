import { Pressable, View } from "react-native";
import { Text } from "../../../app/providers/LocaleProvider";
import type { WorkspaceController } from "../../../app/WorkspaceController";
import { can, modules as catalog, stock, today } from "../../../domain";
import { Button, Card, Empty, Field, Icon, Pill } from "../../../shared/ui";
export function RecordListScreen({
  batchCard,
  exportData,
  db,
  newForm,
  own,
  pageTitle,
  rowSummary,
  search,
  setDetail,
  setSearch,
  styles,
  user,
  collection: key,
}: Pick<
  WorkspaceController,
  | "exportData"
  | "batchCard"
  | "db"
  | "newForm"
  | "own"
  | "pageTitle"
  | "rowSummary"
  | "search"
  | "setDetail"
  | "setSearch"
  | "styles"
  | "user"
> & { collection: string }) {
  if (!can(user, key))
    return (
      <Empty
        title="Access restricted"
        text="This module is not available for your role."
      />
    );
  const m = catalog[key];
  const rows = own(key).filter((r: any) =>
    JSON.stringify(r).toLowerCase().includes(search.toLowerCase()),
  );
  return (
    <>
      {pageTitle(
        m.title,
        "",
        (!m.adminOnly || user.role === "Admin") && (
          <Button icon="add" onPress={() => newForm(key)}>
            Add {key === "logs" ? "daily record" : "record"}
          </Button>
        ),
      )}
      <View style={{ marginBottom: 14 }}>
        <Button
          small
          secondary
          icon="download-outline"
          onPress={() => exportData(key)}
        >
          Export PDF
        </Button>
      </View>
      <Field
        label="Search records"
        value={search}
        placeholder="Search by name, date or details"
        onChange={setSearch}
      />
      {key === "batches"
        ? rows.map(batchCard)
        : rows.map((r: any) => (
            <Pressable
              accessibilityRole="button"
              key={r.id}
              onPress={() => setDetail({ kind: "record", key, row: r })}
            >
              <Card>
                <View style={[styles.row, { justifyContent: "space-between" }]}>
                  <View style={styles.row}>
                    <View style={styles.tileIcon}>
                      <Icon name={m.icon} />
                    </View>
                    <View style={{ flexShrink: 1 }}>
                      <Text style={styles.h3}>
                        {r.name ||
                          db.batches.find((b: any) => b.id === r.batchId)
                            ?.name ||
                          `Record ${r.id.slice(-5)}`}
                      </Text>
                      <Text style={[styles.muted, { marginTop: 5 }]}>
                        {rowSummary(key, r)}
                      </Text>
                    </View>
                  </View>
                  <Icon name="chevron-forward" size={19} />
                </View>
                <View style={[styles.row, { marginTop: 12 }]}>
                  {r.status && <Pill>{r.status}</Pill>}
                  {["feed", "medicines"].includes(key) &&
                    r.expiry < today() && <Pill>Expired</Pill>}
                  {key === "feed" && stock(db, key, r.id) <= 5 && (
                    <Pill tone="amber">Low stock</Pill>
                  )}
                  {key === "tasks" &&
                    r.status !== "Completed" &&
                    r.date < today() && <Pill>Overdue</Pill>}
                </View>
              </Card>
            </Pressable>
          ))}
      {!rows.length && (
        <Empty
          title={search ? "No matching records" : "No records yet"}
          text="Use Add record to create an entry. Prerequisite records must be created first."
        />
      )}
    </>
  );
}
