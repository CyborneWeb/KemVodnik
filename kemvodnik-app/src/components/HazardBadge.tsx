import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { AlertTriangle, Droplets, Flame, Skull } from "lucide-react-native";
import { useAppPreferences } from "../preferences/AppPreferencesContext";
import { useTheme } from "../theme/ThemeContext";
import type { ContentLanguage } from "../types/models";

export type HazardBadgeVariant = "water" | "polymerization" | "tih";

interface HazardBadgeProps {
  variant: HazardBadgeVariant;
  compact?: boolean;
  labelOverride?: string;
  subtitleOverride?: string;
}

const DEFAULT_LABELS: Record<
  ContentLanguage,
  Record<HazardBadgeVariant, { full: string; compact: string; subtitle?: string }>
> = {
  sl: {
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
      compact: "STRUP. VDIH (TIH)",
      subtitle:
        "TIH (angl. Toxic Inhalation Hazard) = nevarnost zastrupitve pri vdihavanju. Veljajo strožje razdalje iz Zelene tabele.",
    },
  },
  en: {
    water: {
      full: "DANGEROUS REACTION WITH WATER!",
      compact: "X WATER",
    },
    polymerization: {
      full: "POLYMERIZATION HAZARD (P)",
      compact: "P POLYM.",
    },
    tih: {
      full: "TOXIC INHALATION HAZARD (TIH) – Check Distances!",
      compact: "TIH GAS",
      subtitle:
        "Toxic Inhalation Hazard: strictly follow the Green Table isolation and downwind protective distances.",
    },
  },
};

export function HazardBadge({
  variant,
  compact = false,
  labelOverride,
  subtitleOverride,
}: HazardBadgeProps) {
  const { palette } = useTheme();
  const { language } = useAppPreferences();
  const labels = DEFAULT_LABELS[language][variant];

  const colors =
    variant === "water"
      ? { bg: palette.dangerBg, border: palette.dangerBorder, text: palette.dangerText }
      : variant === "polymerization"
        ? { bg: palette.warningBg, border: palette.warningBorder, text: palette.warningText }
        : { bg: palette.tihGreenBg, border: palette.tihGreenBorder, text: palette.tihGreenText };

  const iconSize = compact ? 13 : 18;
  const IconComponent =
    variant === "water" ? Droplets : variant === "polymerization" ? Flame : Skull;

  const text = labelOverride ?? (compact ? labels.compact : labels.full);
  const subtitle = subtitleOverride ?? labels.subtitle;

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
      <View style={styles.bannerTextWrap}>
        <Text style={[styles.bannerText, { color: colors.text }]}>{text}</Text>
        {subtitle && (
          <Text style={[styles.bannerSubtitle, { color: palette.textSecondary }]}>
            {subtitle}
          </Text>
        )}
      </View>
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
    alignItems: "flex-start",
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 10,
    borderWidth: 2,
  },
  bannerIcon: {
    flexShrink: 0,
    marginTop: 1,
  },
  bannerTextWrap: {
    flex: 1,
    gap: 3,
  },
  bannerText: {
    fontSize: 14,
    fontWeight: "800",
    letterSpacing: 0.3,
    lineHeight: 19,
  },
  bannerSubtitle: {
    fontSize: 12,
    fontWeight: "600",
    lineHeight: 17,
  },
});
