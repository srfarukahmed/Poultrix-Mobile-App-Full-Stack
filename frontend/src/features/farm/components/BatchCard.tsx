import { Pressable, View } from "react-native";
import { Text } from "../../../app/providers/LocaleProvider";
import type { WorkspaceController } from "../../../app/WorkspaceController";
import { birds, isActiveBatch } from "../../../domain";
import type { Entity } from "../../../domain/types";
import { Card, Icon, Pill } from "../../../shared/ui";
export function BatchCard({
  db,
  setDetail,
  styles,
  row: b,
}: Pick<WorkspaceController, "db" | "setDetail" | "styles"> & { row: Entity }) {
  const count = birds(db, b.id),
    shed = db.sheds.find((x: any) => x.id === b.shedId),
    farm = db.farms.find((x: any) => x.id === shed?.farmId);
  const logs = db.logs.filter((x: any) => x.batchId === b.id);
  return (
    <Pressable
      accessibilityRole="button"
      key={b.id}
      onPress={() => setDetail({ kind: "batch", row: b })}
    >
      <Card>
        <View style={[styles.row, { justifyContent: "space-between" }]}>
          <View style={styles.row}>
            <View style={styles.tileIcon}>
              <Icon
                name={b.type === "Layer" ? "egg-outline" : "layers-outline"}
              />
            </View>
            <View>
              <Text style={styles.h3}>{b.name}</Text>
              <Text style={styles.small}>
                {farm?.name} · {shed?.name}
              </Text>
            </View>
          </View>
          <Pill>
            {b.status === "Closed"
              ? "Closed"
              : isActiveBatch(db, b)
                ? "Active"
                : "Paused"}
          </Pill>
        </View>
        <View
          style={[
            styles.row,
            { justifyContent: "space-between", marginTop: 23 },
          ]}
        >
          <View>
            <Text style={styles.small}>LIVE BIRDS</Text>
            <Text style={styles.bigNumber}>{count.toLocaleString()}</Text>
          </View>
          <View>
            <Text style={styles.small}>PRODUCTION</Text>
            <Text style={[styles.body, { fontWeight: "600" }]}>{b.type}</Text>
          </View>
          <View>
            <Text style={styles.small}>DAILY LOGS</Text>
            <Text style={[styles.body, { fontWeight: "600" }]}>
              {logs.length}
            </Text>
          </View>
          <Icon name="chevron-forward" size={18} />
        </View>
      </Card>
    </Pressable>
  );
}
