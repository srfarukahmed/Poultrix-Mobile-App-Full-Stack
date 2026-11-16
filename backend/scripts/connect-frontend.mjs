import fs from "node:fs";
import { fileURLToPath } from "node:url";
const target = fileURLToPath(new URL("../../frontend/.env", import.meta.url));
if (fs.existsSync(target)) {
  console.log(
    "Frontend .env exists; it was not overwritten. Set EXPO_PUBLIC_DATA_MODE=api and the API URL there.",
  );
  process.exit(0);
}
const url = process.env.FRONTEND_API_URL || "http://localhost:5000/api/v1";
if (!/^https?:\/\//.test(url) || /[\r\n]/.test(url))
  throw new Error("Set a valid FRONTEND_API_URL");
fs.writeFileSync(
  target,
  `EXPO_PUBLIC_DATA_MODE=api\nEXPO_PUBLIC_API_BASE_URL=${url}\nEXPO_PUBLIC_WEATHER_URL=https://api.open-meteo.com/v1/forecast\n`,
  { flag: "wx" },
);
console.log(
  "Frontend API configuration created. Restart Expo with --clear. Use a LAN API URL for Expo Go.",
);
