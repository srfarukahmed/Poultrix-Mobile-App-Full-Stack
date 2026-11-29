import {useEffect,useState} from "react";
import {config} from "../../../services/config";
import {request} from "../../../services/api";
export function useGoogleProvider(){
  const [clientId,setClientId]=useState(config.googleWebClientId);
  useEffect(()=>{
    if(config.mode!=="api" || config.googleWebClientId)return;
    let active=true;
    const refresh=async()=>{
      try{
        const providers=await request<{google?:{enabled?:boolean;clientId?:string}}>("/auth/providers","GET",undefined,false);
        const value=providers.google?.clientId;
        if(active)setClientId(providers.google?.enabled && typeof value==="string" && /^[A-Za-z0-9-]+\.apps\.googleusercontent\.com$/.test(value)?value:"");
      }catch{/* Password sign-in remains available when provider discovery is offline. */}
    };
    void refresh();const timer=setInterval(()=>void refresh(),60000);
    return()=>{active=false;clearInterval(timer);};
  },[]);
  return clientId;
}
