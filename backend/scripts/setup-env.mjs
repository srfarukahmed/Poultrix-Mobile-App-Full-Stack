import fs from "node:fs";
import crypto from "node:crypto";
if (fs.existsSync(".env")) {
  console.log(".env already exists; it was not overwritten.");
  process.exit(0);
}
const example = fs
  .readFileSync(".env.example", "utf8")
  .replace(
    "replace-with-at-least-48-random-characters-before-starting",
    crypto.randomBytes(48).toString("hex"),
  )
  .replace(
    "replace-with-a-different-random-secret-of-at-least-48-characters",
    crypto.randomBytes(48).toString("hex"),
  );
fs.writeFileSync(".env", example, { flag: "wx", mode: 0o600 });
console.log(
  "Created private .env with random secrets. Set MONGODB_URI and the reachable PUBLIC_BASE_URL before starting.",
);
