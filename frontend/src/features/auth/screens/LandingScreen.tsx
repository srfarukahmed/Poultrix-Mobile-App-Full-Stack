import { Pressable, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Text, useLocale } from "../../../app/providers/LocaleProvider";
import { useTheme } from "../../../app/providers/ThemeProvider";
import ChickenLogo from "../../../shared/branding/ChickenLogo";
import { Button, Icon } from "../../../shared/ui";
import { AuthHeader, useAuthViewport } from "../components/AuthLayout";
import { AuthMessage } from "../components/AuthLayout";
import { GoogleButton, type GoogleProof } from "../components/GoogleButton";

export function LandingScreen({
  onLogin,
  onRegister,
  onDemo,
  demo,
  onGoogle,
  onGoogleError,
  busy,
  error,
}: {
  onLogin: () => void;
  onRegister: () => void;
  onDemo: () => void;
  demo: boolean;
  onGoogle: (proof: GoogleProof) => Promise<void>;
  onGoogleError: (message: string) => void;
  busy: boolean;
  error: string;
}) {
  const { C } = useTheme(),
    { t } = useLocale(),
    { compact } = useAuthViewport();
  return (
    <SafeAreaView
      testID="poultrix-workspace"
      style={{ flex: 1, backgroundColor: C.cream }}
      edges={["top", "bottom", "left", "right"]}
    >
      <View
        testID="landing-screen"
        style={{
          flex: 1,
          width: "100%",
          maxWidth: 440,
          maxHeight: 920,
          alignSelf: "center",
          paddingHorizontal: 24,
          paddingTop: compact ? 12 : 22,
          paddingBottom: compact ? 16 : 28,
        }}
      >
        <AuthHeader />
        <View
          style={{
            flex: 1,
            justifyContent: "center",
            alignItems: "center",
            gap: compact ? 10 : 20,
          }}
        >
          <View
            style={{
              width: compact ? 92 : 154,
              height: compact ? 92 : 154,
              borderRadius: compact ? 36 : 50,
              backgroundColor: C.mint,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <ChickenLogo size={compact ? 72 : 118} variant="dark" decorative />
          </View>
          <View style={{ alignItems: "center" }}>
            <Text
              accessibilityRole="header"
              style={{
                fontSize: compact ? 24 : 32,
                lineHeight: compact ? 34 : 41,
                fontWeight: "800",
                color: C.ink,
                textAlign: "center",
              }}
            >
              Manage your farm.
            </Text>
            <Text
              style={{
                fontSize: compact ? 24 : 32,
                lineHeight: compact ? 34 : 41,
                fontWeight: "800",
                color: C.green,
                textAlign: "center",
              }}
            >
              Grow your business.
            </Text>
            <Text
              style={{
                fontSize: compact ? 12 : 14,
                lineHeight: compact ? 19 : 23,
                color: C.muted,
                textAlign: "center",
                marginTop: compact ? 10 : 14,
                maxWidth: 330,
              }}
            >
              Farm records, sales and market insights in one app.
            </Text>
          </View>
          <View
            style={{
              flexDirection: "row",
              width: "100%",
              marginTop: compact ? 0 : 6,
            }}
          >
            {[
              ["Farm management", "leaf-outline"],
              ["Marketplace", "storefront-outline"],
              ["Reports", "bar-chart-outline"],
            ].map(([label, icon]) => (
              <View
                key={label}
                style={{
                  flex: 1,
                  alignItems: "center",
                  gap: 7,
                  paddingHorizontal: 2,
                }}
              >
                <Icon name={icon} size={compact ? 20 : 24} />
                <Text
                  style={{
                    fontSize: compact ? 10 : 11,
                    lineHeight: 16,
                    fontWeight: "600",
                    color: C.ink,
                    textAlign: "center",
                  }}
                >
                  {label}
                </Text>
              </View>
            ))}
          </View>
        </View>
        <View style={{ gap: 10, paddingTop: 12 }}>
          <AuthMessage message={error} />
          <View style={{ alignItems: "center" }}>
            <GoogleButton
              disabled={busy}
              onProof={onGoogle}
              onError={onGoogleError}
            />
          </View>
          <View style={{ flexDirection: "row", gap: 10 }}>
            <View style={{ flex: 1 }}>
              <Button secondary small onPress={onLogin}>
                Log in
              </Button>
            </View>
            <View style={{ flex: 1 }}>
              <Button secondary small onPress={onRegister}>
                Create account
              </Button>
            </View>
          </View>
          {demo && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t("Try demo")}
              onPress={onDemo}
              style={{
                paddingTop: compact ? 3 : 7,
                paddingBottom: 2,
                alignItems: "center",
              }}
            >
              <Text style={{ fontSize: 12, fontWeight: "600", color: C.muted }}>
                Try demo
              </Text>
            </Pressable>
          )}
        </View>
      </View>
    </SafeAreaView>
  );
}
