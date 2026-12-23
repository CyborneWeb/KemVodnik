import React, { useEffect, useMemo, useRef } from "react";
import { Animated, Easing, StyleSheet, Text, View } from "react-native";
import Svg, { Line, Path } from "react-native-svg";
import { ArrowUp } from "lucide-react-native";
import type { ContentLanguage } from "../types/models";
import {
  computeWindAnimationDurationMs,
  formatWindSpeedShort,
  normalizeAngleDeg,
  type WindSource,
} from "../utils/windDirection";

interface WindFlowOverlayProps {
  spillX: number;
  spillY: number;
  downwindDeg: number;
  flowSpanPx: number;
  windSpeedMs: number | null;
  windSource: WindSource;
  compassActive: boolean;
  active: boolean;
}

interface StreamParticleSpec {
  id: string;
  kind: "chevron" | "streak";
  angleOffsetDeg: number;
  phase: number;
  maxDistRatio: number;
}

const STREAM_PARTICLES: readonly StreamParticleSpec[] = [
  // Centerline bold plume chevrons (staggered evenly for continuous flow)
  { id: "c-0", kind: "chevron", angleOffsetDeg: 0, phase: 0.0, maxDistRatio: 0.94 },
  { id: "c-1", kind: "chevron", angleOffsetDeg: 0, phase: 0.333, maxDistRatio: 0.94 },
  { id: "c-2", kind: "chevron", angleOffsetDeg: 0, phase: 0.666, maxDistRatio: 0.94 },
  // Left & right flank wind streamlines inside the ±30° downwind plume cone
  { id: "l-0", kind: "streak", angleOffsetDeg: -17, phase: 0.16, maxDistRatio: 0.9 },
  { id: "l-1", kind: "streak", angleOffsetDeg: -17, phase: 0.66, maxDistRatio: 0.9 },
  { id: "r-0", kind: "streak", angleOffsetDeg: 17, phase: 0.42, maxDistRatio: 0.9 },
  { id: "r-1", kind: "streak", angleOffsetDeg: 17, phase: 0.92, maxDistRatio: 0.9 },
];

/**
 * GPU-accelerated (useNativeDriver: true) animated wind-flow overlay rendered over
 * the satellite zone sketch whenever a wind direction is active (auto weather wind,
 * live compass aiming, or manual wind selection).
 *
 * Uses a single rotated container anchored on `(spillX, spillY)` so local `-Y`
 * always aligns with `downwindDeg` without re-rendering the map tiles or SVG layer.
 */
export function WindFlowOverlay({
  spillX,
  spillY,
  downwindDeg,
  flowSpanPx,
  windSpeedMs,
  windSource,
  compassActive,
  active,
}: WindFlowOverlayProps) {
  const animValues = useRef(
    STREAM_PARTICLES.map((p) => new Animated.Value(p.phase))
  ).current;

  const durationMs = useMemo(
    () => computeWindAnimationDurationMs(windSpeedMs),
    [windSpeedMs]
  );

  useEffect(() => {
    if (!active) {
      animValues.forEach((v, idx) => {
        v.stopAnimation();
        v.setValue(STREAM_PARTICLES[idx].phase);
      });
      return;
    }

    const running = animValues.map((val, idx) => {
      const startPhase = STREAM_PARTICLES[idx].phase;
      val.setValue(startPhase);
      const firstLegMs = Math.max(
        16,
        Math.round((1 - startPhase) * durationMs)
      );

      const composite = Animated.sequence([
        Animated.timing(val, {
          toValue: 1,
          duration: firstLegMs,
          easing: Easing.linear,
          useNativeDriver: true,
        }),
        Animated.loop(
          Animated.sequence([
            Animated.timing(val, {
              toValue: 0,
              duration: 0,
              useNativeDriver: true,
            }),
            Animated.timing(val, {
              toValue: 1,
              duration: durationMs,
              easing: Easing.linear,
              useNativeDriver: true,
            }),
          ])
        ),
      ]);
      composite.start();
      return composite;
    });

    return () => {
      running.forEach((anim) => anim.stop());
    };
  }, [active, durationMs, animValues]);

  if (!active || flowSpanPx < 36) return null;

  const normalizedDeg = normalizeAngleDeg(downwindDeg);
  const clampedSpan = Math.max(64, Math.min(flowSpanPx, 360));
  const boxSize = Math.ceil(clampedSpan * 2 + 72);
  const half = boxSize / 2;
  const startDist = Math.min(20, clampedSpan * 0.14);

  const isLiveAuto = windSource === "weather" || compassActive;
  const primaryStroke = isLiveAuto ? "#FFFBEB" : "#FFE8CC";
  const haloStroke = isLiveAuto ? "#FF8200" : "#7C2D12";
  const chevronPeakOpacity = isLiveAuto ? 0.96 : 0.86;
  const streakPeakOpacity = isLiveAuto ? 0.82 : 0.68;

  return (
    <View
      pointerEvents="none"
      style={[
        styles.overlayRoot,
        {
          left: spillX - half,
          top: spillY - half,
          width: boxSize,
          height: boxSize,
          transform: [{ rotate: `${normalizedDeg}deg` }],
        },
      ]}
    >
      {STREAM_PARTICLES.map((particle, idx) => {
        const val = animValues[idx];
        const endDist = clampedSpan * particle.maxDistRatio;

        const translateY = val.interpolate({
          inputRange: [0, 1],
          outputRange: [-startDist, -endDist],
        });

        const opacity = val.interpolate({
          inputRange: [0, 0.14, 0.72, 1],
          outputRange: [
            0,
            particle.kind === "chevron" ? chevronPeakOpacity : streakPeakOpacity,
            particle.kind === "chevron"
              ? chevronPeakOpacity * 0.84
              : streakPeakOpacity * 0.78,
            0,
          ],
        });

        const scale =
          particle.kind === "chevron"
            ? val.interpolate({
                inputRange: [0, 0.5, 1],
                outputRange: [0.68, 1.02, 1.32],
              })
            : val.interpolate({
                inputRange: [0, 0.5, 1],
                outputRange: [0.78, 1.0, 1.12],
              });

        const spriteWidth = particle.kind === "chevron" ? 36 : 16;
        const spriteHeight = particle.kind === "chevron" ? 22 : 34;

        return (
          <View
            key={particle.id}
            style={[
              styles.rayPivot,
              {
                width: boxSize,
                height: boxSize,
                transform: [{ rotate: `${particle.angleOffsetDeg}deg` }],
              },
            ]}
          >
            <Animated.View
              style={[
                styles.particleAnchor,
                {
                  left: half - spriteWidth / 2,
                  top: half - spriteHeight / 2,
                  width: spriteWidth,
                  height: spriteHeight,
                  opacity,
                  transform: [{ translateY }, { scale }],
                },
              ]}
            >
              {particle.kind === "chevron" ? (
                <Svg width={spriteWidth} height={spriteHeight} viewBox="0 0 36 22">
                  <Path
                    d="M 5 16 L 18 5 L 31 16"
                    fill="none"
                    stroke={haloStroke}
                    strokeOpacity={0.85}
                    strokeWidth={6.2}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  <Path
                    d="M 5 16 L 18 5 L 31 16"
                    fill="none"
                    stroke={primaryStroke}
                    strokeWidth={2.9}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </Svg>
              ) : (
                <Svg width={spriteWidth} height={spriteHeight} viewBox="0 0 16 34">
                  <Line
                    x1={8}
                    y1={30}
                    x2={8}
                    y2={6}
                    stroke={haloStroke}
                    strokeOpacity={0.7}
                    strokeWidth={4.4}
                    strokeLinecap="round"
                  />
                  <Path
                    d="M 3.5 11.5 L 8 5.5 L 12.5 11.5"
                    fill="none"
                    stroke={haloStroke}
                    strokeOpacity={0.78}
                    strokeWidth={4.2}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  <Line
                    x1={8}
                    y1={30}
                    x2={8}
                    y2={6}
                    stroke={primaryStroke}
                    strokeWidth={2}
                    strokeLinecap="round"
                  />
                  <Path
                    d="M 3.5 11.5 L 8 5.5 L 12.5 11.5"
                    fill="none"
                    stroke={primaryStroke}
                    strokeWidth={2}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </Svg>
              )}
            </Animated.View>
          </View>
        );
      })}
    </View>
  );
}

interface WindDirectionBadgeProps {
  downwindDeg: number;
  cardinal: string;
  windSpeedMs: number | null;
  windSource: WindSource;
  compassActive: boolean;
  language: ContentLanguage;
  animatePulse: boolean;
  borderColor: string;
}

/**
 * Compact top-right map HUD pill showing the active downwind direction arrow,
 * azimuth degrees, optional live weather speed, and a subtle pulsing status dot
 * when live auto-wind or live compass is active.
 */
export function WindDirectionBadge({
  downwindDeg,
  cardinal,
  windSpeedMs,
  windSource,
  compassActive,
  language,
  animatePulse,
  borderColor,
}: WindDirectionBadgeProps) {
  const pulseAnim = useRef(new Animated.Value(1)).current;
  const isLive = windSource === "weather" || compassActive;

  useEffect(() => {
    if (!isLive || !animatePulse) {
      pulseAnim.stopAnimation();
      pulseAnim.setValue(1);
      return;
    }

    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 0.28,
          duration: 750,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnim, {
          toValue: 1,
          duration: 750,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [isLive, animatePulse, pulseAnim]);

  const normalizedDeg = Math.round(normalizeAngleDeg(downwindDeg)) % 360;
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
        <Animated.View
          style={[
            styles.liveDot,
            {
              backgroundColor: compassActive ? "#38BDF8" : "#22C55E",
              opacity: pulseAnim,
            },
          ]}
        />
      )}
      <View
        style={{
          transform: [{ rotate: `${normalizedDeg}deg` }],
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
  overlayRoot: {
    position: "absolute",
  },
  rayPivot: {
    position: "absolute",
    top: 0,
    left: 0,
  },
  particleAnchor: {
    position: "absolute",
    alignItems: "center",
    justifyContent: "center",
  },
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
