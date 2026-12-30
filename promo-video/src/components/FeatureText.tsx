import React from "react";
import { interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { COLORS, FONTS } from "../theme";

interface FeatureTextProps {
  badge: string;
  title: string;
  subtitle: string;
  bullets: string[];
  accentColor?: string;
  isLight?: boolean;
  startDelay?: number;
}

export const FeatureText: React.FC<FeatureTextProps> = ({
  badge,
  title,
  subtitle,
  bullets,
  accentColor = COLORS.orange,
  isLight = false,
  startDelay = 4,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const badgeSpring = spring({
    frame: Math.max(0, frame - startDelay),
    fps,
    config: { damping: 16, stiffness: 140 },
  });
  const titleSpring = spring({
    frame: Math.max(0, frame - (startDelay + 5)),
    fps,
    config: { damping: 17, stiffness: 120 },
  });
  const subSpring = spring({
    frame: Math.max(0, frame - (startDelay + 11)),
    fps,
    config: { damping: 18, stiffness: 120 },
  });

  const textPrimary = isLight ? COLORS.lightText : COLORS.textPrimary;
  const textSecondary = isLight ? COLORS.lightMuted : COLORS.textSecondary;
  const cardBg = isLight ? "rgba(255,255,255,0.85)" : "rgba(26,36,51,0.72)";
  const cardBorder = isLight ? "rgba(15,23,42,0.12)" : "rgba(59,80,107,0.55)";

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        fontFamily: FONTS.sans,
        maxWidth: 820,
      }}
    >
      {/* Badge */}
      <div
        style={{
          alignSelf: "flex-start",
          display: "inline-flex",
          alignItems: "center",
          gap: 10,
          padding: "10px 20px",
          borderRadius: 999,
          backgroundColor: `${accentColor}20`,
          border: `1.5px solid ${accentColor}88`,
          color: isLight && accentColor === COLORS.orange ? "#C2410C" : accentColor,
          fontSize: 18,
          fontWeight: 800,
          letterSpacing: 1.6,
          textTransform: "uppercase",
          opacity: badgeSpring,
          transform: `translateY(${interpolate(badgeSpring, [0, 1], [18, 0])}px)`,
        }}
      >
        <span
          style={{
            width: 9,
            height: 9,
            borderRadius: "50%",
            backgroundColor: accentColor,
            boxShadow: `0 0 12px ${accentColor}`,
          }}
        />
        {badge}
      </div>

      {/* Main Title */}
      <h1
        style={{
          margin: "24px 0 0 0",
          fontSize: 64,
          fontWeight: 900,
          lineHeight: 1.08,
          letterSpacing: -1.4,
          color: textPrimary,
          opacity: titleSpring,
          transform: `translateY(${interpolate(titleSpring, [0, 1], [28, 0])}px)`,
        }}
      >
        {title}
      </h1>

      {/* Subtitle */}
      <p
        style={{
          margin: "20px 0 0 0",
          fontSize: 27,
          fontWeight: 500,
          lineHeight: 1.42,
          color: textSecondary,
          opacity: subSpring,
          transform: `translateY(${interpolate(subSpring, [0, 1], [22, 0])}px)`,
        }}
      >
        {subtitle}
      </p>

      {/* Bullet cards */}
      <div
        style={{
          marginTop: 34,
          display: "flex",
          flexDirection: "column",
          gap: 16,
        }}
      >
        {bullets.map((item, idx) => {
          const itemSpring = spring({
            frame: Math.max(0, frame - (startDelay + 18 + idx * 9)),
            fps,
            config: { damping: 16, stiffness: 125 },
          });
          return (
            <div
              key={item}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 18,
                padding: "16px 22px",
                borderRadius: 16,
                backgroundColor: cardBg,
                border: `1.5px solid ${cardBorder}`,
                boxShadow: isLight
                  ? "0 8px 24px rgba(15, 23, 42, 0.06)"
                  : "0 10px 26px rgba(0, 0, 0, 0.28)",
                opacity: itemSpring,
                transform: `translateX(${interpolate(itemSpring, [0, 1], [-28, 0])}px)`,
              }}
            >
              <div
                style={{
                  width: 34,
                  height: 34,
                  borderRadius: 10,
                  backgroundColor: `${accentColor}24`,
                  border: `1.5px solid ${accentColor}88`,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  flexShrink: 0,
                  color: accentColor,
                  fontSize: 20,
                  fontWeight: 900,
                }}
              >
                ✓
              </div>
              <span
                style={{
                  fontSize: 23,
                  fontWeight: 600,
                  color: textPrimary,
                  lineHeight: 1.3,
                }}
              >
                {item}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
};
