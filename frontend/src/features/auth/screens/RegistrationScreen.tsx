import { View } from "react-native";
import { Text } from "../../../app/providers/LocaleProvider";
import { useTheme } from "../../../app/providers/ThemeProvider";
import { Button, Choices, Field } from "../../../shared/ui";
import { AuthLayout, AuthLink, AuthMessage } from "../components/AuthLayout";
import type { AuthDraft, AuthFormProps } from "../types";
import { GoogleButton, type GoogleProof } from "../components/GoogleButton";
export function RegistrationScreen({
  form,
  update,
  error,
  busy,
  onSubmit,
  onBack,
  onLogin,
  onGoogle,
  onGoogleError,
}: AuthFormProps & {
  onLogin: () => void;
  onGoogle: (proof: GoogleProof) => Promise<void>;
  onGoogleError: (message: string) => void;
}) {
  const { C } = useTheme();
  return (
    <AuthLayout title="Create account" onBack={onBack}>
      <View style={{ marginBottom: 24 }}>
        <GoogleButton
          disabled={busy}
          onProof={onGoogle}
          onError={onGoogleError}
        />
      </View>
      <Field
        label="Full name"
        value={form.name}
        onChange={(v: string) => update("name", v)}
      />
      <Field
        label="Email address"
        value={form.email}
        onChange={(v: string) => update("email", v)}
      />
      <View style={{ marginBottom: 20, gap: 9 }}>
        <Text style={{ fontSize: 12, fontWeight: "600", color: C.ink }}>
          Account type
        </Text>
        <Choices
          options={["Farmer", "Seller", "Buyer"]}
          value={form.role}
          onChange={(v: AuthDraft["role"]) => update("role", v)}
        />
      </View>
      <Field
        label="Password"
        secure
        value={form.password}
        onChange={(v: string) => update("password", v)}
      />
      <Field
        label="Confirm password"
        secure
        value={form.confirmPassword}
        onChange={(v: string) => update("confirmPassword", v)}
      />
      <AuthMessage message={error} />
      <Button disabled={busy} onPress={onSubmit}>
        {busy ? "Creating account…" : "Create account"}
      </Button>
      <View style={{ alignItems: "center", marginTop: 22 }}>
        <Text style={{ fontSize: 12, color: C.muted }}>
          Already have an account?
        </Text>
        <AuthLink onPress={onLogin}>Log in</AuthLink>
      </View>
    </AuthLayout>
  );
}
