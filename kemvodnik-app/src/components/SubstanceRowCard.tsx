import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { ChevronRight } from "lucide-react-native";
import { useAppPreferences } from "../preferences/AppPreferencesContext";
import { useTheme } from "../theme/ThemeContext";
import { hasKemlerWaterX, pickLocalized } from "../types/models";
import { HazardBadge } from "./HazardBadge";

export interface SubstanceCardItem {
  id: number;
  un_number: string;
  kemler_hin: string | null;
  name_en: string;
  name_sl: string;
  adr_class: string | null;
  packing_group?: string | null;
  tunnel_code?: string | null;
  erg_guide_id: number;
  has_polymerization: number;
  is_tih_green: number;
  kemler_reacts_with_water?: number | null;
}

interface SubstanceRowCardProps {
  item: SubstanceCardItem;
  onPress: () => void;
}

export function SubstanceRowCard({ item, onPress }: SubstanceRowCardProps) {
  const { palette } = useTheme();
  const { language } = useAppPreferences();
  const isEn = language === "en";

  const primaryName = pickLocalized(item.name_sl, item.name_en, language);
  const secondaryName = isEn ? item.name_sl : item.name_en;
  const showSecondarySubtitle =
    Boolean(secondaryName?.trim()) &&
    secondaryName.trim().toLowerCase() !== primaryName.trim().toLowerCase();

  const isWaterX =
    hasKemlerWaterX(item.kemler_hin) || item.kemler_reacts_with_water === 1;
  const isPoly = item.has_polymerization === 1;
  const isTih = item.is_tih_green === 1;

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.card,
        {
          backgroundColor: pressed ? palette.surfacePressed : palette.surface,
          borderColor: isTih
            ? palette.tihGreenBorder
            : isWaterX
              ? palette.dangerBorder
              : palette.border,
        },
      ]}
      accessibilityRole="button"
      accessibilityLabel={`UN ${item.un_number}, ${primaryName}`}
    >
      {/* Mini ADR Orange Plate */}
      <View
        style={[
          styles.miniPlate,
          {
            backgroundColor: palette.adrOrange,
            borderColor: palette.adrPlateBorder,
          },
        ]}
      >
        <View
          style={[
            styles.miniPlateTop,
            { borderBottomColor: palette.adrPlateBorder },
          ]}
        >
          <Text
            style={[
              styles.miniPlateCode,
              {
                color: hasKemlerWaterX(item.kemler_hin)
                  ? "#7F0000"
                  : palette.adrPlateText,
              },
            ]}
            numberOfLines={1}
          >
            {item.kemler_hin || "—"}
          </Text>
        </View>
        <View style={styles.miniPlateBottom}>
          <Text style={[styles.miniPlateUn, { color: palette.adrPlateText }]}>
            {item.un_number}
          </Text>
        </View>
      </View>

      {/* Substance Info */}
      <View style={styles.body}>
        <Text
          style={[styles.namePrimary, { color: palette.textPrimary }]}
          numberOfLines={2}
        >
          {primaryName}
        </Text>

        {showSecondarySubtitle && (
          <Text
            style={[styles.nameSubtitle, { color: palette.textMuted }]}
            numberOfLines={1}
          >
            {secondaryName}
          </Text>
        )}

        {/* Metadata Chips Row */}
        <View style={styles.metaRow}>
          {item.adr_class && (
            <View
              style={[
                styles.metaPill,
                { backgroundColor: palette.surfaceElevated, borderColor: palette.border },
              ]}
            >
              <Text style={[styles.metaPillText, { color: palette.textSecondary }]}>
                {isEn ? "Class" : "Razred"} {item.adr_class}
              </Text>
            </View>
          )}
          {item.packing_group && (
            <View
              style={[
                styles.metaPill,
                { backgroundColor: palette.surfaceElevated, borderColor: palette.border },
              ]}
            >
              <Text style={[styles.metaPillText, { color: palette.textSecondary }]}>
                PG {item.packing_group}
              </Text>
            </View>
          )}
          <View
            style={[
              styles.metaPill,
              { backgroundColor: palette.surfaceElevated, borderColor: palette.border },
            ]}
          >
            <Text style={[styles.metaPillText, { color: palette.accent }]}>
              ERG {item.erg_guide_id}
              {isPoly ? "P" : ""}
            </Text>
          </View>
        </View>

        {/* High-Visibility Safety Badges */}
        {(isWaterX || isPoly || isTih) && (
          <View style={styles.badgeRow}>
            {isWaterX && (
              <HazardBadge
                variant="water"
                compact
                labelOverride={
                  hasKemlerWaterX(item.kemler_hin) ? "X VODA!" : "REAGIRA Z VODO"
                }
              />
            )}
            {isPoly && <HazardBadge variant="polymerization" compact />}
            {isTih && <HazardBadge variant="tih" compact />}
          </View>
        )}
      </View>

      <ChevronRight size={22} color={palette.textMuted} strokeWidth={2.2} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 12,
    minHeight: 84,
    borderRadius: 12,
    borderWidth: 1.5,
  },
  miniPlate: {
    width: 68,
    borderRadius: 6,
    borderWidth: 2.5,
    overflow: "hidden",
    flexShrink: 0,
  },
  miniPlateTop: {
    minHeight: 26,
    alignItems: "center",
    justifyContent: "center",
    borderBottomWidth: 2,
    paddingHorizontal: 3,
  },
  miniPlateBottom: {
    minHeight: 28,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 3,
  },
  miniPlateCode: {
    fontSize: 14,
    fontWeight: "900",
    letterSpacing: 0.5,
  },
  miniPlateUn: {
    fontSize: 15,
    fontWeight: "900",
    letterSpacing: 0.8,
  },
  body: {
    flex: 1,
    gap: 5,
  },
  namePrimary: {
    fontSize: 15,
    fontWeight: "800",
    lineHeight: 20,
  },
  nameSubtitle: {
    fontSize: 12,
    fontWeight: "500",
  },
  metaRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
  },
  metaPill: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 5,
    borderWidth: 1,
  },
  metaPillText: {
    fontSize: 11,
    fontWeight: "700",
  },
  badgeRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
    marginTop: 2,
  },
});
