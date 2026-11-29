import { Linking, Pressable, View } from "react-native";
import type { WorkspaceController } from "../../../app/WorkspaceController";
import { Text } from "../../../app/providers/LocaleProvider";
import { config } from "../../../services/config";
import { AppearancePanel, Button, Card, Choices } from "../../../shared/ui";
export function SettingsScreen({
  db,
  exportData,
  go,
  pageTitle,
  reset,
  sectionHead,
  setDb,
  styles,
  user,
}: Pick<
  WorkspaceController,
  | "db"
  | "exportData"
  | "go"
  | "pageTitle"
  | "reset"
  | "sectionHead"
  | "setDb"
  | "styles"
  | "user"
>) {
  return (
    <>
      {pageTitle("Settings", "")}
      <AppearancePanel />
      <Pressable
        accessibilityRole="link"
        onPress={() => void Linking.openURL("https://open-meteo.com/")}
      >
        <Text style={[styles.small, { marginBottom: 16 }]}>
          Weather source: Open-Meteo
        </Text>
      </Pressable>
      <Card>
        <Text style={styles.h3}>
          {config.mode === "api" ? "Server mode" : "Demo mode"}
        </Text>
        <Text style={[styles.body, { marginVertical: 14 }]}>
          {config.mode === "api"
            ? "Your data is synchronized with the connected server."
            : "Demo records are saved on this device."}
        </Text>
      </Card>
      <Card>
        <Text style={styles.h3}>Notifications</Text>
        <Text style={[styles.muted, { marginVertical: 12 }]}>
          In-app notifications only. Device push is not configured.
        </Text>
        <Choices
          options={[
            { value: true, label: "Enabled" },
            { value: false, label: "Muted" },
          ]}
          value={user.notifications !== false}
          onChange={(v: boolean) =>
            setDb({
              ...db,
              users: db.users.map((x: any) =>
                x.id === user.id ? { ...x, notifications: v } : x,
              ),
            })
          }
        />
      </Card>
      {user.role === "Admin" && (
        <Card>
          <Text style={styles.h3}>Categories and units</Text>
          <Text style={[styles.body, { marginTop: 12 }]}>
            Manage product categories.
          </Text>

          <View style={{ marginTop: 15 }}>
            <Button secondary onPress={() => go("categories")}>
              Manage categories
            </Button>
          </View>
        </Card>
      )}
      <View style={styles.wrap}>
        <Button secondary onPress={() => exportData()}>
          Export my data as PDF
        </Button>
        <Button secondary onPress={() => go("Profile")}>
          Profile & language
        </Button>
        {user.role === "Admin" && config.mode === "demo" && (
          <Button danger secondary onPress={reset}>
            Reset demo data
          </Button>
        )}
      </View>
      {user.role === "Admin" && (
        <>
          {sectionHead("Audit history")}
          {db.audit.map((r: any) => (
            <Card key={r.id}>
              <Text style={styles.h3}>{r.name}</Text>
              <Text style={[styles.body, { marginTop: 6 }]}>
                {r.description}
              </Text>
              <Text style={styles.small}>
                {db.users.find((x: any) => x.id === r.owner)?.name} · {r.date}
              </Text>
              {r.before && (
                <Text style={styles.small}>
                  Previous record preserved in local audit data.
                </Text>
              )}
            </Card>
          ))}
        </>
      )}
    </>
  );
}
