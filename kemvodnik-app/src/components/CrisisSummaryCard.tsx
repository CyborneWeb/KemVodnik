import React, { useMemo, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import {
  AlertTriangle,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Flame,
  Shield,
  Wind,
  Zap,
} from "lucide-react-native";
import { useAppPreferences } from "../preferences/AppPreferencesContext";
import { useTheme } from "../theme/ThemeContext";
import type { ThemePalette } from "../theme/colors";
import type { ContentLanguage, SubstanceDetail } from "../types/models";
import {
  type CrisisSeverity,
  type CrisisSummaryTile,
  type CrisisTargetTab,
  type CrisisTileKey,
  buildCrisisSummary,
} from "../utils/crisisSummary";
import type { TihSelection } from "../utils/zoneCalculator";

interface CrisisSummaryCardProps {
  detail: SubstanceDetail;
  tihSelection?: TihSelection;
  language?: ContentLanguage;
  initialCollapsed?: boolean;
  onSelectTile?: (targetTab: CrisisTargetTab, tileKey: CrisisTileKey) => void;
}

interface TileColors {
  bg: string;
  border: string;
  accent: string;
  badgeBg: string;
  badgeText: string;
}

function getTileColors(
  severity: CrisisSeverity,
  palette: ThemePalette
): TileColors {
  switch (severity) {
    case "danger":
      return {
        bg: palette.dangerBg,
        border: palette.dangerBorder,
        accent: palette.dangerText,
        badgeBg: palette.dangerSolid,
        badgeText: "#FFFFFF",
      };
    case "warning":
      return {
        bg: palette.warningBg,
        border: palette.warningBorder,
        accent: palette.warningText,
        badgeBg: palette.warningSolid,
        badgeText: "#FFFFFF",
      };
    case "tih":
      return {
        bg: palette.tihGreenBg,
        border: palette.tihGreenBorder,
        accent: palette.tihGreenText,
        badgeBg: palette.tihGreenSolid,
        badgeText: "#FFFFFF",
      };
    case "info":
    default:
      return {
        bg: palette.infoBg,
        border: palette.infoBorder,
        accent: palette.infoText,
        badgeBg: palette.infoBorder,
        badgeText: palette.mode === "dark" ? "#090D12" : "#FFFFFF",
      };
  }
}

function renderTileIcon(key: CrisisTileKey, color: string) {
  switch (key) {
    case "extinguishing":
      return <Flame size={15} color={color} strokeWidth={2.6} />;
    case "ppe":
      return <Shield size={15} color={color} strokeWidth={2.6} />;
    case "isolation":
      return <Wind size={15} color={color} strokeWidth={2.6} />;
    case "hazard":
      return <AlertTriangle size={15} color={color} strokeWidth={2.6} />;
  }
}

/**
 * 30-second high-contrast Crisis Summary card for the Incident Commander.
 * Displays 4 tappable operational tiles (Firefighting, PPE, Isolation, Key Hazard)
 * in a compact 2×2 grid with a glove-friendly collapse/expand toggle.
 */
export function CrisisSummaryCard({
  detail,
  tihSelection,
  language,
  initialCollapsed = false,
  onSelectTile,
}: CrisisSummaryCardProps) {
  const { palette } = useTheme();
  const { language: appLanguage } = useAppPreferences();
  const activeLanguage: ContentLanguage = language ?? appLanguage;
  const isEn = activeLanguage === "en";

  const [collapsed, setCollapsed] = useState(initialCollapsed);

  const summary = useMemo(
    () =>
      buildCrisisSummary(detail, {
        language: activeLanguage,
        tihSelection,
      }),
    [detail, activeLanguage, tihSelection]
  );

  const [extinguishingTile, ppeTile, isolationTile, hazardTile] = summary.tiles;
  const hasCriticalDanger = summary.tiles.some((t) => t.severity === "danger");

  const renderTile = (tile: CrisisSummaryTile) => {
    const colors = getTileColors(tile.severity, palette);
    const isIsolation = tile.key === "isolation";

    return (
      <Pressable
        key={tile.key}
        onPress={() => onSelectTile?.(tile.targetTab, tile.key)}
        style={({ pressed }) => [
          styles.tile,
          {
            backgroundColor: colors.bg,
            borderColor: colors.border,
            opacity: pressed ? 0.82 : 1,
          },
        ]}
        accessibilityRole="button"
        accessibilityLabel={`${tile.label}: ${tile.headline}. ${tile.detail}`}
        accessibilityHint={summary.subtitle}
      >
        <View style={styles.tileHeaderRow}>
          <View style={styles.tileLabelWrap}>
            {renderTileIcon(tile.key, colors.accent)}
            <Text
              style={[styles.tileLabel, { color: colors.accent }]}
              numberOfLines={1}
            >
              {tile.label}
            </Text>
          </View>
          {tile.tag ? (
            <View
              style={[
                styles.tileTag,
                { backgroundColor: colors.badgeBg },
              ]}
            >
              <Text
                style={[styles.tileTagText, { color: colors.badgeText }]}
                numberOfLines={1}
              >
                {tile.tag}
              </Text>
            </View>
          ) : null}
        </View>

        <Text
          style={[
            isIsolation ? styles.tileHeadlineLarge : styles.tileHeadline,
            { color: colors.accent },
          ]}
          numberOfLines={2}
        >
          {tile.headline}
        </Text>

        <View style={styles.tileFooterRow}>
          <Text
            style={[styles.tileDetail, { color: palette.textSecondary }]}
            numberOfLines={2}
          >
            {tile.detail}
          </Text>
          <ChevronRight
            size={13}
            color={colors.accent}
            strokeWidth={2.5}
            style={styles.tileChevron}
          />
        </View>
      </Pressable>
    );
  };

  const toggleLabel = collapsed
    ? isEn
      ? "Show"
      : "Prikaži"
    : isEn
      ? "Hide"
      : "Skrij";

  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: palette.surface,
          borderColor: hasCriticalDanger
            ? palette.dangerBorder
            : palette.borderStrong,
        },
      ]}
    >
      {/* Glove-friendly collapsible header bar */}
      <Pressable
        onPress={() => setCollapsed((prev) => !prev)}
        style={({ pressed }) => [
          styles.headerBar,
          {
            backgroundColor: pressed
              ? palette.surfacePressed
              : palette.surfaceElevated,
            borderBottomWidth: collapsed ? 0 : 1,
            borderBottomColor: palette.border,
          },
        ]}
        accessibilityRole="button"
        accessibilityState={{ expanded: !collapsed }}
        accessibilityLabel={`${summary.title} – ${toggleLabel}`}
      >
        <View style={styles.headerTitleGroup}>
          <Zap
            size={16}
            color={hasCriticalDanger ? palette.dangerBorder : palette.accent}
            strokeWidth={2.6}
          />
          <View style={styles.headerTitleTextWrap}>
            <Text
              style={[styles.headerTitle, { color: palette.textPrimary }]}
              numberOfLines={1}
            >
              {summary.title}
            </Text>
            {collapsed && (
              <Text
                style={[styles.collapsedPreview, { color: palette.textMuted }]}
                numberOfLines={1}
              >
                {extinguishingTile.headline} · {isolationTile.headline}
              </Text>
            )}
          </View>
        </View>

        <View
          style={[
            styles.togglePill,
            {
              backgroundColor: palette.surface,
              borderColor: palette.borderStrong,
            },
          ]}
        >
          <Text style={[styles.toggleText, { color: palette.textPrimary }]}>
            {toggleLabel}
          </Text>
          {collapsed ? (
            <ChevronDown
              size={14}
              color={palette.textPrimary}
              strokeWidth={2.6}
            />
          ) : (
            <ChevronUp
              size={14}
              color={palette.textPrimary}
              strokeWidth={2.6}
            />
          )}
        </View>
      </Pressable>

      {/* 2x2 high-contrast operational tile grid */}
      {!collapsed && (
        <View style={styles.gridWrap}>
          <View style={styles.gridRow}>
            {renderTile(extinguishingTile)}
            {renderTile(ppeTile)}
          </View>
          <View style={styles.gridRow}>
            {renderTile(isolationTile)}
            {renderTile(hazardTile)}
          </View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 14,
    borderWidth: 1.5,
    overflow: "hidden",
  },
  headerBar: {
    minHeight: 44,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 12,
    paddingVertical: 9,
    gap: 8,
  },
  headerTitleGroup: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
  },
  headerTitleTextWrap: {
    flex: 1,
    gap: 1,
  },
  headerTitle: {
    fontSize: 12,
    fontWeight: "900",
    letterSpacing: 0.6,
  },
  collapsedPreview: {
    fontSize: 11,
    fontWeight: "700",
  },
  togglePill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 8,
    borderWidth: 1,
    flexShrink: 0,
  },
  toggleText: {
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 0.2,
  },
  gridWrap: {
    padding: 10,
    gap: 8,
  },
  gridRow: {
    flexDirection: "row",
    gap: 8,
  },
  tile: {
    flex: 1,
    borderRadius: 10,
    borderWidth: 1.5,
    paddingHorizontal: 10,
    paddingVertical: 9,
    justifyContent: "space-between",
    gap: 6,
    minHeight: 94,
  },
  tileHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 4,
  },
  tileLabelWrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    flexShrink: 1,
  },
  tileLabel: {
    fontSize: 10,
    fontWeight: "900",
    letterSpacing: 0.5,
    flexShrink: 1,
  },
  tileTag: {
    paddingHorizontal: 5,
    paddingVertical: 2,
    borderRadius: 4,
    flexShrink: 0,
  },
  tileTagText: {
    fontSize: 9,
    fontWeight: "900",
    letterSpacing: 0.4,
  },
  tileHeadline: {
    fontSize: 13.5,
    fontWeight: "900",
    lineHeight: 17,
    letterSpacing: 0.1,
  },
  tileHeadlineLarge: {
    fontSize: 20,
    fontWeight: "900",
    lineHeight: 24,
    letterSpacing: 0.2,
  },
  tileFooterRow: {
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "space-between",
    gap: 4,
  },
  tileDetail: {
    flex: 1,
    fontSize: 11,
    fontWeight: "600",
    lineHeight: 14.5,
  },
  tileChevron: {
    flexShrink: 0,
    marginBottom: 1,
  },
});
