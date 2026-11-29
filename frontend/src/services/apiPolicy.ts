export function allowedApiUrl(value:string,development:boolean,allowLocal:boolean){
  try{
    const url=new URL(value);
    if(url.username || url.password || url.hash || url.search)return false;
    if(url.protocol==="https:")return true;
    if(url.protocol!=="http:" || (!development && !allowLocal))return false;
    if(development && ["localhost","127.0.0.1","[::1]"].includes(url.hostname))return true;
    const parts=url.hostname.split(".").map(Number);
    if(parts.length!==4 || parts.some(n=>!Number.isInteger(n) || n<0 || n>255))return false;
    return parts[0]===10 || (parts[0]===192 && parts[1]===168) || (parts[0]===172 && parts[1]>=16 && parts[1]<=31);
  }catch{return false;}
}
