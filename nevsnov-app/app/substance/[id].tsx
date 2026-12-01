import React, { useEffect, useState } from "react";
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from "react-native";
import { Stack, useLocalSearchParams } from "expo-router";
import { HazardBadge } from "../../src/components/HazardBadge";
import { getSubstanceDetailById } from "../../src/db/queries";
import { useTheme } from "../../src/theme/ThemeContext";
import {
  SubstanceDetail,
  hasKemlerWaterX,
  pickLocalized,
} from "../../src/types/models";

/**
 * Phase 1 Substance Detail shell: loads real SQLite data (substance + ERG guide +
 * Kemler + TIH green distances) so navigation from the Home Screen works end-to-end.
 * Full tabbed Hazards / PPE & Distances / Response UI will be built in Phase 2.
 */
export default function SubstanceDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { palette } = useTheme();

  const [detail, setDetail] = useState<SubstanceDetail | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const numericId = Number(id);
    if (!Number.isFinite(numericId)) {
      setLoading(false);
      return;
    }
    let cancelled = false;
    getSubstanceDetailById(numericId)
      .then((res) => {
        if (!cancelled) {
          setDetail(res);
          setLoading(false);
        }
      })
      .catch(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [id]);

  if (loading) {
    return (
      <View style={[styles.center, { backgroundColor: palette.background }]}>
        <ActivityIndicator size="large" color={palette.accent} />
      </View>
    );
  }

  if (!detail) {
    return (
      <View style={[styles.center, { backgroundColor: palette.background }]}>
        <Text style={[styles.notFound, { color: palette.textPrimary }]}>
          Snov ni bila najdena v bazi.
        </Text>
      </View>
    );
  }

  const { substance, guide, kemler, greenDistances } = detail;
  const displayName = pickLocalized(substance.name_sl, substance.name_en);
  const isWaterX =
    hasKemlerWaterX(substance.kemler_hin) || kemler?.reacts_with_water === 1;

  return (
    <>
      <Stack.Screen
        options={{
          title: `UN ${substance.un_number}`,
        }}
      />
      <ScrollView
        style={{ backgroundColor: palette.background }}
        contentContainerStyle={styles.content}
      >
        {/* Header Card with ADR Orange Plate */}
        <View
          style={[
            styles.headerCard,
            { backgroundColor: palette.surface, borderColor: palette.borderStrong },
          ]}
        >
          <View
            style={[
              styles.plate,
              {
                backgroundColor: palette.adrOrange,
                borderColor: palette.adrPlateBorder,
              },
            ]}
          >
            <View
              style={[
                styles.plateTop,
                { borderBottomColor: palette.adrPlateBorder },
              ]}
            >
              <Text style={[styles.plateNum, { color: palette.adrPlateText }]}>
                {substance.kemler_hin || "—"}
              </Text>
            </View>
            <View style={styles.plateBottom}>
              <Text style={[styles.plateNum, { color: palette.adrPlateText }]}>
                {substance.un_number}
              </Text>
            </View>
          </View>

          <View style={styles.headerText}>
            <Text style={[styles.namePrimary, { color: palette.textPrimary }]}>
              {displayName}
            </Text>
            {substance.name_sl.trim().length > 0 && (
              <Text style={[styles.nameSub, { color: palette.textMuted }]}>
                {substance.name_en}
              </Text>
            )}
            <Text style={[styles.metaLine, { color: palette.textSecondary }]}>
              ADR razred: {substance.adr_class ?? "—"} · PG:{" "}
              {substance.packing_group ?? "—"} · Predor:{" "}
              {substance.tunnel_code ?? "—"}
            </Text>
            <Text style={[styles.metaLine, { color: palette.accent }]}>
              ERG Vodič {substance.erg_guide_id}
              {substance.has_polymerization === 1 ? "P" : ""}
              {guide ? ` – ${pickLocalized(guide.title_sl, guide.title_en)}` : ""}
            </Text>
          </View>
        </View>

        {/* Critical Safety Alerts */}
        {isWaterX && <HazardBadge variant="water" />}
        {substance.has_polymerization === 1 && (
          <HazardBadge variant="polymerization" />
        )}
        {substance.is_tih_green === 1 && <HazardBadge variant="tih" />}

        {/* Quick Phase 1 Data Verification Preview */}
        {kemler && (
          <View
            style={[
              styles.sectionCard,
              { backgroundColor: palette.surface, borderColor: palette.border },
            ]}
          >
            <Text style={[styles.sectionTitle, { color: palette.accent }]}>
              KEMLER {kemler.code}
            </Text>
            <Text style={[styles.bodyText, { color: palette.textPrimary }]}>
              {pickLocalized(kemler.description_sl, kemler.description_en)}
            </Text>
          </View>
        )}

        {guide && (
          <View
            style={[
              styles.sectionCard,
              { backgroundColor: palette.surface, borderColor: palette.border },
            ]}
          >
            <Text style={[styles.sectionTitle, { color: palette.accent }]}>
              POŽAR ALI EKSPLOZIJA (ERG {guide.guide_number})
            </Text>
            <Text style={[styles.bodyText, { color: palette.textPrimary }]}>
              {pickLocalized(guide.hazards_fire_sl, guide.hazards_fire_en)}
            </Text>
          </View>
        )}

        {greenDistances.length > 0 && (
          <View
            style={[
              styles.sectionCard,
              {
                backgroundColor: palette.tihGreenBg,
                borderColor: palette.tihGreenBorder,
              },
            ]}
          >
            <Text style={[styles.sectionTitle, { color: palette.tihGreenText }]}>
              TIH ZELENA TABELA ({greenDistances.length} vnosov)
            </Text>
            {greenDistances.map((gd) => (
              <Text
                key={gd.id}
                style={[styles.bodyText, { color: palette.textPrimary }]}
              >
                • {pickLocalized(gd.material_name_sl, gd.material_name_en)}: Majhno
                razlitje izoliraj {gd.small_isolate_m ?? "—"} m (Dan{" "}
                {gd.small_day_km ?? "—"} km / Noč {gd.small_night_km ?? "—"} km)
              </Text>
            ))}
          </View>
        )}
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
  },
  notFound: {
    fontSize: 16,
    fontWeight: "700",
  },
  content: {
    padding: 14,
    gap: 12,
    paddingBottom: 32,
  },
  headerCard: {
    flexDirection: "row",
    gap: 14,
    padding: 14,
    borderRadius: 12,
    borderWidth: 1.5,
    alignItems: "center",
  },
  plate: {
    width: 82,
    borderRadius: 8,
    borderWidth: 3,
    overflow: "hidden",
  },
  plateTop: {
    minHeight: 34,
    alignItems: "center",
    justifyContent: "center",
    borderBottomWidth: 3,
  },
  plateBottom: {
    minHeight: 36,
    alignItems: "center",
    justifyContent: "center",
  },
  plateNum: {
    fontSize: 18,
    fontWeight: "900",
    letterSpacing: 1,
  },
  headerText: {
    flex: 1,
    gap: 4,
  },
  namePrimary: {
    fontSize: 17,
    fontWeight: "900",
    lineHeight: 22,
  },
  nameSub: {
    fontSize: 12,
    fontWeight: "600",
  },
  metaLine: {
    fontSize: 13,
    fontWeight: "700",
  },
  sectionCard: {
    padding: 14,
    borderRadius: 12,
    borderWidth: 1.5,
    gap: 6,
  },
  sectionTitle: {
    fontSize: 12,
    fontWeight: "900",
    letterSpacing: 0.8,
  },
  bodyText: {
    fontSize: 14,
    lineHeight: 21,
    fontWeight: "500",
  },
});
