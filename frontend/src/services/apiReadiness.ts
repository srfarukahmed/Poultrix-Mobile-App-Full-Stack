export function createApiReadiness(fetcher: typeof fetch = fetch, options: { timeoutMs?:number; ttlMs?:number; retryDelayMs?:number } = {}) {
  const timeoutMs=options.timeoutMs ?? 75000, ttlMs=options.ttlMs ?? 120000, retryDelayMs=options.retryDelayMs ?? 1500;
  const readyUntil=new Map<string,number>(), pending=new Map<string,Promise<void>>();
  const key=(base:string)=>new URL("/health",base).href;
  function markReady(base:string){readyUntil.set(key(base),Date.now()+ttlMs);}
  function ensure(base:string):Promise<void>{
    const url=key(base);
    if((readyUntil.get(url)||0)>Date.now())return Promise.resolve();
    const existing=pending.get(url);if(existing)return existing;
    const operation=(async()=>{
      const controller=new AbortController(), timer=setTimeout(()=>controller.abort(),timeoutMs), deadline=Date.now()+timeoutMs;
      try{
        while(!controller.signal.aborted && Date.now()<deadline){
          try{
            const response=await fetcher(url,{signal:controller.signal,headers:{Accept:"application/json"},cache:"no-store"});
            const body=response.ok?await response.json():null;
            if(body?.status==="ok" && body?.service==="poultrix-api"){markReady(base);return;}
          }catch{/* A sleeping service can temporarily return HTML, 503 or a connection failure. */}
          const remaining=deadline-Date.now();if(remaining<=0 || controller.signal.aborted)break;
          await new Promise(resolve=>setTimeout(resolve,Math.min(retryDelayMs,remaining)));
        }
        throw new Error("The server is not ready. Please try again.");
      }finally{clearTimeout(timer);}
    })().finally(()=>{if(pending.get(url)===operation)pending.delete(url);});
    pending.set(url,operation);return operation;
  }
  return {ensure,markReady};
}
