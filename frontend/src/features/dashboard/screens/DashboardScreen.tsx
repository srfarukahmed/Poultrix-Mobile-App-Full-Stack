import AsyncStorage from "@react-native-async-storage/async-storage";
import { useEffect, useState } from "react";
import { Pressable, View } from "react-native";
import { Text } from "../../../app/providers/LocaleProvider";
import type { WorkspaceController } from "../../../app/WorkspaceController";
import {
  activeBatchSummary,
  feedLowStock,
  isActiveBatch,
  money,
  roles,
  stock,
  today,
} from "../../../domain";
import { api } from "../../../services/api";
import { config } from "../../../services/config";
import { Button, Card, Empty, Icon, MiniBars, Pill } from "../../../shared/ui";
import { greetingForTime } from "../../../shared/utils/greeting";
import WeatherPanel from "../components/WeatherPanel";
export function DashboardScreen({
  C,
  batchCard,
  db,
  go,
  newForm,
  orderRows,
  own,
  pageTitle,
  pendingRequest,
  productCard,
  sectionHead,
  setApiError,
  setDbState,
  setPending,
  stat,
  stats,
  styles,
  t,
  user,
  wide,
}: Pick<
  WorkspaceController,
  | "C"
  | "batchCard"
  | "db"
  | "go"
  | "newForm"
  | "orderRows"
  | "own"
  | "pageTitle"
  | "pendingRequest"
  | "productCard"
  | "sectionHead"
  | "setApiError"
  | "setDbState"
  | "setPending"
  | "stat"
  | "stats"
  | "styles"
  | "t"
  | "user"
  | "wide"
>) {
  const [now, setNow] = useState(Date.now()),
    [zone, setZone] = useState("Asia/Dhaka");
  useEffect(() => {
    const tick = setInterval(() => setNow(Date.now()), 60000);
    return () => clearInterval(tick);
  }, []);
  useEffect(() => {
    AsyncStorage.getItem("poultrix.place.v1")
      .then((raw) => {
        if (raw) setZone(JSON.parse(raw).timezone || "Asia/Dhaka");
      })
      .catch(() => {});
  }, []);
  const activeStats = activeBatchSummary(db, user);
  const sellerOrders = db.orders.filter((x: any) => x.owner === user.id),
    buyerOrders = db.orders.filter((x: any) => x.buyer === user.id);
  return (
    <>
      {pageTitle(
        `${t(greetingForTime(now, zone))}, ${t(user.name)}`,
        "",
        config.mode === "api" ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t("Refresh workspace")}
            onPress={async () => {
              if (pendingRequest.current) return;
              pendingRequest.current = true;
              setPending(true);
              try {
                setDbState(await api.workspace());
                setApiError("");
              } catch (error) {
                setApiError(
                  error instanceof Error
                    ? error.message
                    : "Unable to reach the server. Check your connection and try again.",
                );
              } finally {
                pendingRequest.current = false;
                setPending(false);
              }
            }}
          >
            <View style={styles.row}>
              <Pill>Server workspace</Pill>
              <Icon name="refresh-outline" size={17} />
            </View>
          </Pressable>
        ) : (
          <Pill>Demo workspace</Pill>
        ),
      )}
      <WeatherPanel onTimezoneChange={setZone} />
      {user.role === "Farmer" ? (
        <>
          <View style={styles.stats}>
            {stat(
              "Live birds",
              activeStats.birds.toLocaleString(),
              "layers-outline",
              true,
            )}
            {stat("Active batches", activeStats.active, "albums-outline")}
            {stat(
              "Active batch costs",
              money(activeStats.costs),
              "wallet-outline",
            )}
            {stat(
              "Active batch revenue",
              money(activeStats.revenue),
              "trending-up-outline",
            )}
            {stat(
              "Active profit / loss",
              money(activeStats.profit),
              "analytics-outline",
            )}
            {stat(
              "Active batch mortality",
              activeStats.mortality,
              "pulse-outline",
            )}
          </View>
          <View style={wide ? styles.twoColumns : undefined}>
            <View style={{ flex: 1 }}>
              {sectionHead("Your active flocks", "View all", "batches")}
              {own("batches")
                .filter((b: any) => isActiveBatch(db, b))
                .slice(0, 3)
                .map(batchCard)}
              {!own("batches").some((b) => isActiveBatch(db, b)) && (
                <Empty
                  title="Start your first flock"
                  text="Create a farm, shed and batch to begin."
                  action="My farm"
                  onPress={() => go("My farm")}
                />
              )}
            </View>
            <View style={{ flex: 1 }}>
              {sectionHead("Today’s priorities", "View tasks", "tasks")}
              <Card>
                {own("tasks")
                  .filter(
                    (x: any) => x.status !== "Completed" && x.date <= today(),
                  )
                  .sort((a: any, b: any) => a.date.localeCompare(b.date))
                  .slice(0, 3)
                  .map((x: any) => (
                    <Pressable
                      accessibilityRole="button"
                      key={x.id}
                      onPress={() => go("tasks")}
                      style={styles.listRow}
                    >
                      <Icon name="ellipse-outline" size={16} />
                      <View style={{ flex: 1 }}>
                        <Text style={styles.body}>{x.name}</Text>
                        <Text style={styles.small}>Due {x.date}</Text>
                      </View>
                      <Icon name="chevron-forward" size={15} />
                    </Pressable>
                  ))}
                {own("feed").map((f: any) =>
                  !f.needsBagConversion &&
                  feedLowStock(stock(db, "feed", f.id)) ? (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={t("Open low feed stock")}
                      onPress={() => go("feed")}
                      key={f.id}
                      style={styles.notice}
                    >
                      <Text style={{ color: C.orange }}>
                        Low feed: {f.name} · {stock(db, "feed", f.id)} bags
                      </Text>
                    </Pressable>
                  ) : null,
                )}
                {own("batches").some(
                  (b: any) =>
                    isActiveBatch(db, b) &&
                    !db.logs.some(
                      (l: any) => l.batchId === b.id && l.date === today(),
                    ),
                ) && (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={t("Open missing daily records")}
                    onPress={() => go("logs")}
                    style={styles.notice}
                  >
                    <Text style={{ color: C.orange, fontSize: 12 }}>
                      Today’s daily records are incomplete.
                    </Text>
                  </Pressable>
                )}
              </Card>
              {sectionHead("Quick actions")}
              <View style={styles.actionGrid}>
                {[
                  ["Add expense", "finance", "wallet-outline"],
                  ["Feed inventory", "feed", "feed-sack"],
                  ["List a product", "products", "sell-tag"],
                  ["Market prices", "prices", "cash-outline"],
                ].map(([n, k, icon]) => (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={t(n)}
                    style={({ pressed }) => [
                      styles.actionTile,
                      pressed && { opacity: 0.7 },
                    ]}
                    key={k}
                    onPress={() =>
                      k === "finance" || k === "products" ? newForm(k) : go(k)
                    }
                  >
                    <Icon name={icon} size={20} />
                    <Text style={[styles.label, { flex: 1 }]}>{n}</Text>
                  </Pressable>
                ))}
              </View>
            </View>
          </View>
        </>
      ) : user.role === "Seller" ? (
        <>
          <View style={styles.stats}>
            {stat(
              "Active products",
              own("products").filter((p: any) => p.status === "Published")
                .length,
              "cube-outline",
            )}
            {stat(
              "Pending review",
              own("products").filter((p: any) => p.status === "Pending Review")
                .length,
              "time-outline",
            )}
            {stat(
              "New orders",
              sellerOrders.filter((x: any) => x.status === "Placed").length,
              "receipt-outline",
            )}
            {stat(
              "Delivered sales",
              money(stats.revenue),
              "trending-up-outline",
              true,
            )}
          </View>
          <View style={[styles.wrap, { marginBottom: 20 }]}>
            <Button icon="add" onPress={() => newForm("products")}>
              Add product
            </Button>
            <Button secondary onPress={() => go("Orders")}>
              View orders
            </Button>
          </View>
          {sectionHead("Your products", "View catalog", "products")}
          <View style={styles.productGrid}>
            {own("products").slice(0, 3).map(productCard)}
          </View>
          {sectionHead("Orders to fulfill", "View orders", "Orders")}
          {orderRows(sellerOrders.slice(0, 3))}
        </>
      ) : user.role === "Buyer" ? (
        <>
          <View style={[styles.wrap, { marginBottom: 20 }]}>
            <Button onPress={() => go("Marketplace")}>
              Explore marketplace →
            </Button>
            <Button secondary onPress={() => go("Orders")}>
              View orders
            </Button>
          </View>
          <View style={styles.stats}>
            {stat(
              "Active orders",
              buyerOrders.filter(
                (x: any) =>
                  !["Completed", "Cancelled", "Rejected"].includes(x.status),
              ).length,
              "receipt-outline",
            )}
            {stat(
              "Completed purchases",
              buyerOrders.filter((x: any) => x.status === "Completed").length,
              "checkmark-circle-outline",
            )}
            {stat(
              "Saved products",
              db.saved.filter((x: any) => x.owner === user.id).length,
              "heart-outline",
            )}
            {stat(
              "Total ordered",
              money(
                buyerOrders
                  .filter(
                    (x: any) => !["Cancelled", "Rejected"].includes(x.status),
                  )
                  .reduce((a: number, x: any) => a + x.total, 0),
              ),
              "wallet-outline",
              true,
            )}
          </View>
          {sectionHead("Explore the marketplace", "View all", "Marketplace")}
          <View style={styles.productGrid}>
            {db.products
              .filter((p: any) => p.status === "Published")
              .slice(0, 3)
              .map(productCard)}
          </View>
          <Button secondary onPress={() => go("prices")}>
            View reference market prices
          </Button>
          {sectionHead("Your recent orders", "View orders", "Orders")}
          {orderRows(buyerOrders.slice(0, 3))}
        </>
      ) : (
        <>
          <View style={styles.stats}>
            {stat("Platform users", db.users.length, "people-outline")}
            {stat(
              "Pending listings",
              db.products.filter((p: any) => p.status === "Pending Review")
                .length,
              "shield-checkmark-outline",
            )}
            {stat(
              "Open complaints",
              db.complaints.filter(
                (x: any) => !["Resolved", "Closed"].includes(x.status),
              ).length,
              "chatbox-outline",
            )}
            {stat("Total orders", db.orders.length, "receipt-outline", true)}
          </View>
          <View style={[styles.wrap, { marginBottom: 20 }]}>
            <Button onPress={() => go("Reviews")}>Open review queue</Button>
            <Button secondary onPress={() => go("Users")}>
              Users
            </Button>
          </View>
          <View style={styles.twoColumns}>
            <Card
              style={{ flex: 1 }}
              onPress={() => go("Users")}
              accessibilityLabel={t("Open users by role")}
            >
              <Text style={styles.h3}>Users by role</Text>
              <MiniBars
                values={roles.map(
                  (r) => db.users.filter((x: any) => x.role === r).length,
                )}
                labels={roles}
              />
            </Card>
            <Card
              style={{ flex: 1 }}
              onPress={() => go("Settings")}
              accessibilityLabel={t("Open administrative activity")}
            >
              <Text style={styles.h3}>Recent administrative activity</Text>
              {db.audit.slice(0, 5).map((x: any) => (
                <View key={x.id} style={styles.listRow}>
                  <Icon name="git-commit-outline" />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.body}>{x.name}</Text>
                    <Text style={styles.small}>{x.description}</Text>
                  </View>
                </View>
              ))}
              {!db.audit.length && (
                <Text style={[styles.muted, { marginTop: 20 }]}>
                  No actions recorded yet.
                </Text>
              )}
            </Card>
          </View>
        </>
      )}
    </>
  );
}
