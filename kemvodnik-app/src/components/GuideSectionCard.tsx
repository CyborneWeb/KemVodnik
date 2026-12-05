import React, { useMemo } from "react";
import { Pressable, StyleSheet, Text, TextStyle, View } from "react-native";
import { AlertTriangle, BookOpen } from "lucide-react-native";
import { useTheme } from "../theme/ThemeContext";
import type { ContentLanguage } from "../types/models";

interface GuideSectionCardProps {
  title: string;
  accentColor?: string;
  icon?: React.ReactNode;
  content: string;
  language?: ContentLanguage;
  onPressGuide?: (guideNumber: number) => void;
}

// Matches Slovenian & English ERG guide references: "VODNIK 169", "Vodič 112", "GUIDE 138"
const GUIDE_REF_REGEX = /\b((?:vodnik\w*|vodič\w*|guide)\s*(?:št\.?\s*)?(1[1-7]\d))\b/gi;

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

function extractReferencedGuideNumbers(content: string): number[] {
  const nums: number[] = [];
  const seen = new Set<number>();
  let match: RegExpExecArray | null;
  const re = new RegExp(GUIDE_REF_REGEX.source, "gi");
  while ((match = re.exec(content)) !== null) {
    const num = Number(match[2]);
    if (Number.isFinite(num) && !seen.has(num)) {
      seen.add(num);
      nums.push(num);
    }
  }
  return nums;
}

/**
 * Renders text with inline tappable highlights for ERG guide references (e.g. "VODNIK 169").
 */
function LinkedGuideText({
  text,
  style,
  linkColor,
  language = "sl",
  onPressGuide,
}: {
  text: string;
  style: TextStyle | TextStyle[];
  linkColor: string;
  language?: ContentLanguage;
  onPressGuide?: (guideNumber: number) => void;
}) {
  if (!onPressGuide) {
    return <Text style={style}>{text}</Text>;
  }

  const parts: React.ReactNode[] = [];
  const re = new RegExp(GUIDE_REF_REGEX.source, "gi");
  let lastIdx = 0;
  let match: RegExpExecArray | null;
  let partKey = 0;

  while ((match = re.exec(text)) !== null) {
    const start = match.index;
    const fullText = match[1];
    const guideNum = Number(match[2]);

    if (start > lastIdx) {
      parts.push(text.slice(lastIdx, start));
    }

    parts.push(
      <Text
        key={`gref-${partKey++}`}
        onPress={() => onPressGuide(guideNum)}
        style={[
          styles.inlineGuideLink,
          { color: linkColor },
        ]}
        accessibilityRole="button"
        accessibilityLabel={
          language === "en"
            ? `Open ERG guide ${guideNum}`
            : `Odpri ERG vodnik ${guideNum}`
        }
      >
        {fullText}
      </Text>
    );

    lastIdx = start + fullText.length;
  }

  if (parts.length === 0) {
    return <Text style={style}>{text}</Text>;
  }

  if (lastIdx < text.length) {
    parts.push(text.slice(lastIdx));
  }

  return <Text style={style}>{parts}</Text>;
}

/**
 * Renders an ERG Orange Guide section with high-contrast callout boxes (POZOR/OPOMBA),
 * clear bold subheadings, hanging-indent bullets, and tappable cross-guide links/buttons.
 */
export function GuideSectionCard({
  title,
  accentColor,
  icon,
  content,
  language = "sl",
  onPressGuide,
}: GuideSectionCardProps) {
  const { palette } = useTheme();
  const lines = content
    .split("\n")
    .map((ln) => ln.trim())
    .filter((ln) => ln.length > 0);

  const referencedGuides = useMemo(
    () => (onPressGuide ? extractReferencedGuideNumbers(content) : []),
    [content, onPressGuide]
  );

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
                <LinkedGuideText
                  text={line}
                  style={[styles.calloutText, { color: palette.warningText }]}
                  linkColor={palette.accent}
                  language={language}
                  onPressGuide={onPressGuide}
                />
              </View>
            );
          }

          if (line.startsWith("•")) {
            const textBody = line.slice(1).trim();
            return (
              <View key={idx} style={styles.bulletRow}>
                <Text style={[styles.bulletDot, { color: headerTint }]}>•</Text>
                <LinkedGuideText
                  text={textBody}
                  style={[styles.bulletText, { color: palette.textPrimary }]}
                  linkColor={palette.accent}
                  language={language}
                  onPressGuide={onPressGuide}
                />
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
            <LinkedGuideText
              key={idx}
              text={line}
              style={[styles.paragraph, { color: palette.textPrimary }]}
              linkColor={palette.accent}
              language={language}
              onPressGuide={onPressGuide}
            />
          );
        })}

        {/* Glove-friendly quick-open buttons for any ERG guides referenced in this section */}
        {onPressGuide && referencedGuides.length > 0 && (
          <View style={[styles.refButtonsWrap, { borderTopColor: palette.border }]}>
            <Text style={[styles.refLabel, { color: palette.textMuted }]}>
              {language === "en"
                ? "REFERENCED ERG GUIDES (TAP TO VIEW):"
                : "POVEZANI ERG VODNIKI (TAPNI ZA OGLED):"}
            </Text>
            <View style={styles.refButtonRow}>
              {referencedGuides.map((gnum) => (
                <Pressable
                  key={gnum}
                  onPress={() => onPressGuide(gnum)}
                  style={({ pressed }) => [
                    styles.refButton,
                    {
                      backgroundColor: pressed
                        ? palette.adrOrangeDark
                        : palette.adrOrange,
                      borderColor: palette.adrPlateBorder,
                    },
                  ]}
                  accessibilityRole="button"
                  accessibilityLabel={
                    language === "en"
                      ? `Open referenced ERG guide ${gnum}`
                      : `Odpri povezani ERG vodnik ${gnum}`
                  }
                >
                  <BookOpen size={16} color={palette.adrPlateText} strokeWidth={2.5} />
                  <Text
                    style={[styles.refButtonText, { color: palette.adrPlateText }]}
                  >
                    {language === "en" ? `GUIDE ${gnum}` : `VODNIK ${gnum}`}
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>
        )}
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
  inlineGuideLink: {
    fontWeight: "900",
    textDecorationLine: "underline",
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
  refButtonsWrap: {
    borderTopWidth: 1,
    paddingTop: 10,
    marginTop: 4,
    gap: 8,
  },
  refLabel: {
    fontSize: 10,
    fontWeight: "900",
    letterSpacing: 0.7,
  },
  refButtonRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  refButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    minHeight: 44,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 9,
    borderWidth: 2,
  },
  refButtonText: {
    fontSize: 14,
    fontWeight: "900",
    letterSpacing: 0.4,
  },
});
