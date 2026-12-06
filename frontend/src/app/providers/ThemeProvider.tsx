import AsyncStorage from "@react-native-async-storage/async-storage";
import React, { createContext, useContext, useEffect, useState } from "react";
import { ActivityIndicator, StatusBar, View } from "react-native";

export const palettes = {
  light: {
    ink: "#14383E",
    green: "#087F80",
    mint: "#D0EEEA",
    cream: "#E8F3F4",
    line: "#D2E4E5",
    muted: "#4C6B70",
    white: "#F6FBFA",
    orange: "#9A600F",
    pale: "#FFF0D5",
    red: "#AF3D4C",
    dangerBg: "#FCE7EC",
    hero: "#123F49",
    heroText: "#F0FAFF",
    heroMuted: "#C1E6E2",
    heroAccent: "#8DE3D8",
    art: "#D9EFEB",
    artCircle: "#ADE1D8",
    onPrimary: "#F4FBFF",
    placeholder: "#547477",
  },
  dark: {
    ink: "#E3F3F0",
    green: "#70D2C5",
    mint: "#204A4D",
    cream: "#0C2027",
    line: "#2C4D53",
    muted: "#ACC9C8",
    white: "#14323B",
    orange: "#F2C579",
    pale: "#3D311F",
    red: "#FFABBA",
    dangerBg: "#492B3A",
    hero: "#18464E",
    heroText: "#EBF8FF",
    heroMuted: "#B7D9EB",
    heroAccent: "#96E3D7",
    art: "#1A3E45",
    artCircle: "#2A5960",
    onPrimary: "#092E34",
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
