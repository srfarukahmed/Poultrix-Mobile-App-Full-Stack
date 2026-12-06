import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import {publicOrigin,productionEnvironments,envText} from "../deployment-env.mjs";
test("live origins reject LAN, credentials and placeholders",()=>{
 assert.equal(publicOrigin("https://actual-api.onrender.com/api/v1",true),"https://actual-api.onrender.com");
 for(const url of ["http://example.com","https://localhost","https://192.168.0.244","https://127.0.0.1","https://[::1]","https://foo.local","https://your-api.onrender.com","https://user:pass@real.onrender.com","https://real.onrender.com?token=x","https://real.onrender.com/extra"])assert.throws(()=>publicOrigin(url,true),url);
});
test("production env keeps secrets out of public frontend configuration",()=>{
 let calls=0;const result=productionEnvironments({api:"https://actual-api.onrender.com",web:"https://actual-web.vercel.app",source:{MONGODB_URI:"mongodb://localhost/poultrix",GOOGLE_CLIENT_IDS:"public-client",SMTP_HOST:"localhost",SMTP_PASSWORD:"local-only"},secret:()=>String(++calls).repeat(96)});
 assert.equal(calls,2);assert.equal(result.backend.MEDIA_STORAGE,"mongo");assert.equal(result.backend.TRUST_PROXY_HOPS,"1");assert.equal(result.backend.CORS_ORIGINS,"https://actual-web.vercel.app");assert.equal(result.frontend.EXPO_PUBLIC_ALLOW_LOCAL_API,"false");assert.equal(result.frontend.EXPO_PUBLIC_COLD_START_WAIT,"true");assert.equal(result.backend.SMTP_HOST,"");assert.doesNotMatch(JSON.stringify(result.frontend),/MONGODB|TOKEN_SECRET|SIGNING_SECRET|SMTP_PASSWORD/);
});
test("existing production secrets survive reruns; unsafe secrets fail",()=>{
 const params={api:"https://actual-api.onrender.com",web:"https://actual-web.vercel.app",previous:{MONGODB_URI:"mongodb://localhost/poultrix",ACCESS_TOKEN_SECRET:"a".repeat(96),MEDIA_SIGNING_SECRET:"b".repeat(96)},secret:()=>{throw Error("Must not rotate existing keys");}};
 assert.equal(productionEnvironments(params).backend.ACCESS_TOKEN_SECRET,"a".repeat(96));assert.throws(()=>productionEnvironments({...params,previous:{...params.previous,MEDIA_SIGNING_SECRET:"a".repeat(96)}}));assert.match(envText({TEST:"value with spaces"}),/^TEST="value with spaces"/);
});
test("hosting configs preserve authenticated API mode and durable Mongo media",()=>{
 const root=new URL("../../",import.meta.url),v=JSON.parse(fs.readFileSync(new URL("frontend/vercel.json",root))),r=fs.readFileSync(new URL("render.yaml",root),"utf8"),e=JSON.parse(fs.readFileSync(new URL("frontend/eas.json",root)));
 assert.equal(v.buildCommand,"npm run build:web:production");assert.equal(v.outputDirectory,"dist");assert.match(r,/rootDir: backend/);assert.match(r,/healthCheckPath: \/ready/);assert.match(r,/plan: free/);assert.match(r,/value: mongo/);assert.doesNotMatch(r,/mongodb\+srv:\/\//);assert.equal(e.build.live.env.EXPO_PUBLIC_ALLOW_LOCAL_API,"false");assert.equal(e.build.live.android.buildType,"apk");
});
import {createRequire} from "node:module";
test("live app configuration rejects Wi-Fi builds and accepts a public API",()=>{
 const require=createRequire(import.meta.url),build=require("../../frontend/app.config.js");
 const keys=["POULTRIX_REQUIRE_HTTPS","EXPO_PUBLIC_DATA_MODE","EXPO_PUBLIC_ALLOW_LOCAL_API","EXPO_PUBLIC_API_BASE_URL"];
 const old=Object.fromEntries(keys.map(k=>[k,process.env[k]]));
 try{
  process.env.POULTRIX_REQUIRE_HTTPS="true";process.env.EXPO_PUBLIC_DATA_MODE="api";process.env.EXPO_PUBLIC_ALLOW_LOCAL_API="false";
  for(const url of ["http://192.168.0.244:5000/api/v1","https://172.16.0.1/api/v1","https://localhost/api/v1","https://actual-api.onrender.com/extra"]){process.env.EXPO_PUBLIC_API_BASE_URL=url;assert.throws(()=>build({config:{}}));}
  process.env.EXPO_PUBLIC_API_BASE_URL="https://actual-api.onrender.com/api/v1";
  const config=build({config:{}});assert.equal(config.version,"2.2.2");assert.equal(config.android.versionCode,6);
 }finally{for(const k of keys){if(old[k]===undefined)delete process.env[k];else process.env[k]=old[k];}}
});
