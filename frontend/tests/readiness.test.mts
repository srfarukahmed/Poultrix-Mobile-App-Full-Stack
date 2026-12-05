import test from "node:test";
import assert from "node:assert/strict";
import {createApiReadiness} from "../src/services/apiReadiness.ts";
const base="https://actual-api.onrender.com/api/v1";
test("cold start probes share a read-only single flight",async()=>{
 let calls=0,release!:()=>void;const gate=new Promise<void>(resolve=>release=resolve);
 const ready=createApiReadiness((async(url,options)=>{calls++;assert.equal(String(url),"https://actual-api.onrender.com/health");assert.equal(options?.body,undefined);assert.equal(options?.method,undefined);assert.equal((options?.headers as Record<string,string>).Authorization,undefined);await gate;return new Response(JSON.stringify({status:"ok",service:"poultrix-api"}));}) as typeof fetch);
 const first=ready.ensure(base),second=ready.ensure(base);assert.equal(first,second);release();await Promise.all([first,second]);await ready.ensure(base);assert.equal(calls,1);
});
test("cold start retries temporary 503 without replaying a mutation",async()=>{
 let calls=0;const ready=createApiReadiness((async()=>{calls++;return calls===1?new Response("Sleeping",{status:503}):new Response(JSON.stringify({status:"ok",service:"poultrix-api"}));}) as typeof fetch,{retryDelayMs:1,timeoutMs:1000});await ready.ensure(base);assert.equal(calls,2);
});
test("readiness has a deadline and recovers on a later attempt",async()=>{
 let success=false;const ready=createApiReadiness((async()=>new Response(JSON.stringify(success?{status:"ok",service:"poultrix-api"}:{status:"unavailable"}),{status:success?200:503})) as typeof fetch,{timeoutMs:20,retryDelayMs:1});await assert.rejects(ready.ensure(base),/not ready/);success=true;await ready.ensure(base);
});
