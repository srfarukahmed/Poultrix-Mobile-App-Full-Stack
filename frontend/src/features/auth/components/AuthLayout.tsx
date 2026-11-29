import React from "react";
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  View,
  useWindowDimensions,
} from "react-native";
import {
  SafeAreaView,
  useSafeAreaInsets,
} from "react-native-safe-area-context";
import { Text, useLocale } from "../../../app/providers/LocaleProvider";
import { useTheme } from "../../../app/providers/ThemeProvider";
import ChickenLogo from "../../../shared/branding/ChickenLogo";
import { Icon, ThemeToggle } from "../../../shared/ui";

export function AuthHeader({ onBack }: { onBack?: () => void }) {
  const { C } = useTheme(),
    { language, setLanguage, t } = useLocale();
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        gap: 8,
        minHeight: 42,
      }}
    >
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
        {onBack && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t("Back")}
            onPress={onBack}
            style={{
              width: 30,
              height: 38,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Icon name="arrow-back" size={21} />
          </Pressable>
        )}
        <View
          style={{
            width: 34,
            height: 34,
            borderRadius: 11,
            backgroundColor: C.hero,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <ChickenLogo size={30} />
        </View>
        <Text
          style={{
            fontSize: 23,
            fontWeight: "800",
            color: C.ink,
            letterSpacing: -0.8,
          }}
        >
          Poultrix.
        </Text>
      </View>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 7 }}>
        <ThemeToggle />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t("Change navigation language")}
          onPress={() => setLanguage(language === "en" ? "bn" : "en")}
          style={{
            height: 36,
            minWidth: 30,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Text style={{ fontSize: 12, fontWeight: "700", color: C.green }}>
            {language === "en" ? "EN" : "বাংলা"}
          </Text>
        </Pressable>
      </View>
    </View>
  );
}
export function AuthLayout({
  title,
  children,
  onBack,
}: {
  title: string;
  children: React.ReactNode;
  onBack: () => void;
}) {
  const { C } = useTheme();
  return (
    <SafeAreaView
      testID="poultrix-workspace"
      style={{ flex: 1, backgroundColor: C.cream }}
      edges={["top", "bottom", "left", "right"]}
    >
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <View
          style={{
            width: "100%",
            maxWidth: 480,
            alignSelf: "center",
            paddingHorizontal: 20,
            paddingTop: 12,
          }}
        >
          <AuthHeader onBack={onBack} />
        </View>
        <ScrollView
          keyboardShouldPersistTaps="handled"
          automaticallyAdjustKeyboardInsets
          contentContainerStyle={{
            flexGrow: 1,
            justifyContent: "center",
            paddingHorizontal: 24,
            paddingVertical: 28,
          }}
        >
          <View style={{ width: "100%", maxWidth: 400, alignSelf: "center" }}>
            <Text
              accessibilityRole="header"
              style={{
                fontSize: 29,
                fontWeight: "700",
                color: C.ink,
                marginBottom: 28,
              }}
            >
              {title}
            </Text>
            {children}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
export function AuthMessage({
  message,
  success = false,
}: {
  message: string;
  success?: boolean;
}) {
  const { C } = useTheme();
  return message ? (
    <View
      style={{
        padding: 12,
        borderRadius: 10,
        backgroundColor: success ? C.mint : C.dangerBg,
        marginBottom: 16,
      }}
    >
      <Text
        accessibilityRole="alert"
        style={{
          fontSize: 12,
          lineHeight: 19,
          color: success ? C.green : C.red,
        }}
      >
        {message}
      </Text>
    </View>
  ) : null;
}
export function AuthLink({
  children,
  onPress,
}: {
  children: string;
  onPress: () => void;
}) {
  const { C } = useTheme(),
    { t } = useLocale();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t(children)}
      onPress={onPress}
      style={{ paddingVertical: 10 }}
    >
      <Text style={{ fontSize: 13, fontWeight: "600", color: C.green }}>
        {children}
      </Text>
    </Pressable>
  );
}
export function useAuthViewport() {
  const { height } = useWindowDimensions(),
    insets = useSafeAreaInsets();
  return { compact: height - insets.top - insets.bottom < 700 };
}
