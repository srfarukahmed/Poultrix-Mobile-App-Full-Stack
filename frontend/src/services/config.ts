// Browser contract tests inject an adapter only in development; production ignores this value.
const injected =
  typeof __DEV__ !== "undefined" && __DEV__
    ? (
        globalThis as typeof globalThis & {
          __POULTRIX_TEST_CONFIG__?: { mode: "api" | "demo"; apiUrl: string };
        }
      ).__POULTRIX_TEST_CONFIG__
    : undefined;
export const config = {
  mode:
    (injected?.mode || process.env.EXPO_PUBLIC_DATA_MODE) === "api"
      ? ("api" as const)
      : ("demo" as const),
  apiUrl: (
    injected?.apiUrl ||
    process.env.EXPO_PUBLIC_API_BASE_URL ||
    ""
  ).replace(/\/$/, ""),
  weatherUrl:
    process.env.EXPO_PUBLIC_WEATHER_URL ||
    "https://api.open-meteo.com/v1/forecast",
};
