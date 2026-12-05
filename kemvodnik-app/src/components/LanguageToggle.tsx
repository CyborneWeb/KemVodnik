import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Languages } from "lucide-react-native";
import { useTheme } from "../theme/ThemeContext";
import type { ContentLanguage } from "../types/models";

interface LanguageToggleProps {
  language: ContentLanguage;
  onChange: (lang: ContentLanguage) => void;
  compact?: boolean;
}

/**
 * Glove-friendly SL / EN segmented toggle for switching between Slovenian translations
 * and the original English ERG 2024 / Kemler / TIH text stored locally in SQLite.
 */
export function LanguageToggle({
  language,
  onChange,
  compact = false,
}: LanguageToggleProps) {
  const { palette } = useTheme();

  return (
    <View
      style={[
        styles.row,
        compact && styles.rowCompact,
        {
          backgroundColor: palette.surface,
          borderColor: palette.borderStrong,
        },
      ]}
    >
      {!compact && (
        <View style={styles.labelWrap}>
          <Languages size={17} color={palette.accent} strokeWidth={2.4} />
          <View style={styles.labelTextWrap}>
            <Text style={[styles.labelTitle, { color: palette.textPrimary }]}>
              {language === "en" ? "App Language (SL / EN)" : "Jezik aplikacije (SL / EN)"}
            </Text>
            <Text style={[styles.labelSub, { color: palette.textMuted }]}>
              {language === "en"
                ? "English UI & original ERG 2024 text"
                : "Slovenski vmesnik in prevod (privzeto)"}
            </Text>
          </View>
        </View>
      )}

      <View
        style={[
          styles.segmented,
          {
            backgroundColor: palette.surfaceElevated,
            borderColor: palette.border,
          },
        ]}
        accessibilityRole="radiogroup"
        accessibilityLabel="Izbira jezika vsebine SL ali EN"
      >
        {(
          [
            { key: "sl", label: "SL" },
            { key: "en", label: "EN" },
          ] as const
        ).map((opt) => {
          const active = language === opt.key;
          return (
            <Pressable
              key={opt.key}
              onPress={() => onChange(opt.key)}
              style={[
                styles.segmentBtn,
                compact && styles.segmentBtnCompact,
                {
                  backgroundColor: active ? palette.accent : "transparent",
                },
              ]}
              accessibilityRole="radio"
              accessibilityState={{ selected: active }}
              accessibilityLabel={
                opt.key === "sl"
                  ? "Prikaži slovensko besedilo"
                  : "Prikaži izvirno angleško besedilo ERG"
              }
            >
              <Text
                style={[
                  styles.segmentText,
                  {
                    color: active ? palette.accentText : palette.textSecondary,
                  },
                ]}
              >
                {opt.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    borderRadius: 12,
    borderWidth: 1.5,
    paddingHorizontal: 12,
    paddingVertical: 8,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  rowCompact: {
    borderWidth: 0,
    paddingHorizontal: 0,
    paddingVertical: 0,
    backgroundColor: "transparent",
  },
  labelWrap: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  labelTextWrap: {
    flex: 1,
    gap: 1,
  },
  labelTitle: {
    fontSize: 13,
    fontWeight: "800",
  },
  labelSub: {
    fontSize: 11,
    fontWeight: "600",
  },
  segmented: {
    flexDirection: "row",
    borderRadius: 10,
    borderWidth: 1.5,
    padding: 3,
    gap: 3,
  },
  segmentBtn: {
    minWidth: 50,
    minHeight: 44,
    borderRadius: 7,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 10,
  },
  segmentBtnCompact: {
    minWidth: 44,
    minHeight: 40,
    paddingHorizontal: 8,
  },
  segmentText: {
    fontSize: 14,
    fontWeight: "900",
    letterSpacing: 0.6,
  },
});
