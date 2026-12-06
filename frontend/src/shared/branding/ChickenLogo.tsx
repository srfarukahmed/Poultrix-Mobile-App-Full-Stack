import { Image, View } from "react-native";
import { useLocale } from "../../app/providers/LocaleProvider";
import { useTheme } from "../../app/providers/ThemeProvider";
export default function ChickenLogo({
  size = 36,
  decorative = false,
  variant = "light",
}: {
  size?: number;
  decorative?: boolean;
  variant?: "light" | "dark";
}) {
  const { t } = useLocale();
  const { isDark } = useTheme();
  const dark = variant === "dark" && !isDark;
  return (
    <View
      accessible={!decorative}
      accessibilityLabel={decorative ? undefined : t("Poultrix chicken logo")}
      accessibilityRole={decorative ? undefined : "image"}
      style={{ width: size, height: size }}
    >
      <Image
        accessible={false}
        alt=""
        source={
          dark
            ? require("../../../assets/rooster-dark.png")
            : require("../../../assets/rooster-light.png")
        }
        resizeMode="contain"
        style={{ width: size, height: size }}
      />
    </View>
  );
}
