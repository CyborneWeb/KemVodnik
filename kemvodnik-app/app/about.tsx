import React, { useEffect, useState } from "react";
import { Image, ScrollView, StyleSheet, Text, View } from "react-native";
import { Stack } from "expo-router";
import {
  AlertTriangle,
  BookOpen,
  Database,
  Info,
  ShieldCheck,
} from "lucide-react-native";
import { DatabaseStats, getDatabaseStats } from "../src/db/database";
import { useTheme } from "../src/theme/ThemeContext";

// eslint-disable-next-line @typescript-eslint/no-require-imports
const APP_LOGO = require("../assets/splash-icon.png");

export default function AboutScreen() {
  const { palette } = useTheme();
  const [stats, setStats] = useState<DatabaseStats | null>(null);

  useEffect(() => {
    getDatabaseStats()
      .then(setStats)
      .catch(() => {});
  }, []);

  return (
    <>
      <Stack.Screen options={{ title: "O aplikaciji" }} />
      <ScrollView
        style={{ backgroundColor: palette.background }}
        contentContainerStyle={styles.content}
      >
        {/* Brand Header Card */}
        <View
          style={[
            styles.brandCard,
            { backgroundColor: palette.surface, borderColor: palette.borderStrong },
          ]}
        >
          <Image source={APP_LOGO} style={styles.logo} resizeMode="contain" />
          <Text style={[styles.appName, { color: palette.textPrimary }]}>
            KemVodnik
          </Text>
          <Text style={[styles.version, { color: palette.accent }]}>
            Različica 1.1.0 · Brez povezave (Offline-First)
          </Text>
          <Text style={[styles.leadText, { color: palette.textSecondary }]}>
            Terenska mobilna aplikacija za slovenske gasilce in prve posredovalce za
            hitro iskanje nevarnih snovi (UN, Kemler/HIN, ime snovi) ter takojšen
            pregled nevarnosti, osebne varovalne opreme (OVO), varnostnih razdalj in
            ukrepov posredovanja brez internetne povezave.
          </Text>
        </View>

        {/* Critical AI / Safety Disclaimer */}
        <View
          style={[
            styles.disclaimerCard,
            { backgroundColor: palette.dangerBg, borderColor: palette.dangerBorder },
          ]}
        >
          <View style={styles.cardHeaderRow}>
            <AlertTriangle size={20} color={palette.dangerText} strokeWidth={2.5} />
            <Text style={[styles.disclaimerTitle, { color: palette.dangerText }]}>
              VARNOSTNO OPOZORILO
            </Text>
          </View>
          <Text style={[styles.bodyText, { color: palette.textPrimary }]}>
            Podatki v podatkovni bazi so bili samodejno izluščeni (parsani) iz PDF
            dokumentov ADR 2025 in ERG 2024 ter prevedeni v slovenščino s pomočjo
            AI / LLM modelov. Zaradi avtomatizirane obdelave obstaja možnost napak ali
            odstopanj.
          </Text>
          <Text style={[styles.bodyTextStrong, { color: palette.dangerText }]}>
            Aplikacija je izključno informativni pripomoček. Pred operativnimi
            odločitvami se priporoča dodatno preverjanje pri uradnih in drugih virih
            podatkov (uradni ADR, ERG 2024, ERI-karte, varnostni listi SDS, Center za
            zastrupitve, ELME, operativni postopki GZS/URSZR).
          </Text>
        </View>

        {/* Live Offline Database Statistics */}
        <View
          style={[
            styles.card,
            { backgroundColor: palette.surface, borderColor: palette.border },
          ]}
        >
          <View style={styles.cardHeaderRow}>
            <Database size={18} color={palette.tihGreenBorder} strokeWidth={2.4} />
            <Text style={[styles.sectionTitle, { color: palette.accent }]}>
              PODATKOVNA BAZA BREZ POVEZAVE
            </Text>
          </View>

          <View style={styles.statsGrid}>
            <View
              style={[
                styles.statBox,
                {
                  backgroundColor: palette.surfaceElevated,
                  borderColor: palette.border,
                },
              ]}
            >
              <Text style={[styles.statValue, { color: palette.textPrimary }]}>
                {stats ? stats.substancesCount.toLocaleString("sl-SI") : "—"}
              </Text>
              <Text style={[styles.statLabel, { color: palette.textMuted }]}>
                Vnosov snovi
              </Text>
            </View>

            <View
              style={[
                styles.statBox,
                {
                  backgroundColor: palette.surfaceElevated,
                  borderColor: palette.border,
                },
              ]}
            >
              <Text style={[styles.statValue, { color: palette.textPrimary }]}>
                {stats ? stats.uniqueUnCount.toLocaleString("sl-SI") : "—"}
              </Text>
              <Text style={[styles.statLabel, { color: palette.textMuted }]}>
                Unikatnih UN št.
              </Text>
            </View>

            <View
              style={[
                styles.statBox,
                {
                  backgroundColor: palette.surfaceElevated,
                  borderColor: palette.border,
                },
              ]}
            >
              <Text style={[styles.statValue, { color: palette.accent }]}>
                {stats ? stats.guidesCount : "—"}
              </Text>
              <Text style={[styles.statLabel, { color: palette.textMuted }]}>
                ERG vodnikov
              </Text>
            </View>

            <View
              style={[
                styles.statBox,
                {
                  backgroundColor: palette.surfaceElevated,
                  borderColor: palette.border,
                },
              ]}
            >
              <Text style={[styles.statValue, { color: palette.accent }]}>
                {stats ? stats.kemlerCount : "—"}
              </Text>
              <Text style={[styles.statLabel, { color: palette.textMuted }]}>
                Kemler / HIN kod
              </Text>
            </View>

            <View
              style={[
                styles.statBox,
                styles.statBoxWide,
                {
                  backgroundColor: palette.tihGreenBg,
                  borderColor: palette.tihGreenBorder,
                },
              ]}
            >
              <Text style={[styles.statValue, { color: palette.tihGreenText }]}>
                {stats ? stats.greenDistancesCount : "—"}
              </Text>
              <Text style={[styles.statLabel, { color: palette.textSecondary }]}>
                Metričnih zapisov Zelene tabele (TIH Tabela 1 & 2)
              </Text>
            </View>
          </View>
        </View>

        {/* Key Features Summary */}
        <View
          style={[
            styles.card,
            { backgroundColor: palette.surface, borderColor: palette.border },
          ]}
        >
          <View style={styles.cardHeaderRow}>
            <ShieldCheck size={18} color={palette.accent} strokeWidth={2.4} />
            <Text style={[styles.sectionTitle, { color: palette.accent }]}>
              GLAVNE FUNKCIONALNOSTI
            </Text>
          </View>
          <Text style={[styles.bulletText, { color: palette.textPrimary }]}>
            • Interaktivna ADR oranžna tabla (Kemler/HIN + gumb X + 4-mestno UN število) in hitro FTS5 iskanje brez šumnikov.
          </Text>
          <Text style={[styles.bulletText, { color: palette.textPrimary }]}>
            • Podroben pregled nevarnosti, OVO, evakuacijskih razdalj (metrične enote), gašenja, razlitja in prve pomoči z uradnimi ADR 2025 nalepkami.
          </Text>
          <Text style={[styles.bulletText, { color: palette.textPrimary }]}>
            • Interaktivna Zelena tabela (TIH) s preklopi Majhno/Veliko, Dan/Noč in Na kopnem/V vodi ter klikljivi sklici na povezane ERG vodnike.
          </Text>
          <Text style={[styles.bulletText, { color: palette.textPrimary }]}>
            • Terenska orodja: Kemler dekodirnik, pregled ADR razredov 1–9, predorske kode in slovenske nujne številke (112, 113, Toksikologija, URSZR, URSJV).
          </Text>
        </View>

        {/* Data Sources & Inspiration */}
        <View
          style={[
            styles.card,
            { backgroundColor: palette.surface, borderColor: palette.border },
          ]}
        >
          <View style={styles.cardHeaderRow}>
            <BookOpen size={18} color={palette.infoBorder} strokeWidth={2.4} />
            <Text style={[styles.sectionTitle, { color: palette.infoText }]}>
              VIRI PODATKOV IN NAVDIH
            </Text>
          </View>
          <Text style={[styles.bodyText, { color: palette.textPrimary }]}>
            • <Text style={styles.bold}>ADR 2025</Text> – Sporazum o mednarodnem
            cestnem prevozu nevarnega blaga (UNECE, Vol. I Tabela A & Vol. II §5.2–5.3).
          </Text>
          <Text style={[styles.bodyText, { color: palette.textPrimary }]}>
            • <Text style={styles.bold}>ERG 2024</Text> – Emergency Response
            Guidebook 2024 (Rumena sekcija, Oranžni vodniki 111–174, Zelena tabela 1 & 2, Kemler tabela).
          </Text>
          <View style={[styles.inspirationBox, { borderTopColor: palette.border }]}>
            <Info size={15} color={palette.textMuted} strokeWidth={2.4} />
            <Text style={[styles.inspirationText, { color: palette.textMuted }]}>
              Aplikacija KemVodnik je bila navdihnjena z obstoječo slovensko
              aplikacijo NevSnov, vendar je samostojen in neodvisen projekt ter ni
              povezana z njenimi avtorji ali URSZR.
            </Text>
          </View>
        </View>
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  content: {
    padding: 14,
    gap: 12,
    paddingBottom: 36,
  },
  brandCard: {
    borderRadius: 14,
    borderWidth: 1.5,
    padding: 18,
    alignItems: "center",
    gap: 6,
  },
  logo: {
    width: 92,
    height: 92,
    marginBottom: 4,
  },
  appName: {
    fontSize: 24,
    fontWeight: "900",
    letterSpacing: 0.4,
  },
  version: {
    fontSize: 13,
    fontWeight: "800",
    marginBottom: 4,
  },
  leadText: {
    fontSize: 14,
    fontWeight: "500",
    lineHeight: 20,
    textAlign: "center",
  },
  disclaimerCard: {
    borderRadius: 12,
    borderWidth: 2,
    padding: 14,
    gap: 8,
  },
  disclaimerTitle: {
    fontSize: 13,
    fontWeight: "900",
    letterSpacing: 0.8,
  },
  card: {
    borderRadius: 12,
    borderWidth: 1.5,
    padding: 14,
    gap: 10,
  },
  cardHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  sectionTitle: {
    fontSize: 12,
    fontWeight: "900",
    letterSpacing: 0.8,
  },
  statsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  statBox: {
    width: "48%",
    flexGrow: 1,
    borderRadius: 10,
    borderWidth: 1.5,
    paddingVertical: 10,
    paddingHorizontal: 12,
    alignItems: "center",
    gap: 2,
  },
  statBoxWide: {
    width: "100%",
  },
  statValue: {
    fontSize: 22,
    fontWeight: "900",
  },
  statLabel: {
    fontSize: 12,
    fontWeight: "700",
    textAlign: "center",
  },
  bodyText: {
    fontSize: 14,
    fontWeight: "500",
    lineHeight: 20,
  },
  bodyTextStrong: {
    fontSize: 13,
    fontWeight: "800",
    lineHeight: 19,
  },
  bulletText: {
    fontSize: 14,
    fontWeight: "500",
    lineHeight: 20,
  },
  bold: {
    fontWeight: "800",
  },
  inspirationBox: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
    borderTopWidth: 1,
    paddingTop: 10,
    marginTop: 2,
  },
  inspirationText: {
    flex: 1,
    fontSize: 12,
    fontWeight: "600",
    lineHeight: 18,
  },
});
