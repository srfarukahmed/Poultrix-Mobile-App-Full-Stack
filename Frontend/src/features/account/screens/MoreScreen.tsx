import { Pressable, View } from "react-native";
import { Text } from "../../../app/providers/LocaleProvider";
import type { WorkspaceController } from "../../../app/WorkspaceController";
import { modules as catalog } from "../../../domain";
import { Button, Icon } from "../../../shared/ui";
export function MoreScreen({
  go,
  pageTitle,
  styles,
  tr,
  user,
}: Pick<WorkspaceController, "go" | "pageTitle" | "styles" | "tr" | "user">) {
  return (
    <>
      {pageTitle("More", "")}
      <View style={styles.moduleGrid}>
        {[
          ["Profile", "person-outline"],
          ["Orders", "receipt-outline"],
          ["prices", "trending-up-outline"],
          ["Notifications", "notifications-outline"],
          ...(user.role === "Buyer"
            ? [
                ["complaints", "chatbox-outline"],
                ["reviews", "star-outline"],
              ]
            : []),
        ].map(([k, ic]) => (
          <Pressable
            accessibilityRole="button"
            key={k}
            onPress={() => go(k)}
            style={styles.module}
          >
            <Icon name={ic} />
            <Text style={[styles.h3, { marginTop: 12 }]}>
              {tr(catalog[k]?.title || k)}
            </Text>
          </Pressable>
        ))}
      </View>
      <Button secondary onPress={() => go("Settings")}>
        Settings & data
      </Button>
    </>
  );
}
