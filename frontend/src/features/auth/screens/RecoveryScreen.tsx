import { View } from "react-native";
import { Text } from "../../../app/providers/LocaleProvider";
import { useTheme } from "../../../app/providers/ThemeProvider";
import { Button, Field } from "../../../shared/ui";
import { AuthLayout, AuthLink, AuthMessage } from "../components/AuthLayout";
import type { AuthFormProps } from "../types";
export function RecoveryScreen({
  form,
  update,
  error,
  busy,
  onSubmit,
  onBack,
}: AuthFormProps) {
  const { C } = useTheme();
  return (
    <AuthLayout title="Reset password" onBack={onBack}>
      <Text
        style={{
          fontSize: 13,
          lineHeight: 21,
          color: C.muted,
          marginBottom: 23,
        }}
      >
        Enter your account email.
      </Text>
      <Field
        label="Email address"
        value={form.email}
        onChange={(v: string) => update("email", v)}
      />
      <AuthMessage
        message={error}
        success={
          error === "If the account exists, recovery instructions will be sent."
        }
      />
      <Button disabled={busy} onPress={onSubmit}>
        Send recovery request
      </Button>
      <View style={{ alignItems: "center", marginTop: 18 }}>
        <AuthLink onPress={onBack}>Back to login</AuthLink>
      </View>
    </AuthLayout>
  );
}
