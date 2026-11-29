import { View } from "react-native";
import { useLocale } from "../../app/providers/LocaleProvider";

/** Dependency-free vector-style chicken mark; scales cleanly on native and web. */
export default function ChickenLogo({
  size = 36,
  decorative = false,
}: {
  size?: number;
  decorative?: boolean;
}) {
  const { t } = useLocale();
  const part = (
    left: number,
    top: number,
    width: number,
    height: number,
    color: string,
    radius = 0,
  ) => ({
    position: "absolute" as const,
    left: size * left,
    top: size * top,
    width: size * width,
    height: size * height,
    backgroundColor: color,
    borderRadius: size * radius,
  });
  return (
    <View
      accessible={!decorative}
      accessibilityLabel={decorative ? undefined : t("Poultrix chicken logo")}
      accessibilityRole={decorative ? undefined : "image"}
      style={{ width: size, height: size }}
    >
      <View style={part(0.25, 0.14, 0.18, 0.31, "#FA7D83", 0.12)} />
      <View style={part(0.4, 0.07, 0.18, 0.32, "#FA7D83", 0.12)} />
      <View style={part(0.54, 0.14, 0.17, 0.27, "#FA7D83", 0.12)} />
      <View style={part(0.19, 0.32, 0.59, 0.52, "#F1F9FF", 0.28)} />
      <View style={part(0.25, 0.61, 0.37, 0.28, "#F1F9FF", 0.12)} />
      <View style={part(0.62, 0.65, 0.15, 0.21, "#F16C79", 0.09)} />
      <View
        style={{
          position: "absolute",
          left: size * 0.73,
          top: size * 0.46,
          width: 0,
          height: 0,
          borderTopWidth: size * 0.1,
          borderBottomWidth: size * 0.1,
          borderLeftWidth: size * 0.2,
          borderTopColor: "transparent",
          borderBottomColor: "transparent",
          borderLeftColor: "#F6BF57",
        }}
      />
      <View style={part(0.56, 0.44, 0.075, 0.075, "#10324A", 0.06)} />
    </View>
  );
}
