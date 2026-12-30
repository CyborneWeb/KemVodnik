import React from "react";
import { AbsoluteFill, interpolate, useCurrentFrame } from "remotion";
import { COLORS } from "../theme";

interface BackgroundProps {
  accentX?: number;
  accentY?: number;
  accentColor?: string;
  lightMix?: number; // 0 = dark, 1 = light
}

export const Background: React.FC<BackgroundProps> = ({
  accentX = 72,
  accentY = 48,
  accentColor = COLORS.orange,
  lightMix = 0,
}) => {
  const frame = useCurrentFrame();
  const driftX = Math.sin(frame * 0.015) * 2.5;
  const driftY = Math.cos(frame * 0.012) * 2.0;

  return (
    <AbsoluteFill
      style={{
        backgroundColor: COLORS.bgDeep,
        overflow: "hidden",
      }}
    >
      {/* Subtle tactical grid */}
      <div
        style={{
          position: "absolute",
          inset: -40,
          backgroundImage: `
            linear-gradient(rgba(148, 163, 184, 0.055) 1px, transparent 1px),
            linear-gradient(90deg, rgba(148, 163, 184, 0.055) 1px, transparent 1px)
          `,
          backgroundSize: "64px 64px",
          transform: `translate(${driftX * 3}px, ${driftY * 3}px)`,
        }}
      />

      {/* Primary radial atmosphere */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          background: `radial-gradient(circle at ${accentX + driftX}% ${accentY + driftY}%, ${accentColor}26 0%, ${accentColor}0A 32%, transparent 65%)`,
        }}
      />

      {/* Secondary cool slate glow */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          background: `radial-gradient(circle at ${100 - accentX}% ${100 - accentY}%, rgba(56, 189, 248, 0.10) 0%, transparent 55%)`,
        }}
      />

      {/* Top subtle hazard accent line */}
      <div
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          right: 0,
          height: 4,
          background: `linear-gradient(90deg, transparent 0%, ${COLORS.orange} 35%, ${COLORS.orangeBright} 50%, ${COLORS.orange} 65%, transparent 100%)`,
          opacity: 0.85,
        }}
      />

      {/* Optional daylight overlay for Night->Day transition */}
      {lightMix > 0.001 && (
        <div
          style={{
            position: "absolute",
            inset: 0,
            opacity: interpolate(lightMix, [0, 1], [0, 1]),
            background:
              "radial-gradient(circle at 70% 45%, #FFF7ED 0%, #F8FAFC 52%, #E2E8F0 100%)",
          }}
        />
      )}
    </AbsoluteFill>
  );
};
