import { View } from "react-native";
import { Text } from "../../../app/providers/LocaleProvider";
import { useTheme } from "../../../app/providers/ThemeProvider";
import { Button } from "../../../shared/ui";
import { AuthLayout, AuthMessage } from "../components/AuthLayout";
export function DemoAccessScreen({
  onBack,
  onSelect,
  error,
  busy,
}: {
  onBack: () => void;
  onSelect: (role: string) => void;
  error: string;
  busy: boolean;
}) {
  const { C } = useTheme();
  return (
    <AuthLayout title="Try demo" onBack={onBack}>
      <Text
        style={{
          fontSize: 13,
          lineHeight: 21,
          color: C.muted,
          marginBottom: 24,
        }}
      >
        Explore a sample workspace.
      </Text>
      <View style={{ gap: 12 }}>
        {["Farmer", "Seller", "Buyer", "Admin"].map((role) => (
          <Button
            key={role}
            disabled={busy}
            secondary
            onPress={() => onSelect(role.toLowerCase())}
          >
            {role}
          </Button>
        ))}
      </View>
      <View style={{ marginTop: 18 }}>
        <AuthMessage message={error} />
      </View>
    </AuthLayout>
  );
}
