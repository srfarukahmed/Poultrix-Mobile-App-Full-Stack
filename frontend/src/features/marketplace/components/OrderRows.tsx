import { Pressable, View } from "react-native";
import { Text } from "../../../app/providers/LocaleProvider";
import type { WorkspaceController } from "../../../app/WorkspaceController";
import { money } from "../../../domain";
import type { Entity } from "../../../domain/types";
import { Card, Empty, Icon, Pill } from "../../../shared/ui";
export function OrderRows({
  C,
  setDetail,
  styles,
  user,
  rows,
}: Pick<WorkspaceController, "C" | "setDetail" | "styles" | "user"> & {
  rows: Entity[];
}) {
  return rows.length ? (
    rows.map((o) => (
      <Pressable
        accessibilityRole="button"
        key={o.id}
        onPress={() => setDetail({ kind: "order", row: o })}
      >
        <Card>
          <View style={[styles.row, { justifyContent: "space-between" }]}>
            <View style={[styles.row, { flex: 1 }]}>
              <View style={styles.tileIcon}>
                <Icon name="receipt-outline" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.h3}>{o.name}</Text>
                <Text style={styles.small}>
                  #{o.id.slice(-6).toUpperCase()} · {o.date} · {o.quantity}{" "}
                  {o.unit}
                </Text>
              </View>
            </View>
            <Pill>{o.status}</Pill>
          </View>
          <View
            style={[
              styles.row,
              { justifyContent: "space-between", marginTop: 17 },
            ]}
          >
            <Text style={{ fontWeight: "700", color: C.green }}>
              {money(o.total)}
            </Text>
            <Text style={styles.small}>
              {o.paid >= o.total
                ? "Paid"
                : o.paid > 0
                  ? "Partially paid"
                  : "Unpaid"}
            </Text>
            <Icon name="chevron-forward" size={17} />
          </View>
        </Card>
      </Pressable>
    ))
  ) : (
    <Empty
      title="No orders yet"
      text={
        user.role === "Buyer"
          ? "Your purchases will appear here."
          : "Incoming orders will appear here."
      }
    />
  );
}
