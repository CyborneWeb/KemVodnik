import React from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { PhoneCall, ShieldAlert, Wrench } from "lucide-react-native";
import { useTheme } from "../../src/theme/ThemeContext";

export default function ToolsPlaceholderScreen() {
  const { palette } = useTheme();

  return (
    <ScrollView
      style={{ backgroundColor: palette.background }}
      contentContainerStyle={styles.content}
    >
      <Text style={[styles.heading, { color: palette.textPrimary }]}>
        Orodja za posredovalce
      </Text>
      <Text style={[styles.subtitle, { color: palette.textMuted }]}>
        Faza 2: Interaktivna referenčna orodja za delo na terenu brez internetne povezave.
      </Text>

      <View
        style={[
          styles.card,
          { backgroundColor: palette.surface, borderColor: palette.border },
        ]}
      >
        <Wrench size={24} color={palette.accent} strokeWidth={2.3} />
        <View style={styles.cardBody}>
          <Text style={[styles.cardTitle, { color: palette.textPrimary }]}>
            Dekodirnik Kemler / HIN kod
          </Text>
          <Text style={[styles.cardDesc, { color: palette.textSecondary }]}>
            Iskanje vseh 98 Kemlerjevih številk in interaktivna razlaga števk (X, 2–9).
          </Text>
        </View>
      </View>

      <View
        style={[
          styles.card,
          { backgroundColor: palette.surface, borderColor: palette.border },
        ]}
      >
        <ShieldAlert size={24} color={palette.warningBorder} strokeWidth={2.3} />
        <View style={styles.cardBody}>
          <Text style={[styles.cardTitle, { color: palette.textPrimary }]}>
            ADR razredi in nalepke nevarnosti (1–9)
          </Text>
          <Text style={[styles.cardDesc, { color: palette.textSecondary }]}>
            Vizualni pregled ADR transportnih razredov, predorskih kod in podrazredov.
          </Text>
        </View>
      </View>

      <View
        style={[
          styles.card,
          { backgroundColor: palette.surface, borderColor: palette.border },
        ]}
      >
        <PhoneCall size={24} color={palette.dangerBorder} strokeWidth={2.3} />
        <View style={styles.cardBody}>
          <Text style={[styles.cardTitle, { color: palette.textPrimary }]}>
            Nujne številke (112, Center za zastrupitve)
          </Text>
          <Text style={[styles.cardDesc, { color: palette.textSecondary }]}>
            Hiter klic na 112, UKC Ljubljana – Center za klinično toksikologijo in farmakologijo, ELME.
          </Text>
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: {
    padding: 16,
    gap: 12,
  },
  heading: {
    fontSize: 22,
    fontWeight: "900",
  },
  subtitle: {
    fontSize: 14,
    fontWeight: "500",
    lineHeight: 20,
    marginBottom: 4,
  },
  card: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 14,
    padding: 16,
    borderRadius: 12,
    borderWidth: 1.5,
  },
  cardBody: {
    flex: 1,
    gap: 4,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: "800",
  },
  cardDesc: {
    fontSize: 13,
    lineHeight: 19,
  },
});
