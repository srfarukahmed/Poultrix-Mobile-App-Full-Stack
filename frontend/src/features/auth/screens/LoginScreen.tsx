import { useState } from "react";
import { Pressable, View } from "react-native";
import { Text, useLocale } from "../../../app/providers/LocaleProvider";
import { useTheme } from "../../../app/providers/ThemeProvider";
import { Button, Field } from "../../../shared/ui";
import { AuthLayout, AuthLink, AuthMessage } from "../components/AuthLayout";
import type { AuthFormProps } from "../types";
import { GoogleButton, type GoogleProof } from "../components/GoogleButton";
export function LoginScreen({
  form,
  update,
  error,
  busy,
  onSubmit,
  onBack,
  onRegister,
  onRecovery,
  onGoogle,
  onGoogleError,
}: AuthFormProps & {
  onRegister: () => void;
  onRecovery: () => void;
  onGoogle: (proof: GoogleProof) => Promise<void>;
  onGoogleError: (message: string) => void;
}) {
  const [visible, setVisible] = useState(false),
    { C } = useTheme(),
    { t } = useLocale();
  return (
    <AuthLayout title="Log in" onBack={onBack}>
      <Field
        label="Email address"
        value={form.email}
        placeholder="you@example.com"
        onChange={(v: string) => update("email", v)}
      />
      <Field
        label="Password"
        value={form.password}
        secure={!visible}
        onChange={(v: string) => update("password", v)}
      />
      <View
        style={{
          flexDirection: "row",
          justifyContent: "space-between",
          alignItems: "center",
          marginTop: -5,
          marginBottom: 17,
        }}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t(visible ? "Hide password" : "Show password")}
          onPress={() => setVisible(!visible)}
          style={{ paddingVertical: 10 }}
        >
          <Text style={{ fontSize: 12, color: C.muted }}>
            {visible ? "Hide password" : "Show password"}
          </Text>
        </Pressable>
        <AuthLink onPress={onRecovery}>Forgot password?</AuthLink>
      </View>
      <AuthMessage message={error} />
      <Button disabled={busy} onPress={onSubmit}>
        {busy ? "Signing in…" : "Sign in"}
      </Button>
      <View style={{ alignItems: "center", marginTop: 22 }}>
        <GoogleButton
          disabled={busy}
          onProof={onGoogle}
          onError={onGoogleError}
        />
        <Text style={{ fontSize: 12, color: C.muted }}>New to Poultrix?</Text>
        <AuthLink onPress={onRegister}>Create account</AuthLink>
      </View>
    </AuthLayout>
  );
}
