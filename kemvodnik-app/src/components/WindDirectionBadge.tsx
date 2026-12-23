import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { ArrowUp } from "lucide-react-native";
import type { ContentLanguage } from "../types/models";
import {
  formatWindSpeedShort,
  normalizeAngleDeg,
  type WindSource,
} from "../utils/windDirection";

interface WindDirectionBadgeProps {
  downwindDeg: number;
  cardinal: string;
  windSpeedMs: number | null;
  windSource: WindSource;
  compassActive: boolean;
  language: ContentLanguage;
  borderColor: string;
  mapRotationDeg?: number;
}

/**
 * Compact top-right map HUD pill showing the active downwind direction arrow,
 * cardinal & azimuth degrees, and optional live weather wind speed.
 */
export function WindDirectionBadge({
  downwindDeg,
  cardinal,
  windSpeedMs,
  windSource,
  compassActive,
  language,
  borderColor,
  mapRotationDeg = 0,
}: WindDirectionBadgeProps) {
  const isLive = windSource === "weather" || compassActive;
  const normalizedDeg = Math.round(normalizeAngleDeg(downwindDeg)) % 360;
  const visualArrowDeg = normalizeAngleDeg(normalizedDeg - mapRotationDeg);
  const speedPart =
    windSource === "weather" && windSpeedMs !== null
      ? ` · ${formatWindSpeedShort(windSpeedMs, language)}`
      : "";

  return (
    <View
      style={[
        styles.windBadge,
        {
          borderColor: isLive ? "#FF8200" : borderColor,
        },
      ]}
      pointerEvents="none"
    >
      {isLive && (
        <View
          style={[
            styles.liveDot,
            {
              backgroundColor: compassActive ? "#38BDF8" : "#22C55E",
            },
          ]}
        />
      )}
      <View
        style={{
          transform: [{ rotate: `${visualArrowDeg}deg` }],
        }}
      >
        <ArrowUp size={13} color="#FF9F1C" strokeWidth={3} />
      </View>
      <Text style={styles.windBadgeText}>
        {`${cardinal} ${normalizedDeg}°${speedPart}`}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  windBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: "rgba(9, 13, 18, 0.86)",
    borderRadius: 8,
    borderWidth: 1.2,
    paddingHorizontal: 8,
    paddingVertical: 5,
  },
  liveDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  windBadgeText: {
    color: "#F8FAFC",
    fontSize: 11,
    fontWeight: "900",
    letterSpacing: 0.2,
  },
});
