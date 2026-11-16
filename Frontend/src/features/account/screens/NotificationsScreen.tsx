import { View } from "react-native";
import { Text } from "../../../app/providers/LocaleProvider";
import type { WorkspaceController } from "../../../app/WorkspaceController";
import { Button, Card, Empty, Icon, Pill } from "../../../shared/ui";
export function NotificationsScreen({
  db,
  pageTitle,
  setDb,
  styles,
  user,
}: Pick<
  WorkspaceController,
  "db" | "pageTitle" | "setDb" | "styles" | "user"
>) {
  const rows = db.notifications.filter((x: any) => x.owner === user.id);
  return (
    <>
      {pageTitle(
        "Notifications",
        "Activity updates for your account.",
        <Button
          secondary
          small
          onPress={() =>
            setDb({
              ...db,
              notifications: db.notifications.map((x: any) =>
                x.owner === user.id ? { ...x, read: true } : x,
              ),
            })
          }
        >
          Mark all read
        </Button>,
      )}
      {rows.map((r: any) => (
        <Card key={r.id}>
          <View style={styles.row}>
            <Icon
              name={
                r.read ? "checkmark-circle-outline" : "notifications-outline"
              }
            />
            <View style={{ flex: 1 }}>
              <Text style={styles.h3}>{r.name}</Text>
              <Text style={styles.muted}>{r.description}</Text>
              <Text style={styles.small}>{r.date}</Text>
            </View>
            {!r.read && <Pill>New</Pill>}
          </View>
        </Card>
      ))}
      {!rows.length && (
        <Empty
          title="You’re all caught up"
          text="Order and record updates will appear here."
        />
      )}
    </>
  );
}
