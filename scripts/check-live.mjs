import {publicOrigin} from "./deployment-env.mjs";
try{
 const api=publicOrigin(process.argv[2],true),web=process.argv[3]?publicOrigin(process.argv[3]):undefined;
 async function get(path,origin){const r=await fetch(api+path,{headers:{...(origin?{Origin:origin}:{})},signal:AbortSignal.timeout(90000)});if(!r.ok)throw Error("Endpoint unavailable: "+path);const body=await r.json();if(origin&&r.headers.get("access-control-allow-origin")!==origin)throw Error("CORS does not allow the confirmed website.");return body;}
 const health=await get("/health");if(health.status!=="ok"||health.service!=="poultrix-api")throw Error("Unexpected health response.");
 if((await get("/ready")).status!=="ready")throw Error("Database not ready.");
 const providers=await get("/api/v1/auth/providers",web);
 if(web){const page=await fetch(web,{signal:AbortSignal.timeout(90000)});if(!page.ok||!(page.headers.get("content-type")||"").includes("text/html"))throw Error("Website not available.");}
 console.log(JSON.stringify({api,web,health:true,databaseReady:true,cors:!!web,googleConfigured:providers.google?.enabled===true}));
}catch(error){console.error(error instanceof Error?error.message:"Live check failed.");process.exit(1);}
