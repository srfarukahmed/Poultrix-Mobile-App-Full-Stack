import {spawnSync} from "node:child_process";
import {fileURLToPath} from "node:url";
const cli=fileURLToPath(new URL("../node_modules/expo/bin/cli",import.meta.url));
const result=spawnSync(process.execPath,[cli,"export","--platform","web","--max-workers","2"],{stdio:"inherit",env:{...process.env,NODE_ENV:"production",CI:"1",POULTRIX_REQUIRE_HTTPS:"true",EXPO_PUBLIC_DATA_MODE:"api",EXPO_PUBLIC_ALLOW_LOCAL_API:"false",EXPO_PUBLIC_COLD_START_WAIT:"true"}});
if(result.error){console.error("Unable to start the Expo production build.");process.exit(1);}
process.exit(result.status ?? 1);
