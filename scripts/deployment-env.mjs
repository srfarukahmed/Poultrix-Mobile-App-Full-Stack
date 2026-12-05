import {isIP} from "node:net";
export function publicOrigin(value,allowApiPath=false){
 let u;try{u=new URL(value);}catch{throw Error("A public HTTPS URL is required.");}
 const h=u.hostname.toLowerCase();
 if(u.protocol!=="https:"||u.username||u.password||u.search||u.hash||isIP(h)||h.startsWith("[")||!h.includes(".")||h==="localhost"||/\.(local|internal|test|example)$/.test(h)||h==="example.com"||h.startsWith("your-")||!["/",...(allowApiPath?["/api/v1","/api/v1/"]:[])].includes(u.pathname))throw Error("Use a confirmed public HTTPS origin without credentials, placeholders or extra paths.");
 return u.origin;
}
export function productionEnvironments({api,web,source={},previous={},secret}){
 const apiOrigin=publicOrigin(api,true),webOrigin=publicOrigin(web),mongo=previous.MONGODB_URI||source.MONGODB_URI;
 if(!mongo||!/^mongodb(\+srv)?:\/\//.test(mongo))throw Error("A private Atlas MONGODB_URI is required.");
 const access=previous.ACCESS_TOKEN_SECRET||secret(),media=previous.MEDIA_SIGNING_SECRET||secret();
 if(access.length<48||media.length<48||access===media||/replace-with|changeme|example/i.test(access+media))throw Error("Distinct random production secrets are required.");
 const backend={NODE_ENV:"production",PORT:"10000",TRUST_PROXY_HOPS:"1",MONGODB_URI:mongo,ACCESS_TOKEN_SECRET:access,MEDIA_SIGNING_SECRET:media,PUBLIC_BASE_URL:apiOrigin,CORS_ORIGINS:webOrigin,MEDIA_STORAGE:"mongo",ACCESS_TOKEN_MINUTES:"15",REFRESH_TOKEN_DAYS:"30",GOOGLE_CLIENT_IDS:previous.GOOGLE_CLIENT_IDS||source.GOOGLE_CLIENT_IDS||"",ALLOW_DEMO_SEED:"false",SMTP_HOST:"",SMTP_PORT:"587",SMTP_SECURE:"false",SMTP_USER:"",SMTP_PASSWORD:"",MAIL_FROM:"Poultrix <no-reply@poultrix.local>"};
 // Only retain explicit production SMTP, never copy local Mailpit into production.
 for(const key of ["SMTP_HOST","SMTP_PORT","SMTP_SECURE","SMTP_USER","SMTP_PASSWORD","MAIL_FROM"])if(previous[key])backend[key]=previous[key];
 return {backend,frontend:{EXPO_PUBLIC_DATA_MODE:"api",EXPO_PUBLIC_API_BASE_URL:apiOrigin+"/api/v1",EXPO_PUBLIC_ALLOW_LOCAL_API:"false",EXPO_PUBLIC_COLD_START_WAIT:"true",EXPO_PUBLIC_WEATHER_URL:"https://api.open-meteo.com/v1/forecast"}};
}
export function envText(values){return Object.entries(values).map(([key,value])=>key+"="+JSON.stringify(value)).join("\n")+"\n";}
