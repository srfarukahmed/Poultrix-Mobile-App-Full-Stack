import { useEffect, useRef, useState } from "react";
import { Image as NativeImage, type ImageProps, type ImageURISource } from "react-native";
import { request } from "../../services/api";
import { config } from "../../services/config";
export function AppImage(props:ImageProps){
  const original=props.source && !Array.isArray(props.source) && typeof props.source==="object" ? (props.source as ImageURISource).uri : undefined;
  const [replacement,setReplacement]=useState<string>();
  const attempted=useRef(false),generation=useRef(0);
  useEffect(()=>{generation.current++;attempted.current=false;setReplacement(undefined);},[original]);
  const refresh=async()=>{
    if(attempted.current || !original || config.mode!=="api")return;
    let id:string|undefined;
    try{const url=new URL(original);if(url.origin!==new URL(config.apiUrl).origin)return;id=url.pathname.match(/^\/api\/v1\/media\/([a-f0-9-]{36})$/)?.[1];}catch{return;}
    if(!id)return;attempted.current=true;const current=generation.current;
    try{const value=await request<{url:string}>(`/media/${id}/url`);if(current===generation.current && /^https?:\/\//.test(value.url))setReplacement(value.url);}catch{/* Keep the caller's image error handling; retry only on a new source. */}
  };
  useEffect(()=>{
    if(!original)return;
    try{const expires=Number(new URL(original).searchParams.get("expires"));if(expires && expires*1000<Date.now()+30000)void refresh();}catch{/* Non-server image. */}
  },[original]);
  useEffect(()=>()=>{generation.current++;},[]);
  return <NativeImage {...props} source={replacement?{...(typeof props.source==="object"?props.source:{}),uri:replacement}:props.source} onError={event=>{void refresh();props.onError?.(event);}}/>;
}
