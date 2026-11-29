module.exports = ({ config }) => {
  const local = process.env.EXPO_PUBLIC_ALLOW_LOCAL_API === "true";
  const iosId = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID;
  return {
    ...config,
    version: "2.1.0",
    scheme: "poultrix",
    icon: "./assets/icon.png",
    android: { ...config.android, versionCode: 3, adaptiveIcon: { foregroundImage: "./assets/adaptive-icon.png", backgroundColor: "#0079AE" } },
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
