import AsyncStorage from "@react-native-async-storage/async-storage";
import React, { createContext, useContext, useEffect, useState } from "react";
import { ActivityIndicator, StatusBar, View } from "react-native";

export const palettes = {
  light: {
    ink: "#0C2844",
    green: "#186895",
    mint: "#C8E2EB",
    cream: "#E5EEF1",
    line: "#C5D9E1",
    muted: "#49677B",
    white: "#F2F8FA",
    orange: "#9A600F",
    pale: "#FFF0D5",
    red: "#AF3D4C",
    dangerBg: "#FCE7EC",
    hero: "#0C2844",
    heroText: "#F0FAFF",
    heroMuted: "#C3DFEA",
    heroAccent: "#9CC7D6",
    art: "#D6E8EE",
    artCircle: "#9CC7D6",
    onPrimary: "#F4FBFF",
    placeholder: "#647F90",
  },
  dark: {
    ink: "#E3F2FC",
    green: "#87C9E0",
    mint: "#1C4054",
    cream: "#091C2D",
    line: "#2A485C",
    muted: "#A2BED0",
    white: "#112E43",
    orange: "#F2C579",
    pale: "#3D311F",
    red: "#FFABBA",
    dangerBg: "#492B3A",
    hero: "#153D58",
    heroText: "#EBF8FF",
    heroMuted: "#B7D9EB",
    heroAccent: "#96D9FA",
    art: "#173B51",
    artCircle: "#22516D",
    onPrimary: "#092638",
    placeholder: "#82A3B8",
  },
};
export type Palette = typeof palettes.light;
type Mode = "light" | "dark";
const ThemeContext = createContext({
  C: palettes.light,
  isDark: false,
  mode: "light" as Mode,
  setMode: (_mode: Mode) => {},
});
const THEME_KEY = "poultrix.appearance.v1";
export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [mode, setModeState] = useState<Mode>("light");
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    let active = true;
    AsyncStorage.getItem(THEME_KEY)
      .then((value) => {
        if (active && ["light", "dark"].includes(value || ""))
          setModeState(value as Mode);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoaded(true);
      });
    return () => {
      active = false;
    };
  }, []);
  const setMode = (next: Mode) => {
    setModeState(next);
    AsyncStorage.setItem(THEME_KEY, next).catch(() => {});
  };
  const isDark = mode === "dark";
  const C = isDark ? palettes.dark : palettes.light;
  // Keep preferences independent from account/demo resets. No credentials are stored here.
  return (
    <ThemeContext.Provider value={{ C, isDark, mode, setMode }}>
      <StatusBar barStyle={isDark ? "light-content" : "dark-content"} />
      {loaded ? (
        children
      ) : (
        <View
          style={{
            flex: 1,
            backgroundColor: C.cream,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <ActivityIndicator color={C.green} />
        </View>
      )}
    </ThemeContext.Provider>
  );
}
export const useTheme = () => useContext(ThemeContext);
