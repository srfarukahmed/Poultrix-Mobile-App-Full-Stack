import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import React, { useMemo } from "react";
import { Pressable, TextInput, View } from "react-native";
import { Text, useLocale } from "../../app/providers/LocaleProvider";
import { useTheme, type Palette } from "../../app/providers/ThemeProvider";
import { asciiDigits, localizedDigits } from "../i18n/translation";
import { createStyles } from "./styles";
const styleCache = new Map<Palette, ReturnType<typeof createStyles>>();
export function useVisuals() {
  const theme = useTheme();
  const styles = useMemo(() => {
    let cached = styleCache.get(theme.C);
    if (!cached) {
      cached = createStyles(theme.C);
      styleCache.set(theme.C, cached);
    }
    return cached;
  }, [theme.C]);
  return { ...theme, styles };
}

export function Icon({ name, size = 21, color }: any) {
  const { C } = useVisuals();
  if (name === "sell-tag")
    return (
      <Ionicons name="pricetags-outline" size={size} color={color || C.green} />
    );
  if (name === "feed-sack")
    return (
      <View
        accessible={false}
        style={{
          width: size,
          height: size,
          alignItems: "center",
          justifyContent: "flex-end",
        }}
      >
        <View
          style={{
            width: size * 0.38,
            height: 3,
            backgroundColor: color || C.green,
            borderRadius: 2,
            marginBottom: 2,
          }}
        />
        <View
          style={{
            width: size * 0.8,
            height: size * 0.72,
            borderWidth: 2,
            borderColor: color || C.green,
            borderTopLeftRadius: size * 0.28,
            borderTopRightRadius: size * 0.28,
            borderBottomLeftRadius: 5,
            borderBottomRightRadius: 5,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <MaterialCommunityIcons
            name="barley"
            size={size * 0.42}
            color={color || C.green}
          />
        </View>
      </View>
    );
  if (name === "barn")
    return (
      <View
        accessible={false}
        style={{
          width: size,
          height: size,
          alignItems: "center",
          justifyContent: "flex-end",
        }}
      >
        <View
          style={{
            position: "absolute",
            top: 0,
            width: size * 0.67,
            height: size * 0.67,
            backgroundColor: color || C.green,
            transform: [{ rotate: "45deg" }],
            borderRadius: 2,
          }}
        />
        <View
          style={{
            width: size * 0.84,
            height: size * 0.66,
            backgroundColor: color || C.green,
            borderWidth: 2,
            borderColor: C.white,
            borderRadius: 2,
            alignItems: "center",
            justifyContent: "flex-end",
          }}
        >
          <View
            style={{
              width: size * 0.28,
              height: size * 0.4,
              backgroundColor: C.white,
              borderTopLeftRadius: 2,
              borderTopRightRadius: 2,
            }}
          />
        </View>
      </View>
    );
  return <Ionicons name={name} size={size} color={color || C.green} />;
}

export function Button({
  children,
  onPress,
  secondary = false,
  danger = false,
  small = false,
  disabled = false,
  icon,
}: any) {
  const { C, styles } = useVisuals();
  const { t } = useLocale();
  return (
    <Pressable
      accessibilityRole="button"

      accessibilityLabel={
        t(
          React.Children.toArray(children)
            .filter((x) => typeof x === "string" || typeof x === "number")
            .join(""),
        ) || undefined
      }
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        secondary && styles.secondary,
        danger && { backgroundColor: C.dangerBg },
        small && { paddingVertical: 9, paddingHorizontal: 13 },
        disabled && { opacity: 0.4 },
        pressed && { opacity: 0.75 },
      ]}
    >
      {icon && (
        <Icon name={icon} size={17} color={secondary ? C.green : C.onPrimary} />
      )}
      <Text
        style={[
          styles.buttonText,
          secondary && { color: C.green },
          danger && { color: C.red },
          small && { fontSize: 12 },
        ]}
      >
        {children}
      </Text>
    </Pressable>
  );
}

export function Pill({ children, tone = "green" }: any) {
  const { C, styles } = useVisuals();
  const warning = [
    "Pending",
    "Pending Review",
    "Scheduled",
    "Placed",
    "Unpaid",
    "Submitted",
    "Draft",
    "Under Review",
    "Waiting for Information",
  ].includes(String(children));
  const bad = [
    "Suspended",
    "Rejected",
    "Cancelled",
    "Expired",
    "Overdue",
  ].includes(String(children));
  return (
    <View
      style={[
        styles.pill,
        {
          backgroundColor: bad
            ? C.dangerBg
            : warning || tone === "amber"
              ? C.pale
              : C.mint,
        },
      ]}
    >
      <Text
        style={{
          fontSize: 10,
          fontWeight: "700",
          color: bad ? C.red : warning || tone === "amber" ? C.orange : C.green,
        }}
      >
        {children}
      </Text>
    </View>
  );
}

export function Card({ children, style, onPress, accessibilityLabel }: any) {
  const { C, styles } = useVisuals();
  const { t } = useLocale();
  if (onPress)
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={
          accessibilityLabel ? t(accessibilityLabel) : undefined
        }
        onPress={onPress}
        style={({ pressed }) => [
          styles.card,
          style,
          pressed && { opacity: 0.78 },
        ]}
      >
        {children}
      </Pressable>
    );
  return <View style={[styles.card, style]}>{children}</View>;
}

export function ThemeToggle() {
  const { C, styles, isDark, setMode } = useVisuals();
  const { t } = useLocale();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t(
        isDark ? "Switch to light mode" : "Switch to dark mode",
      )}
      onPress={() => setMode(isDark ? "light" : "dark")}
      style={[styles.headerIcon, { backgroundColor: C.mint, borderRadius: 12 }]}
    >
      <Icon
        name={isDark ? "sunny-outline" : "moon-outline"}
        color={C.green}
        size={20}
      />
    </Pressable>
  );
}

export function AppearancePanel() {
  const { styles, mode, setMode } = useVisuals();
  return (
    <Card>
      <View style={[styles.row, { marginBottom: 12 }]}>
        <Icon name="color-palette-outline" />
        <Text style={styles.h3}>Appearance</Text>
      </View>
      <Text style={[styles.muted, { marginBottom: 15 }]}>
        Light or dark. Saved on this device.
      </Text>
      <Choices
        options={[
          { value: "light", label: "Light" },
          { value: "dark", label: "Dark" },
        ]}
        value={mode}
        onChange={setMode}
      />
    </Card>
  );
}

export function Empty({
  title = "Nothing here yet",
  text = "Add your first record to get started.",
  action,
  onPress,
}: any) {
  const { C, styles } = useVisuals();
  return (
    <Card style={{ alignItems: "center", paddingVertical: 38, gap: 12 }}>
      <View style={styles.emptyIcon}>
        <Icon name="file-tray-outline" size={30} />
      </View>
      <Text style={styles.h3}>{title}</Text>
      <Text style={[styles.muted, { textAlign: "center", maxWidth: 320 }]}>
        {text}
      </Text>
      {action && <Button onPress={onPress}>{action}</Button>}
    </Card>
  );
}

export function Field({
  label,
  value,
  onChange,
  secure = false,
  numeric = false,
  multiline = false,
  placeholder,
  error,
}: any) {
  const { C, styles } = useVisuals();
  const { t, language, banglaFont } = useLocale();
  const [focused, setFocused] = React.useState(false);
  const numericValue = numeric || String(label).includes("YYYY-MM-DD");
  return (
    <View style={{ gap: 7, marginBottom: 15 }}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        accessibilityLabel={t(label)}
        value={
          numericValue
            ? localizedDigits(String(value ?? ""), language)
            : String(value ?? "")
        }
        onChangeText={(input) =>
          onChange(numericValue ? asciiDigits(input) : input)
        }
        secureTextEntry={secure}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        keyboardType={numeric ? "decimal-pad" : "default"}
        autoCapitalize="none"
        placeholder={placeholder ? t(placeholder) : undefined}
        placeholderTextColor={C.placeholder}
        multiline={multiline}
        style={[
          styles.input,
          focused && { borderColor: C.green },
          language === "bn" && {
            fontFamily: banglaFont,
            fontSize: 15,
            lineHeight: 24,
            letterSpacing: 0,
          },
          multiline && { minHeight: 85, textAlignVertical: "top" },
          error && { borderColor: C.red },
        ]}
      />
    </View>
  );
}

export function Choices({ options, value, onChange }: any) {
  const { C, styles } = useVisuals();
  return (
    <View style={styles.wrap}>
      {options.map((o: any) => (
        <Pressable
          accessibilityRole="button"
          key={o.value ?? o}

          accessibilityState={{ selected: value === (o.value ?? o) }}
          aria-pressed={value === (o.value ?? o)}
          onPress={() => onChange(o.value ?? o)}
          style={[styles.chip, value === (o.value ?? o) && styles.chipActive]}
        >
          <Text
            style={[
              styles.chipText,
              value === (o.value ?? o) && { color: C.onPrimary },
            ]}
          >
            {o.label ?? o}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}

export function MiniBars({ values, labels: ls }: any) {
  const { C, styles } = useVisuals();
  const max = Math.max(1, ...values);
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "flex-end",
        height: 130,
        gap: 12,
        marginTop: 18,
      }}
    >
      {values.map((v: number, i: number) => (
        <View
          key={i}
          style={{
            flex: 1,
            alignItems: "center",
            height: 130,
            justifyContent: "flex-end",
            gap: 6,
          }}
        >
          <Text style={{ fontSize: 10, color: C.muted }}>
            {Number(v).toLocaleString()}
          </Text>
          <View
            style={{
              height: Math.max(3, (v / max) * 85),
              width: "100%",
              maxWidth: 46,
              backgroundColor: i === values.length - 1 ? C.green : C.mint,
              borderRadius: 6,
            }}
          />
          <Text numberOfLines={1} style={{ fontSize: 9, color: C.muted }}>
            {ls[i]}
          </Text>
        </View>
      ))}
    </View>
  );
}
