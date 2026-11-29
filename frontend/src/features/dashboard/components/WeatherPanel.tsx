import { Ionicons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Location from "expo-location";
import React, { useEffect, useRef, useState } from "react";
import { ActivityIndicator, AppState, Pressable, View } from "react-native";
import { Text, useLocale } from "../../../app/providers/LocaleProvider";
import { useTheme } from "../../../app/providers/ThemeProvider";
import type { CurrentWeather, GeoPlace } from "../../../domain/types";
import { fetchWeather, places, weatherLabel } from "../../../services/weather";
import { formatClock } from "../../../shared/utils/dateTime";

export default function WeatherPanel({
  onTimezoneChange,
}: {
  onTimezoneChange?: (zone: string) => void;
}) {
  const { C } = useTheme(),
    { language, t } = useLocale();
  const [place, setPlace] = useState<GeoPlace>(places[0]),
    [weather, setWeather] = useState<CurrentWeather | null>(null),
    [clock, setClock] = useState(Date.now()),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [choose, setChoose] = useState(false),
    [ready, setReady] = useState(false);
  const request = useRef<AbortController | null>(null),
    generation = useRef(0);
  useEffect(() => {
    AsyncStorage.getItem("poultrix.place.v1")
      .then((raw) => {
        if (raw) {
          const p = JSON.parse(raw);
          if (
            Number.isFinite(p.latitude) &&
            Number.isFinite(p.longitude) &&
            p.timezone
          )
            setPlace(p);
        }
      })
      .catch(() => {})
      .finally(() => setReady(true));
    const timer = setInterval(() => setClock(Date.now()), 1000);
    return () => {
      clearInterval(timer);
      request.current?.abort();
      generation.current++;
    };
  }, []);
  async function refresh() {
    const g = ++generation.current;
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    const timeout = setTimeout(() => controller.abort(), 12000);
    setBusy(true);
    setError("");
    try {
      const value = await fetchWeather(place, controller.signal);
      if (g === generation.current) {
        setWeather(value);
        await AsyncStorage.setItem(
          "poultrix.weather." + place.latitude + "," + place.longitude,
          JSON.stringify(value),
        );
      }
    } catch {
      if (g === generation.current)
        setError("Weather is unavailable. Try again later.");
    } finally {
      clearTimeout(timeout);
      if (g === generation.current) setBusy(false);
    }
  }
  useEffect(() => {
    if (!ready) return;
    setWeather(null);
    AsyncStorage.setItem("poultrix.place.v1", JSON.stringify(place)).catch(
      () => {},
    );
    let mounted = true;
    AsyncStorage.getItem(
      "poultrix.weather." + place.latitude + "," + place.longitude,
    )
      .then((raw) => {
        if (raw && mounted) {
          const cached = JSON.parse(raw);
          if (Number.isFinite(cached.temperature))
            setWeather((old) => old || cached);
        }
      })
      .catch(() => {});
    void refresh();
    const timer = setInterval(() => void refresh(), 600000),
      subscription = AppState.addEventListener("change", (state) => {
        if (state === "active") {
          setClock(Date.now());
          void refresh();
        }
      });
    return () => {
      mounted = false;
      clearInterval(timer);
      subscription.remove();
      request.current?.abort();
      generation.current++;
    };
  }, [place, ready]);
  async function locate() {
    setBusy(true);
    try {
      const permission = await Location.requestForegroundPermissionsAsync();
      if (permission.status !== "granted")
        throw new Error(
          "Location access was denied. Choose a location manually.",
        );
      const loc = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      setPlace({
        name: "Current location",
        latitude: loc.coords.latitude,
        longitude: loc.coords.longitude,
        timezone:
          Intl.DateTimeFormat().resolvedOptions().timeZone || "Asia/Dhaka",
        source: "device",
      });
      setChoose(false);
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : "Location access was denied. Choose a location manually.",
      );
    } finally {
      setBusy(false);
    }
  }
  const zone = weather?.timezone || place.timezone;
  useEffect(() => {
    onTimezoneChange?.(zone);
  }, [zone, onTimezoneChange]);
  let date = "",
    time = "";
  try {
    date = new Intl.DateTimeFormat(language === "bn" ? "bn-BD" : "en-GB", {
      timeZone: zone,
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric",
    }).format(clock);
    time = formatClock(clock, zone, language);
  } catch {
    date = new Date(clock).toLocaleDateString();
    time = formatClock(clock, zone, language);
  }
  const action = (
    label: string,
    icon: React.ComponentProps<typeof Ionicons>["name"],
    fn: () => void,
  ) => (
    <Pressable
      key={label}
      accessibilityRole="button"
      accessibilityLabel={t(label)}
      onPress={fn}
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
        padding: 9,
        borderRadius: 10,
        backgroundColor: C.mint,
      }}
    >
      <Ionicons name={icon} size={16} color={C.green} />
      <Text style={{ fontSize: 11, fontWeight: "600", color: C.green }}>
        {label}
      </Text>
    </Pressable>
  );
  return (
    <View
      testID="weather-panel"
      style={{
        backgroundColor: C.white,
        borderWidth: 1,
        borderColor: C.line,
        borderRadius: 18,
        padding: 16,
        marginBottom: 20,
        gap: 10,
      }}
    >
      <View
        style={{
          flexDirection: "row",
          flexWrap: "wrap",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 12,
        }}
      >
        <View style={{ flex: 1, minWidth: 140 }}>
          <Text style={{ fontSize: 11, color: C.muted, marginBottom: 5 }}>
            {place.source === "device"
              ? "Current location"
              : "Selected location"}{" "}
            · {place.name}
          </Text>
          <Text
            testID="live-clock"
            raw
            style={{ fontSize: 25, fontWeight: "700", color: C.ink }}
          >
            {time}
          </Text>
          <Text
            testID="local-date"
            style={{ fontSize: 12, color: C.muted, marginTop: 5 }}
          >
            {date}
          </Text>
        </View>
        <View style={{ gap: 4 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
            <Ionicons
              name={
                weather && weather.code >= 50
                  ? "rainy-outline"
                  : "partly-sunny-outline"
              }
              size={29}
              color={C.green}
            />
            <Text
              testID="temperature"
              style={{ fontSize: 25, fontWeight: "700", color: C.ink }}
            >
              {weather ? weather.temperature.toFixed(1) : "—"}
              {language === "bn" ? "°" : "°C"}
            </Text>
            {busy && <ActivityIndicator size="small" color={C.green} />}
          </View>
          <Text style={{ fontSize: 11, color: C.muted }}>
            {weather
              ? weatherLabel(weather.code)
              : busy
                ? "Loading weather"
                : "No weather data"}
          </Text>
        </View>
      </View>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {action("Change location", "location-outline", () =>
          setChoose(!choose),
        )}
        {action("Refresh weather", "refresh-outline", () => void refresh())}
      </View>
      {choose && (
        <View style={{ gap: 10 }}>
          <Text style={{ fontSize: 12, color: C.muted }}>
            Use a city below or share your device location.
          </Text>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
            {places.map((p) => (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t(p.name)}
                key={p.name}
                onPress={() => {
                  setPlace(p);
                  setChoose(false);
                }}
                style={{
                  padding: 9,
                  borderRadius: 9,
                  backgroundColor: place.name === p.name ? C.green : C.mint,
                }}
              >
                <Text
                  style={{
                    fontSize: 11,
                    color: place.name === p.name ? C.onPrimary : C.green,
                  }}
                >
                  {p.name}
                </Text>
              </Pressable>
            ))}
          </View>
          {action(
            "Use device location",
            "navigate-outline",
            () => void locate(),
          )}
        </View>
      )}
      {!!error && (
        <Text
          accessibilityRole="alert"
          style={{ fontSize: 11, color: C.orange }}
        >
          {error}
        </Text>
      )}
      {weather && (
        <Text style={{ fontSize: 10, color: C.muted }}>
          {error || Date.now() - weather.fetchedAt > 1200000
            ? "Cached weather"
            : "Weather observation"}{" "}
          · {weather.observedAt.replace("T", " ")} · {t("Humidity")}{" "}
          {weather.humidity}%
        </Text>
      )}
    </View>
  );
}
