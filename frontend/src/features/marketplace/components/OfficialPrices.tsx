import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Linking, View } from "react-native";
import { Text, useLocale } from "../../../app/providers/LocaleProvider";
import type { WorkspaceController } from "../../../app/WorkspaceController";
import { Button, Card, Choices, Field } from "../../../shared/ui";
import { config } from "../../../services/config";
import { request, ApiError } from "../../../services/api";

interface Report {
  sourceId?: "dam" | "tcb";
  source?: string;
  availability?: "fresh" | "not_published" | "source_unavailable";
  date: string;
  basis: "retail" | "wholesale";
  market: { id: string; name: string; nameBn: string };
  sourceUrl: string;
  fetchedAt: string;
  stale: boolean;
  status: "published" | "no_data";
  prices: {
    commodity: string;
    commodityBn?: string;
    group: string;
    unit: string;
    unitBn?: string;
    minimum: number;
    maximum: number;
  }[];
}
const markets = [
  { value: "263", label: "Karwan Bazar" },
  { value: "262", label: "Mirpur 1 Number Bazar" },
  { value: "615", label: "New Market" },
  { value: "255", label: "Dhaka Sadar" },
];
function bangladeshDate() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Dhaka",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}
export function OfficialPrices({
  C,
  styles,
  notify,
}: Pick<WorkspaceController, "C" | "styles" | "notify">) {
  const { language, t } = useLocale();
  const [market, setMarket] = useState("263"),
    [source] = useState("dam"),
    [basis, setBasis] = useState("retail"),
    [date, setDate] = useState(bangladeshDate);
  const [report, setReport] = useState<Report | null>(null),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const generation = useRef(0),
    current = useRef("");
  const key = `${source}/${market}/${basis}/${date}`;
  current.current = key;
  const load = async () => {
    const id = ++generation.current,
      requested = key;
    if (
      !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
      date > bangladeshDate() ||
      !Number.isFinite(Date.parse(date)) ||
      new Date(date).toISOString().slice(0, 10) !== date
    ) {
      setReport(null);
      setError("Choose a valid date up to today in Bangladesh.");
      return;
    }
    setBusy(true);
    setError("");
    setReport(null);
    try {
      const value = await request<Report>(
        `/market-prices?source=${source}&market=${source === "tcb" ? "dhaka-city" : encodeURIComponent(market)}&basis=${source === "tcb" ? "retail" : basis}&date=${date}`,
      );
      if (id === generation.current && current.current === requested)
        setReport(value);
    } catch (e) {
      if (id === generation.current && current.current === requested)
        setError(
          e instanceof ApiError && e.code === "VALIDATION"
            ? "Choose a valid date up to today in Bangladesh."
            : "Official prices are unavailable. Try again later or open the source website.",
        );
    } finally {
      if (id === generation.current) setBusy(false);
    }
  };
  useEffect(() => {
    if (config.mode === "api") void load();
    return () => {
      generation.current++;
    };
  }, []);
  // A result always belongs to the visible query; edits never keep a previous market's prices on screen.
  const change = (setter: (v: string) => void) => (value: string) => {
    generation.current++;
    setBusy(false);
    setReport(null);
    setError("");
    setter(value);
  };
  const number = (v: number) =>
    v.toLocaleString(language === "bn" ? "bn-BD" : "en-BD");
  return (
    <Card>
      <Text style={styles.h3}>Official market prices</Text>
      <Text style={[styles.small, { marginVertical: 8 }]}>
        {source === "tcb"
          ? "Dhaka · Trading Corporation of Bangladesh"
          : "Dhaka · Department of Agricultural Marketing"}
      </Text>
      {config.mode === "api" ? (
        <>
          {source === "dam" && (
            <Choices
              options={markets}
              value={market}
              onChange={change(setMarket)}
            />
          )}
          {source === "dam" ? (
            <Choices
              options={[
                { value: "retail", label: "Retail" },
                { value: "wholesale", label: "Wholesale" },
              ]}
              value={basis}
              onChange={change(setBasis)}
            />
          ) : (
            <Text style={[styles.small, { marginBottom: 12 }]}>
              Dhaka city markets · Retail
            </Text>
          )}
          <Field
            label="Report date (YYYY-MM-DD)"
            value={date}
            onChange={change(setDate)}
          />
          <Button
            secondary
            onPress={() => {
              if (!busy) void load();
            }}
          >
            {busy ? "Loading official prices…" : "Load official prices"}
          </Button>
          {busy && (
            <ActivityIndicator color={C.green} style={{ marginTop: 15 }} />
          )}
          {!!error && (
            <Text
              accessibilityRole="alert"
              style={[styles.body, { color: C.orange, marginTop: 12 }]}
            >
              {error}
            </Text>
          )}
          {report && (
            <View style={{ marginTop: 16, gap: 12 }}>
              <Text raw style={styles.h3}>
                {language === "bn" ? report.market.nameBn : report.market.name}
              </Text>
              <Text style={styles.small}>
                {report.date} ·{" "}
                {report.basis === "retail" ? "Retail" : "Wholesale"}
              </Text>
              {report.stale && report.availability !== "not_published" && (
                <Text style={{ color: C.orange }}>
                  Saved report · source currently unavailable
                </Text>
              )}
              {report.availability === "not_published" && (
                <Text style={{ color: C.orange }}>
                  Latest available report · selected date not published
                </Text>
              )}
              {report.date < bangladeshDate() && (
                <Text style={styles.small}>
                  Historical report · not today’s price
                </Text>
              )}
              <Text
                style={styles.small}
              >{`${t("Retrieved")}: ${new Date(report.fetchedAt).toLocaleString(language === "bn" ? "bn-BD" : "en-BD", { timeZone: "Asia/Dhaka", hour12: true }).replace(/পূর্বাহ্ণ|অপরাহ্ণ/g, (match) => (match === "পূর্বাহ্ণ" ? "AM" : "PM"))}`}</Text>
              {!report.prices.length && (
                <Text style={styles.body}>
                  No prices published for this market, date and price type. Try
                  another date or market.
                </Text>
              )}
              {report.prices.map((row, index) => (
                <View
                  key={`${row.commodity}/${index}`}
                  style={{
                    paddingVertical: 12,
                    borderTopWidth: 1,
                    borderColor: C.line,
                  }}
                >
                  <Text raw style={styles.h3}>
                    {language === "bn"
                      ? row.commodityBn || t(row.commodity)
                      : row.commodity}
                  </Text>
                  <Text
                    raw
                    style={{
                      color: C.green,
                      fontSize: 20,
                      fontWeight: "700",
                      marginVertical: 4,
                    }}
                  >
                    ৳{number(row.minimum)} – ৳{number(row.maximum)}
                  </Text>
                  <Text raw style={styles.small}>
                    {language === "bn" ? row.unitBn || t(row.unit) : row.unit}
                  </Text>
                </View>
              ))}
            </View>
          )}
        </>
      ) : (
        <Text style={styles.body}>
          Connect the backend to load official prices. Demo prices are sample
          reference records.
        </Text>
      )}
      <Text style={[styles.small, { marginTop: 14 }]}>
        Published market observations; actual shop prices may differ.
      </Text>
      <Button
        secondary
        small
        onPress={() =>
          Linking.openURL(
            source === "tcb"
              ? "https://tcb.gov.bd/pages/daily-rmps"
              : report?.sourceUrl ||
                  "https://moa-services.com/market-directory/market-daily-price-report",
          ).catch(() => notify("Unable to open website"))
        }
      >
        Open official source ↗
      </Button>
    </Card>
  );
}
