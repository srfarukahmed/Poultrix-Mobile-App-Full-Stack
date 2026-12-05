import fs from "node:fs";
import {randomBytes} from "node:crypto";
import {createRequire} from "node:module";
import {fileURLToPath} from "node:url";
import {productionEnvironments,envText} from "./deployment-env.mjs";
const root=fileURLToPath(new URL("../",import.meta.url));
const args=process.argv.slice(2),option=name=>{const i=args.indexOf(name);return i<0?undefined:args[i+1];};
if(!option("--api")||!option("--web")){console.error("Usage: node scripts/configure-live.mjs --api https://ACTUAL-API.onrender.com --web https://ACTUAL-WEB.vercel.app");process.exit(1);}
try{
 const require=createRequire(new URL("../backend/package.json",import.meta.url)),{parse}=require("dotenv");
 const read=p=>fs.existsSync(root+p)?parse(fs.readFileSync(root+p)):{};
 const values=productionEnvironments({api:option("--api"),web:option("--web"),source:read("backend/.env"),previous:read("backend/.env.production"),secret:()=>randomBytes(48).toString("hex")});
 fs.writeFileSync(root+"backend/.env.production",envText(values.backend),{mode:0o600});
 fs.writeFileSync(root+"frontend/.env.production",envText(values.frontend),{mode:0o600});
 console.log("Private production environment files created. No credentials were printed. Local Wi-Fi .env files remain unchanged.");
 console.log("Copy backend production settings privately to Render and frontend public settings to Vercel/EAS. Never commit private env files.");
}catch{console.error("Live configuration failed. Check confirmed HTTPS URLs, backend npm ci, private Atlas URI and production secrets. No credentials were printed.");process.exit(1);}
