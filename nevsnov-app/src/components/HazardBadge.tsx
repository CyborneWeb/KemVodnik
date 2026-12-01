import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { AlertTriangle, Droplets, Flame, Skull } from "lucide-react-native";
import { useTheme } from "../theme/ThemeContext";

export type HazardBadgeVariant = "water" | "polymerization" | "tih";

interface HazardBadgeProps {
  variant: HazardBadgeVariant;
  compact?: boolean;
  labelOverride?: string;
}

const DEFAULT_LABELS: Record<HazardBadgeVariant, { full: string; compact: string }> = {
  water: {
    full: "NEVARNA REAKCIJA Z VODO!",
    compact: "X VODA",
  },
  polymerization: {
    full: "NEVARNOST POLIMERIZACIJE (P)",
    compact: "P POLIM.",
  },
  tih: {
    full: "STRUPENO PRI VDIHAVANJU (TIH) – Poglej razdalje!",
    compact: "TIH",
  },
};

export function HazardBadge({
  variant,
  compact = false,
  labelOverride,
}: HazardBadgeProps) {
  const { palette } = useTheme();

  const colors =
    variant === "water"
      ? { bg: palette.dangerBg, border: palette.dangerBorder, text: palette.dangerText }
      : variant === "polymerization"
        ? { bg: palette.warningBg, border: palette.warningBorder, text: palette.warningText }
        : { bg: palette.tihGreenBg, border: palette.tihGreenBorder, text: palette.tihGreenText };

  const iconSize = compact ? 13 : 18;
  const IconComponent =
    variant === "water" ? Droplets : variant === "polymerization" ? Flame : Skull;

  const text = labelOverride ?? (compact ? DEFAULT_LABELS[variant].compact : DEFAULT_LABELS[variant].full);

  if (compact) {
    return (
      <View
        style={[
          styles.compactBadge,
          { backgroundColor: colors.bg, borderColor: colors.border },
        ]}
      >
        <IconComponent size={iconSize} color={colors.text} strokeWidth={2.5} />
        <Text style={[styles.compactText, { color: colors.text }]} numberOfLines={1}>
          {text}
        </Text>
      </View>
    );
  }

  return (
    <View
      style={[
        styles.banner,
        { backgroundColor: colors.bg, borderColor: colors.border },
      ]}
      accessibilityRole="alert"
    >
      <View style={styles.bannerIcon}>
        {variant === "water" ? (
          <AlertTriangle size={20} color={colors.text} strokeWidth={2.5} />
        ) : (
          <IconComponent size={20} color={colors.text} strokeWidth={2.5} />
        )}
      </View>
      <Text style={[styles.bannerText, { color: colors.text }]}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  compactBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    borderWidth: 1.5,
  },
  compactText: {
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 0.4,
  },
  banner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 10,
    borderWidth: 2,
  },
  bannerIcon: {
    flexShrink: 0,
  },
  bannerText: {
    flex: 1,
    fontSize: 14,
    fontWeight: "800",
    letterSpacing: 0.3,
    lineHeight: 19,
  },
});
