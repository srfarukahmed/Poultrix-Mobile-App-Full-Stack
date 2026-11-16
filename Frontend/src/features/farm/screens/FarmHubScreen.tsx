import { Pressable, View } from "react-native";
import { Text } from "../../../app/providers/LocaleProvider";
import type { WorkspaceController } from "../../../app/WorkspaceController";
import { modules as catalog } from "../../../domain";
import { Button, Icon } from "../../../shared/ui";
export function FarmHubScreen({
  db,
  farmKeys,
  go,
  own,
  pageTitle,
  styles,
  tr,
  admin = false,
}: Pick<
  WorkspaceController,
  "db" | "farmKeys" | "go" | "own" | "pageTitle" | "styles" | "tr"
> & { admin?: boolean }) {
  return (
    <>
      {pageTitle(
        admin ? "Management" : "My farm",
        admin
          ? "Inspect and manage platform records. All corrections require a reason."
          : "",
      )}
      <View style={styles.moduleGrid}>
        {(admin
          ? [...farmKeys, "products", "prices", "complaints", "reviews"]
          : farmKeys
        )
          .filter(
            (k) =>
              k !== "eggs" ||
              admin ||
              own("farms").some((x: any) =>
                ["Layer", "Mixed"].includes(x.type),
              ),
          )
          .map((k) => (
            <Pressable
              accessibilityRole="button"
              key={k}
              onPress={() => go(k)}
              style={styles.module}
            >
              <View style={styles.tileIcon}>
                <Icon name={catalog[k].icon} size={24} />
              </View>
              <Text style={[styles.h3, { marginTop: 17 }]}>
                {tr(catalog[k].title)}
              </Text>
              <View
                style={[
                  styles.row,
                  { justifyContent: "space-between", marginTop: 8 },
                ]}
              >
                <Text style={styles.muted}>
                  {(admin ? db[k] : own(k)).length} records
                </Text>
                <Icon name="arrow-forward" size={18} />
              </View>
            </Pressable>
          ))}
      </View>
      {admin && (
        <Button secondary onPress={() => go("Orders")}>
          Manage all orders
        </Button>
      )}
    </>
  );
}
