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
  coldStartWait: process.env.EXPO_PUBLIC_COLD_START_WAIT === "true",
  allowLocalApi: process.env.EXPO_PUBLIC_ALLOW_LOCAL_API === "true",
  googleWebClientId: process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID || "",
  googleIosClientId: process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID || "",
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
