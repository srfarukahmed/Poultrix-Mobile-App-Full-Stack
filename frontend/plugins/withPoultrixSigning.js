const { withAppBuildGradle, withProjectBuildGradle } = require("expo/config-plugins");
module.exports = config => {
 config=withProjectBuildGradle(config,result=>{
 const marker="// Poultrix Windows native object paths";
 if(!result.modResults.contents.includes(marker))result.modResults.contents += `
${marker}
subprojects { p ->
    if (p.name == "react-native-nitro-google-signin") {
        p.plugins.withId("com.android.library") {
            p.android.defaultConfig.externalNativeBuild.cmake.arguments "-DCMAKE_OBJECT_PATH_MAX=240"
        }
    }
}
`;
 return result;
 });
 return withAppBuildGradle(config, result => {

  const marker = "// Poultrix private release signing";
  let source = result.modResults.contents;
  if (!source.includes("CMAKE_OBJECT_PATH_MAX")) source=source.replace("    defaultConfig {",`    defaultConfig {
        externalNativeBuild { cmake { arguments "-DCMAKE_OBJECT_PATH_MAX=240" } }`);
  if (process.env.EAS_BUILD !== "true" && !source.includes(marker)) {
    const block = `
    ${marker}
    signingConfigs {
        poultrixRelease {
            def storePath = System.getenv("POULTRIX_SIGNING_STORE_FILE")
            if (storePath) {
                storeFile file(storePath)
                storePassword System.getenv("POULTRIX_SIGNING_STORE_PASSWORD")
                keyAlias System.getenv("POULTRIX_SIGNING_KEY_ALIAS")
                keyPassword System.getenv("POULTRIX_SIGNING_KEY_PASSWORD")
            }
        }
    }
    `;
    const offset = source.indexOf("    buildTypes {");
    if (offset < 0) throw Error("Android signing template changed; review release signing before building.");
    source = source.slice(0,offset) + block + source.slice(offset);
    source = source.replace(/(release\s*\{[\s\S]*?)signingConfig signingConfigs\.debug/, "$1signingConfig signingConfigs.poultrixRelease");
  }
  result.modResults.contents = source;
  return result;
});
};
