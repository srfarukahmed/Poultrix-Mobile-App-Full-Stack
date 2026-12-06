module.exports = ({ config }) => {
  const local = process.env.EXPO_PUBLIC_ALLOW_LOCAL_API === "true";
  if(process.env.POULTRIX_REQUIRE_HTTPS === "true" || ["live","production"].includes(process.env.EAS_BUILD_PROFILE)){
    let api;try{api=new URL(process.env.EXPO_PUBLIC_API_BASE_URL || "");}catch{throw Error("Set a public HTTPS EXPO_PUBLIC_API_BASE_URL before a live build.");}
    const host=api.hostname.toLowerCase();
    if(api.protocol!=="https:" || api.username || api.password || api.search || api.hash || require("node:net").isIP(host) || host.startsWith("[") || host==="localhost" || /\.(local|internal|test|example)$/.test(host) || /example|^your-/.test(host) || !["/api/v1","/api/v1/"].includes(api.pathname) || local || process.env.EXPO_PUBLIC_DATA_MODE!=="api")throw Error("Live builds require an API-mode public HTTPS endpoint and local HTTP disabled.");
  }
  const iosId = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID;
  return {
    ...config,
    version: require("./package.json").version,
    scheme: "poultrix",
    icon: "./assets/icon.png",
    android: { ...config.android, versionCode: 9, adaptiveIcon: { foregroundImage: "./assets/adaptive-icon.png", backgroundColor: "#123F49" } },
    ios: { ...config.ios, bundleIdentifier: "com.poultrix.mobile" },
    plugins: [
      ...(config.plugins || []),
      ["expo-build-properties", { android: { usesCleartextTraffic: local } }],
      "./plugins/withPoultrixSigning",
      // Android uses autolinking and explicit webClientId; no Firebase file is required.
      ...(iosId ? [["react-native-nitro-google-signin", { iosUrlScheme: "com.googleusercontent.apps." + iosId.replace(/\.apps\.googleusercontent\.com$/, "") }]] : []),
    ],
  };
};
