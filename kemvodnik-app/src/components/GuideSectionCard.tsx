import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { AlertTriangle } from "lucide-react-native";
import { useTheme } from "../theme/ThemeContext";

interface GuideSectionCardProps {
  title: string;
  accentColor?: string;
  icon?: React.ReactNode;
  content: string;
}

function isCalloutLine(line: string): boolean {
  const up = line.toUpperCase();
  return (
    up.startsWith("POZOR:") ||
    up.startsWith("OPOZORILO:") ||
    up.startsWith("OPOMBA:") ||
    up.startsWith("CAUTION:") ||
    up.startsWith("WARNING:")
  );
}

function isSubheadingLine(line: string): boolean {
  if (line.startsWith("•")) return false;
  if (isCalloutLine(line)) return false;
  if (line.endsWith(".") && line.length > 40) return false;
  return line.length <= 75;
}

/**
 * Renders an ERG Orange Guide section with high-contrast callout boxes (POZOR/OPOMBA),
 * clear bold subheadings (Manjši požar, Večji požar, Evakuacija), and hanging-indent bullets.
 */
export function GuideSectionCard({
  title,
  accentColor,
  icon,
  content,
}: GuideSectionCardProps) {
  const { palette } = useTheme();
  const lines = content
    .split("\n")
    .map((ln) => ln.trim())
    .filter((ln) => ln.length > 0);

  if (lines.length === 0) {
    return null;
  }

  const headerTint = accentColor ?? palette.accent;

  return (
    <View
      style={[
        styles.card,
        { backgroundColor: palette.surface, borderColor: palette.border },
      ]}
    >
      <View style={[styles.headerRow, { borderBottomColor: palette.border }]}>
        {icon}
        <Text style={[styles.title, { color: headerTint }]}>{title}</Text>
      </View>

      <View style={styles.body}>
        {lines.map((line, idx) => {
          if (isCalloutLine(line)) {
            return (
              <View
                key={idx}
                style={[
                  styles.calloutBox,
                  {
                    backgroundColor: palette.warningBg,
                    borderColor: palette.warningBorder,
                  },
                ]}
              >
                <AlertTriangle
                  size={17}
                  color={palette.warningText}
                  strokeWidth={2.5}
                  style={styles.calloutIcon}
                />
                <Text style={[styles.calloutText, { color: palette.warningText }]}>
                  {line}
                </Text>
              </View>
            );
          }

          if (line.startsWith("•")) {
            const textBody = line.slice(1).trim();
            return (
              <View key={idx} style={styles.bulletRow}>
                <Text style={[styles.bulletDot, { color: headerTint }]}>•</Text>
                <Text style={[styles.bulletText, { color: palette.textPrimary }]}>
                  {textBody}
                </Text>
              </View>
            );
          }

          if (isSubheadingLine(line)) {
            return (
              <Text
                key={idx}
                style={[
                  styles.subheading,
                  {
                    color: palette.textPrimary,
                    marginTop: idx === 0 ? 0 : 8,
                  },
                ]}
              >
                {line}
              </Text>
            );
          }

          return (
            <Text key={idx} style={[styles.paragraph, { color: palette.textPrimary }]}>
              {line}
            </Text>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 12,
    borderWidth: 1.5,
    overflow: "hidden",
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderBottomWidth: 1,
  },
  title: {
    fontSize: 13,
    fontWeight: "900",
    letterSpacing: 0.8,
    textTransform: "uppercase",
    flex: 1,
  },
  body: {
    padding: 14,
    gap: 8,
  },
  subheading: {
    fontSize: 15,
    fontWeight: "900",
    letterSpacing: 0.2,
  },
  bulletRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
  },
  bulletDot: {
    fontSize: 16,
    fontWeight: "900",
    lineHeight: 22,
  },
  bulletText: {
    flex: 1,
    fontSize: 15,
    fontWeight: "500",
    lineHeight: 22,
  },
  paragraph: {
    fontSize: 15,
    fontWeight: "500",
    lineHeight: 22,
  },
  calloutBox: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
    padding: 10,
    borderRadius: 8,
    borderWidth: 1.5,
    marginVertical: 2,
  },
  calloutIcon: {
    marginTop: 2,
    flexShrink: 0,
  },
  calloutText: {
    flex: 1,
    fontSize: 14,
    fontWeight: "800",
    lineHeight: 20,
  },
});
