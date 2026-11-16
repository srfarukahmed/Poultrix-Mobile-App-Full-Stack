import { Linking, Pressable, View } from "react-native";
import { Text } from "../../../app/providers/LocaleProvider";
import type { WorkspaceController } from "../../../app/WorkspaceController";
import { money, today } from "../../../domain";
import {
  Button,
  Card,
  Empty,
  Field,
  Icon,
  MiniBars,
  Pill,
} from "../../../shared/ui";
export function MarketPricesScreen({
  C,
  db,
  newForm,
  notify,
  pageTitle,
  search,
  setSearch,
  styles,
  user,
}: Pick<
  WorkspaceController,
  | "C"
  | "db"
  | "newForm"
  | "notify"
  | "pageTitle"
  | "search"
  | "setSearch"
  | "styles"
  | "user"
>) {
  const rows = db.prices
    .filter((x: any) => user.role === "Admin" || x.status === "Published")
    .filter((x: any) =>
      (x.name + " " + x.location + " " + x.date)
        .toLowerCase()
        .includes(search.toLowerCase()),
    )
    .sort((a: any, b: any) => b.date.localeCompare(a.date));
  return (
    <>
      {pageTitle(
        "Market prices",
        "Reference prices by date, market, basis and unit.",
        user.role === "Admin" && (
          <Button icon="add" onPress={() => newForm("prices")}>
            Add price
          </Button>
        ),
      )}
      <View style={styles.notice}>
        <Icon name="information-circle-outline" color={C.orange} />
        <Text
          style={{ flex: 1, color: C.orange, fontSize: 12, lineHeight: 19 }}
        >
          No live price API is connected. Only admin-entered reference records
          appear here. Prices are not guaranteed transaction prices.
        </Text>
      </View>
      <Field
        label="Search product, market or date"
        value={search}
        placeholder="Broiler, Dhaka, YYYY-MM-DD"
        onChange={setSearch}
      />
      {rows.map((r: any) => {
        const comparable = db.prices
          .filter(
            (x: any) =>
              x.status === "Published" &&
              x.name === r.name &&
              x.location === r.location &&
              x.basis === r.basis &&
              x.unit === r.unit &&
              x.date < r.date,
          )
          .sort((a: any, b: any) => b.date.localeCompare(a.date));
        const last = comparable[0];
        const change = last
          ? ((r.minimum + r.maximum) / (last.minimum + last.maximum) - 1) * 100
          : null;
        return (
          <Card key={r.id}>
            <View style={[styles.row, { justifyContent: "space-between" }]}>
              <View>
                <Text style={styles.h3}>{r.name}</Text>
                <Text style={styles.small}>
                  {r.location} · {r.basis} · {r.unit}
                </Text>
              </View>
              <Pill>{r.status}</Pill>
            </View>
            <Text
              style={{
                fontSize: 25,
                color: C.green,
                fontWeight: "800",
                marginTop: 18,
              }}
            >
              {money(r.minimum)} – {money(r.maximum)}
            </Text>
            <Text style={[styles.muted, { marginTop: 8 }]}>
              Observed {r.date}
              {r.date < today() ? " · Latest available, not today’s quote" : ""}
            </Text>
            <Text style={[styles.small, { marginTop: 5 }]}>
              {change === null
                ? "No comparable previous observation"
                : `${change >= 0 ? "+" : ""}${change.toFixed(1)}% vs previous comparable observation (${last.date})`}
            </Text>
            <Text style={[styles.body, { marginTop: 10 }]}>
              Source: {r.source}
            </Text>
            <Pressable
              accessibilityRole="button"
              onPress={() =>
                /^https:\/\//.test(r.url)
                  ? Linking.openURL(r.url).catch(() =>
                      notify("Unable to open source"),
                    )
                  : notify(r.url)
              }
            >
              <Text raw style={styles.link}>
                {r.url}
              </Text>
            </Pressable>
            {comparable.length >= 2 && (
              <MiniBars
                values={[...comparable.slice(0, 6).reverse(), r].map(
                  (x) => (x.minimum + x.maximum) / 2,
                )}
                labels={[...comparable.slice(0, 6).reverse(), r].map((x) =>
                  x.date.slice(5),
                )}
              />
            )}
            {user.role === "Admin" && (
              <View style={{ marginTop: 15 }}>
                <Button secondary small onPress={() => newForm("prices", r)}>
                  Edit price
                </Button>
              </View>
            )}
          </Card>
        );
      })}
      {!rows.length && (
        <Empty
          title="No reference prices published"
          text="Prices will appear after an admin publishes source-attributed records. Feed and chick prices remain unavailable until a source is entered."
        />
      )}
      <Button
        secondary
        onPress={() =>
          Linking.openURL("https://market.dam.gov.bd/").catch(() =>
            notify("Unable to open website"),
          )
        }
      >
        Open DAM reference website ↗
      </Button>
    </>
  );
}
