import React, { useEffect, useMemo, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import {
  AlertTriangle,
  Droplets,
  Moon,
  ShieldAlert,
  Sun,
  Wind,
} from "lucide-react-native";
import { useAppPreferences } from "../preferences/AppPreferencesContext";
import { useTheme } from "../theme/ThemeContext";
import { ContentLanguage, ErgGreenDistance, pickLocalized } from "../types/models";
import type { TihSelection } from "../utils/zoneCalculator";

interface DistanceCardProps {
  distances: ErgGreenDistance[];
  language?: ContentLanguage;
  onSelectionChange?: (selection: TihSelection) => void;
}

type SpillSize = "small" | "large";
type TimeOfDay = "day" | "night";

function formatKm(val: number | null, isEn: boolean): string {
  if (val === null || val === undefined) return "—";
  const formatted = val.toFixed(1);
  return `${isEn ? formatted : formatted.replace(".", ",")} km`;
}

function formatMeters(val: number | null): string {
  if (val === null || val === undefined) return "—";
  return `${val} m`;
}

/**
 * Interactive ERG Green Table 1 & Table 2 Distance Card for TIH substances.
 * Supports glove-friendly switching between:
 *  - Small Spill (Majhno razlitje) / Large Spill (Veliko razlitje)
 *  - Day (Dan) / Night (Noč)
 *  - On Land (Na kopnem) / Spilled in Water (V vodi), when both entries exist
 */
export function DistanceCard({
  distances,
  language,
  onSelectionChange,
}: DistanceCardProps) {
  const { palette } = useTheme();
  const { language: appLanguage } = useAppPreferences();
  const activeLanguage = language ?? appLanguage;
  const isEn = activeLanguage === "en";
  const [spillSize, setSpillSize] = useState<SpillSize>("small");
  const [timeOfDay, setTimeOfDay] = useState<TimeOfDay>("day");

  const hasLandEntries = useMemo(
    () => distances.some((d) => d.when_spilled_in_water === 0),
    [distances]
  );
  const hasWaterEntries = useMemo(
    () => distances.some((d) => d.when_spilled_in_water === 1),
    [distances]
  );
  const hasBothScenarios = hasLandEntries && hasWaterEntries;

  const [inWater, setInWater] = useState<boolean>(!hasLandEntries && hasWaterEntries);

  useEffect(() => {
    onSelectionChange?.({ spillSize, timeOfDay, inWater });
  }, [spillSize, timeOfDay, inWater, onSelectionChange]);

  const visibleEntries = useMemo(() => {
    const filtered = hasBothScenarios
      ? distances.filter((d) => (inWater ? d.when_spilled_in_water === 1 : d.when_spilled_in_water === 0))
      : distances;

    // Deduplicate identical distance rows that are mere English spelling synonyms (e.g. sulfide/sulphide)
    const seen = new Set<string>();
    return filtered.filter((d) => {
      const key = [
        d.when_spilled_in_water,
        d.small_isolate_m,
        d.small_day_km,
        d.small_night_km,
        d.large_isolate_m,
        d.large_day_km,
        d.large_night_km,
        d.generated_gases_sl || d.generated_gases_en,
        pickLocalized(d.material_name_sl, d.material_name_en, activeLanguage).toLowerCase(),
      ].join("|");
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }, [distances, hasBothScenarios, inWater, activeLanguage]);

  if (distances.length === 0) {
    return null;
  }

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: palette.tihGreenBg,
          borderColor: palette.tihGreenBorder,
        },
      ]}
    >
      {/* Header */}
      <View style={styles.header}>
        <ShieldAlert size={22} color={palette.tihGreenText} strokeWidth={2.5} />
        <View style={styles.headerTextWrap}>
          <Text style={[styles.title, { color: palette.tihGreenText }]}>
            {isEn
              ? "GREEN TABLE – TOXIC INHALATION HAZARD (TIH)"
              : "ZELENA TABELA – STRUPENO PRI VDIHAVANJU (TIH)"}
          </Text>
          <Text style={[styles.subtitle, { color: palette.textSecondary }]}>
            {isEn
              ? "Initial isolation and downwind protective action distances (metric)"
              : "Začetna izolacija in zaščita prebivalstva v smeri vetra (metrične enote)"}
          </Text>
        </View>
      </View>

      {/* Clear explanation of the TIH abbreviation */}
      <View
        style={[
          styles.tihExplainBox,
          { backgroundColor: palette.surface, borderColor: palette.tihGreenBorder },
        ]}
      >
        {isEn ? (
          <Text style={[styles.tihExplainText, { color: palette.textSecondary }]}>
            <Text style={{ fontWeight: "900", color: palette.tihGreenText }}>
              What does TIH mean?{" "}
            </Text>
            <Text style={{ fontWeight: "700", color: palette.textPrimary }}>
              Toxic Inhalation Hazard
            </Text>{" "}
            — the substance is a highly toxic gas/vapor or emits lethal toxic gases when
            spilled in water. Always follow the distances below instead of general Orange
            Guide distances.
          </Text>
        ) : (
          <Text style={[styles.tihExplainText, { color: palette.textSecondary }]}>
            <Text style={{ fontWeight: "900", color: palette.tihGreenText }}>
              Kaj pomeni TIH?{" "}
            </Text>
            Angleška kratica za{" "}
            <Text style={{ fontWeight: "700", color: palette.textPrimary }}>
              Toxic Inhalation Hazard
            </Text>{" "}
            (nevarnost zastrupitve pri vdihavanju) — snov je izjemno strupen plin/hlap
            ali ob stiku z vodo sprošča smrtno strupene pline. Vedno upoštevajte spodnje
            razdalje namesto splošnih razdalj iz oranžnega vodnika.
          </Text>
        )}
      </View>

      {/* Scenario Toggle (Only when both Land & Water-Reactive entries exist) */}
      {hasBothScenarios && (
        <View style={styles.toggleGroup}>
          <Text style={[styles.toggleLabel, { color: palette.textSecondary }]}>
            {isEn ? "SPILL LOCATION:" : "OKOLJE RAZLITJA:"}
          </Text>
          <View style={styles.segmentedRow}>
            <Pressable
              onPress={() => setInWater(false)}
              style={[
                styles.segmentBtn,
                {
                  backgroundColor: !inWater
                    ? palette.tihGreenSolid
                    : palette.surface,
                  borderColor: palette.tihGreenBorder,
                },
              ]}
              accessibilityRole="button"
              accessibilityState={{ selected: !inWater }}
            >
              <Text
                style={[
                  styles.segmentText,
                  { color: !inWater ? "#FFFFFF" : palette.textPrimary },
                ]}
              >
                {isEn ? "On Land" : "Na kopnem"}
              </Text>
            </Pressable>
            <Pressable
              onPress={() => setInWater(true)}
              style={[
                styles.segmentBtn,
                {
                  backgroundColor: inWater
                    ? palette.dangerSolid
                    : palette.surface,
                  borderColor: inWater
                    ? palette.dangerBorder
                    : palette.tihGreenBorder,
                },
              ]}
              accessibilityRole="button"
              accessibilityState={{ selected: inWater }}
            >
              <Droplets
                size={16}
                color={inWater ? "#FFFFFF" : palette.textPrimary}
                strokeWidth={2.4}
              />
              <Text
                style={[
                  styles.segmentText,
                  { color: inWater ? "#FFFFFF" : palette.textPrimary },
                ]}
              >
                {isEn ? "Spilled in Water" : "Razlitje v vodo"}
              </Text>
            </Pressable>
          </View>
        </View>
      )}

      {/* Spill Size Toggle: Small vs Large */}
      <View style={styles.toggleGroup}>
        <Text style={[styles.toggleLabel, { color: palette.textSecondary }]}>
          {isEn ? "SPILL SIZE:" : "OBSEG RAZLITJA:"}
        </Text>
        <View style={styles.segmentedRow}>
          <Pressable
            onPress={() => setSpillSize("small")}
            style={[
              styles.segmentBtn,
              {
                backgroundColor:
                  spillSize === "small" ? palette.tihGreenSolid : palette.surface,
                borderColor: palette.tihGreenBorder,
              },
            ]}
            accessibilityRole="button"
            accessibilityState={{ selected: spillSize === "small" }}
          >
            <Text
              style={[
                styles.segmentText,
                { color: spillSize === "small" ? "#FFFFFF" : palette.textPrimary },
              ]}
            >
              {isEn ? "Small (≤ 200 L)" : "Majhno (≤ 200 L)"}
            </Text>
          </Pressable>
          <Pressable
            onPress={() => setSpillSize("large")}
            style={[
              styles.segmentBtn,
              {
                backgroundColor:
                  spillSize === "large" ? palette.tihGreenSolid : palette.surface,
                borderColor: palette.tihGreenBorder,
              },
            ]}
            accessibilityRole="button"
            accessibilityState={{ selected: spillSize === "large" }}
          >
            <Text
              style={[
                styles.segmentText,
                { color: spillSize === "large" ? "#FFFFFF" : palette.textPrimary },
              ]}
            >
              {isEn ? "Large (> 200 L)" : "Veliko (> 200 L)"}
            </Text>
          </Pressable>
        </View>
      </View>

      {/* Time of Day Toggle: Day vs Night */}
      <View style={styles.toggleGroup}>
        <Text style={[styles.toggleLabel, { color: palette.textSecondary }]}>
          {isEn ? "TIME OF DAY:" : "ČAS DNEVA:"}
        </Text>
        <View style={styles.segmentedRow}>
          <Pressable
            onPress={() => setTimeOfDay("day")}
            style={[
              styles.segmentBtn,
              {
                backgroundColor:
                  timeOfDay === "day" ? palette.accent : palette.surface,
                borderColor: palette.tihGreenBorder,
              },
            ]}
            accessibilityRole="button"
            accessibilityState={{ selected: timeOfDay === "day" }}
          >
            <Sun
              size={18}
              color={timeOfDay === "day" ? palette.accentText : palette.textPrimary}
              strokeWidth={2.4}
            />
            <Text
              style={[
                styles.segmentText,
                {
                  color:
                    timeOfDay === "day" ? palette.accentText : palette.textPrimary,
                },
              ]}
            >
              {isEn ? "Day" : "Dan"}
            </Text>
          </Pressable>
          <Pressable
            onPress={() => setTimeOfDay("night")}
            style={[
              styles.segmentBtn,
              {
                backgroundColor:
                  timeOfDay === "night" ? palette.infoBorder : palette.surface,
                borderColor: palette.tihGreenBorder,
              },
            ]}
            accessibilityRole="button"
            accessibilityState={{ selected: timeOfDay === "night" }}
          >
            <Moon
              size={18}
              color={timeOfDay === "night" ? "#090D12" : palette.textPrimary}
              strokeWidth={2.4}
            />
            <Text
              style={[
                styles.segmentText,
                {
                  color: timeOfDay === "night" ? "#090D12" : palette.textPrimary,
                },
              ]}
            >
              {isEn ? "Night" : "Noč"}
            </Text>
          </Pressable>
        </View>
      </View>

      {/* Distance Cards for each matching entry */}
      {visibleEntries.map((entry) => {
        const matName = pickLocalized(
          entry.material_name_sl,
          entry.material_name_en,
          activeLanguage
        );
        const gases = pickLocalized(
          entry.generated_gases_sl,
          entry.generated_gases_en,
          activeLanguage
        );
        const isLargeTable3 =
          spillSize === "large" &&
          entry.large_isolate_m === null &&
          entry.large_day_km === null &&
          entry.large_night_km === null;

        const isolateM =
          spillSize === "small" ? entry.small_isolate_m : entry.large_isolate_m;
        const protectKm =
          spillSize === "small"
            ? timeOfDay === "day"
              ? entry.small_day_km
              : entry.small_night_km
            : timeOfDay === "day"
              ? entry.large_day_km
              : entry.large_night_km;

        return (
          <View
            key={entry.id}
            style={[
              styles.entryCard,
              { backgroundColor: palette.surface, borderColor: palette.borderStrong },
            ]}
          >
            <View style={styles.entryHeader}>
              <Text style={[styles.entryName, { color: palette.textPrimary }]}>
                {matName}
              </Text>
              {entry.when_spilled_in_water === 1 && (
                <View
                  style={[
                    styles.waterChip,
                    { backgroundColor: palette.dangerBg, borderColor: palette.dangerBorder },
                  ]}
                >
                  <Droplets size={12} color={palette.dangerText} strokeWidth={2.5} />
                  <Text style={[styles.waterChipText, { color: palette.dangerText }]}>
                    {isEn ? "IN WATER" : "V VODI"}
                  </Text>
                </View>
              )}
            </View>

            {isLargeTable3 ? (
              <View
                style={[
                  styles.table3Box,
                  { backgroundColor: palette.warningBg, borderColor: palette.warningBorder },
                ]}
              >
                <AlertTriangle size={20} color={palette.warningText} strokeWidth={2.4} />
                <Text style={[styles.table3Text, { color: palette.warningText }]}>
                  {isEn
                    ? "LARGE SPILL – SEE ERG TABLE 3: For this common TIH material, large spill distances depend on container/tank type and wind speed (up to 11+ km). Exercise maximum caution and isolate at least 100–1000 m in all directions!"
                    : "VELIKO RAZLITJE – GLEJ ERG TABELO 3: Za to pogosto snov TIH so razdalje pri velikem razlitju odvisne od vrste posode/cisterne in hitrosti vetra (do 11+ km). Uporabite največjo previdnost in izolirajte najmanj 100–1000 m v vseh smereh!"}
                </Text>
              </View>
            ) : (
              <View style={styles.metricsRow}>
                {/* Initial Isolation Box */}
                <View
                  style={[
                    styles.metricBox,
                    {
                      backgroundColor: palette.dangerBg,
                      borderColor: palette.dangerBorder,
                    },
                  ]}
                >
                  <Text style={[styles.metricLabel, { color: palette.dangerText }]}>
                    {isEn ? "1. ISOLATE (ALL DIRECTIONS)" : "1. IZOLIRAJ (VSE SMERI)"}
                  </Text>
                  <Text style={[styles.metricValue, { color: palette.textPrimary }]}>
                    {formatMeters(isolateM)}
                  </Text>
                </View>

                {/* Downwind Protective Action Box */}
                <View
                  style={[
                    styles.metricBox,
                    {
                      backgroundColor: palette.warningBg,
                      borderColor: palette.warningBorder,
                    },
                  ]}
                >
                  <View style={styles.metricLabelRow}>
                    <Wind size={13} color={palette.warningText} strokeWidth={2.5} />
                    <Text style={[styles.metricLabel, { color: palette.warningText }]}>
                      {isEn
                        ? `2. PROTECT (${timeOfDay === "day" ? "DAY" : "NIGHT"})`
                        : `2. ZAŠČITI (${timeOfDay === "day" ? "DAN" : "NOČ"})`}
                    </Text>
                  </View>
                  <Text style={[styles.metricValue, { color: palette.textPrimary }]}>
                    {formatKm(protectKm, isEn)}
                  </Text>
                </View>
              </View>
            )}

            {/* Table 2 Water-Reactive Toxic Gases Box */}
            {gases.length > 0 && (
              <View
                style={[
                  styles.gasBox,
                  { backgroundColor: palette.dangerBg, borderColor: palette.dangerBorder },
                ]}
              >
                <Text style={[styles.gasLabel, { color: palette.dangerText }]}>
                  {isEn
                    ? "TOXIC GASES PRODUCED WHEN SPILLED IN WATER (TABLE 2):"
                    : "SPROŠČENI STRUPENI PLINI OB RAZLITJU V VODO (TABELA 2):"}
                </Text>
                <Text style={[styles.gasValue, { color: palette.textPrimary }]}>
                  {gases}
                </Text>
              </View>
            )}
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    borderRadius: 14,
    borderWidth: 2,
    padding: 14,
    gap: 12,
  },
  header: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
  },
  headerTextWrap: {
    flex: 1,
    gap: 2,
  },
  title: {
    fontSize: 14,
    fontWeight: "900",
    letterSpacing: 0.5,
  },
  subtitle: {
    fontSize: 12,
    fontWeight: "600",
    lineHeight: 17,
  },
  tihExplainBox: {
    borderRadius: 9,
    borderWidth: 1,
    paddingHorizontal: 11,
    paddingVertical: 9,
  },
  tihExplainText: {
    fontSize: 12,
    fontWeight: "500",
    lineHeight: 18,
  },
  toggleGroup: {
    gap: 6,
  },
  toggleLabel: {
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 0.8,
  },
  segmentedRow: {
    flexDirection: "row",
    gap: 8,
  },
  segmentBtn: {
    flex: 1,
    minHeight: 48,
    borderRadius: 10,
    borderWidth: 1.5,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingHorizontal: 10,
  },
  segmentText: {
    fontSize: 14,
    fontWeight: "800",
  },
  entryCard: {
    borderRadius: 12,
    borderWidth: 1.5,
    padding: 12,
    gap: 10,
  },
  entryHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  entryName: {
    flex: 1,
    fontSize: 15,
    fontWeight: "800",
    lineHeight: 20,
  },
  waterChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    borderWidth: 1.5,
  },
  waterChipText: {
    fontSize: 10,
    fontWeight: "900",
  },
  metricsRow: {
    flexDirection: "row",
    gap: 10,
  },
  metricBox: {
    flex: 1,
    borderRadius: 10,
    borderWidth: 2,
    padding: 12,
    alignItems: "center",
    gap: 4,
  },
  metricLabelRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  metricLabel: {
    fontSize: 10,
    fontWeight: "900",
    letterSpacing: 0.5,
    textAlign: "center",
  },
  metricValue: {
    fontSize: 28,
    fontWeight: "900",
    letterSpacing: 0.5,
  },
  table3Box: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
    padding: 12,
    borderRadius: 10,
    borderWidth: 1.5,
  },
  table3Text: {
    flex: 1,
    fontSize: 13,
    fontWeight: "700",
    lineHeight: 19,
  },
  gasBox: {
    borderRadius: 8,
    borderWidth: 1.5,
    padding: 10,
    gap: 4,
  },
  gasLabel: {
    fontSize: 10,
    fontWeight: "900",
    letterSpacing: 0.5,
  },
  gasValue: {
    fontSize: 14,
    fontWeight: "800",
  },
});
