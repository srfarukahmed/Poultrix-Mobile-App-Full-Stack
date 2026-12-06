import fs from "node:fs";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
const root = new URL("../frontend/assets/", import.meta.url);
const require = createRequire(
  new URL("../backend/package.json", import.meta.url),
);
const sharp = require("sharp");
const svg = fs.readFileSync(new URL("rooster-mark.svg", root), "utf8");
const dark = svg
  .replaceAll("#E4F5F0", "#123F49")
  .replaceAll('#123F49"/>', '#E4F5F0"/>');
await sharp(Buffer.from(svg))
  .resize(512, 512)
  .png()
  .toFile(fileURLToPath(new URL("rooster-light.png", root)));
await sharp(Buffer.from(dark))
  .resize(512, 512)
  .png()
  .toFile(fileURLToPath(new URL("rooster-dark.png", root)));
const foreground = await sharp(Buffer.from(svg))
  .resize(700, 700)
  .png()
  .toBuffer();
await sharp({
  create: { width: 1024, height: 1024, channels: 4, background: "#123F49" },
})
  .composite([{ input: foreground, left: 162, top: 162 }])
  .png()
  .toFile(fileURLToPath(new URL("icon.png", root)));
await sharp({
  create: { width: 1024, height: 1024, channels: 4, background: "#00000000" },
})
  .composite([{ input: foreground, left: 162, top: 162 }])
  .png()
  .toFile(fileURLToPath(new URL("adaptive-icon.png", root)));
console.log("Original Poultrix rooster assets generated.");
