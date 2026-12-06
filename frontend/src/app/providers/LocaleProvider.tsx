import AsyncStorage from "@react-native-async-storage/async-storage";
import React, { createContext, useContext, useEffect, useState } from "react";
import { Text as NativeText, StyleSheet, type TextProps } from "react-native";
import { useFonts } from "expo-font";
import type { Language } from "../../domain/types";
import { translate } from "../../shared/i18n/translation";
export { translate } from "../../shared/i18n/translation";
const Locale = createContext({
  language: "en" as Language,
  setLanguage: (_v: Language) => {},
  t: (v: string) => v,
  banglaFont: undefined as string | undefined,
});
export function LocaleProvider({ children }: { children: React.ReactNode }) {
  const [language, set] = useState<Language>("en");
  const [fontsLoaded] = useFonts({
    PoultrixBangla: require("../../../assets/fonts/NotoSansBengali.ttf"),
  });
  useEffect(() => {
    AsyncStorage.getItem("poultrix.language.v2")
      .then((v) => {
        if (v === "en" || v === "bn") set(v);
      })
      .catch(() => {});
  }, []);
  const setLanguage = (value: Language) => {
    set(value);
    AsyncStorage.setItem("poultrix.language.v2", value).catch(() => {});
  };
  return (
    <Locale.Provider
      value={{
        language,
        setLanguage,
        t: (v) => translate(v, language),
        banglaFont: fontsLoaded ? "PoultrixBangla" : undefined,
      }}
    >
      {children}
    </Locale.Provider>
  );
}
export const useLocale = () => useContext(Locale);
export function Text({
  children,
  raw = false,
  ...props
}: TextProps & { raw?: boolean }) {
  const { t, language, banglaFont } = useLocale();
  const flat = StyleSheet.flatten(props.style),
    size = flat?.fontSize;
  const readableBangla =
    language === "bn"
      ? {
          fontFamily: banglaFont,
          letterSpacing: 0,
          ...(typeof size === "number"
            ? {
                fontSize: Math.max(size, 12),
                lineHeight: Math.max(
                  flat?.lineHeight || 0,
                  Math.ceil(Math.max(size, 12) * 1.55),
                ),
              }
            : {}),
        }
      : undefined;
  const output: React.ReactNode[] = [];
  let fragment = "";
  const flush = () => {
    if (fragment) {
      output.push(t(fragment));
      fragment = "";
    }
  };
  React.Children.forEach(children, (child) => {
    if (typeof child === "string" || typeof child === "number")
      fragment += String(child);
    else {
      flush();
      output.push(child);
    }
  });
  flush();
  return (
    <NativeText {...props} style={[props.style, readableBangla]}>
      {raw ? children : output}
    </NativeText>
  );
}
