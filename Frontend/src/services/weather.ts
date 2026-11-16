import type { CurrentWeather, GeoPlace } from "../domain/types";
import { config } from "./config";
export const places: GeoPlace[] = [
  ["Dhaka", 23.8103, 90.4125],
  ["Chattogram", 22.3569, 91.7832],
  ["Gazipur", 23.9999, 90.4203],
  ["Rajshahi", 24.3745, 88.6042],
  ["Khulna", 22.8456, 89.5403],
  ["Sylhet", 24.8949, 91.8687],
  ["Rangpur", 25.7439, 89.2752],
  ["Barishal", 22.701, 90.3535],
  ["Mymensingh", 24.7471, 90.4203],
].map(([name, latitude, longitude]) => ({
  name: String(name),
  latitude: Number(latitude),
  longitude: Number(longitude),
  timezone: "Asia/Dhaka",
  source: "manual",
}));
export async function fetchWeather(
  place: GeoPlace,
  signal?: AbortSignal,
): Promise<CurrentWeather> {
  const url = new URL(config.weatherUrl);
  url.searchParams.set("latitude", String(place.latitude));
  url.searchParams.set("longitude", String(place.longitude));
  url.searchParams.set(
    "current",
    "temperature_2m,relative_humidity_2m,weather_code",
  );
  url.searchParams.set("timezone", "auto");
  const response = await fetch(url.toString(), { signal });
  if (!response.ok) throw new Error("Weather is unavailable. Try again later.");
  const data = await response.json();
  const c = data.current;
  if (
    !c ||
    !Number.isFinite(c.temperature_2m) ||
    !Number.isFinite(c.weather_code) ||
    typeof data.timezone !== "string"
  )
    throw new Error("Weather is unavailable. Try again later.");
  return {
    temperature: c.temperature_2m,
    humidity: c.relative_humidity_2m,
    code: c.weather_code,
    observedAt: c.time,
    fetchedAt: Date.now(),
    timezone: data.timezone,
  };
}
export function weatherLabel(code: number) {
  return code === 0
    ? "Clear sky"
    : code <= 3
      ? "Partly cloudy"
      : code <= 48
        ? "Foggy"
        : code <= 67
          ? "Rain"
          : code <= 77
            ? "Snow"
            : code <= 82
              ? "Rain showers"
              : code <= 86
                ? "Snow showers"
                : "Thunderstorm";
}
