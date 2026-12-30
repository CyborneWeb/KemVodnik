import React from "react";
import { AbsoluteFill, Img, interpolate, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { COLORS, FONTS } from "../theme";

interface ChromeOverlayProps {
  sceneIndex: number;
  totalScenes: number;
  sceneLabel: string;
  showBrand?: boolean;
  isLight?: boolean;
}

export const ChromeOverlay: React.FC<ChromeOverlayProps> = ({
  sceneIndex,
  totalScenes,
  sceneLabel,
  showBrand = true,
  isLight = false,
}) => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const progress = interpolate(frame, [0, durationInFrames], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  const textColor = isLight ? COLORS.lightText : COLORS.textPrimary;
  const mutedColor = isLight ? COLORS.lightMuted : COLORS.textMuted;
  const pillBg = isLight ? "rgba(255,255,255,0.82)" : "rgba(18,25,35,0.78)";
  const pillBorder = isLight ? "rgba(15,23,42,0.12)" : "rgba(59,80,107,0.5)";

  return (
    <AbsoluteFill style={{ pointerEvents: "none", fontFamily: FONTS.sans }}>
      {/* Top Bar */}
      {showBrand && (
        <div
          style={{
            position: "absolute",
            top: 34,
            left: 56,
            right: 56,
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 14,
              padding: "9px 18px 9px 10px",
              borderRadius: 16,
              backgroundColor: pillBg,
              border: `1px solid ${pillBorder}`,
            }}
          >
            <Img
              src={staticFile("assets/icon.png")}
              style={{
                width: 36,
                height: 36,
                borderRadius: 9,
              }}
            />
            <div style={{ display: "flex", flexDirection: "column" }}>
              <span
                style={{
                  fontSize: 20,
                  fontWeight: 900,
                  color: textColor,
                  letterSpacing: -0.3,
                  lineHeight: 1.05,
                }}
              >
                KemVodnik
              </span>
              <span
                style={{
                  fontSize: 12,
                  fontWeight: 700,
                  color: COLORS.orange,
                  letterSpacing: 1.1,
                }}
              >
                ADR 2025 · ERG 2024
              </span>
            </div>
          </div>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 12,
              padding: "10px 18px",
              borderRadius: 999,
              backgroundColor: pillBg,
              border: `1px solid ${pillBorder}`,
            }}
          >
            <span
              style={{
                fontFamily: FONTS.mono,
                fontSize: 15,
                fontWeight: 800,
                color: COLORS.orange,
              }}
            >
              0{sceneIndex + 1} / 0{totalScenes}
            </span>
            <span style={{ color: mutedColor, fontSize: 15 }}>·</span>
            <span
              style={{
                fontSize: 15,
                fontWeight: 700,
                color: textColor,
              }}
            >
              {sceneLabel}
            </span>
          </div>
        </div>
      )}

      {/* Bottom sleek segmented progress bar */}
      <div
        style={{
          position: "absolute",
          bottom: 24,
          left: 56,
          right: 56,
          display: "flex",
          gap: 8,
          alignItems: "center",
        }}
      >
        {Array.from({ length: totalScenes }).map((_, i) => {
          const fill = i < sceneIndex ? 1 : i === sceneIndex ? progress : 0;
          return (
            <div
              key={i}
              style={{
                flex: 1,
                height: 4,
                borderRadius: 999,
                backgroundColor: isLight
                  ? "rgba(15, 23, 42, 0.14)"
                  : "rgba(148, 163, 184, 0.22)",
                overflow: "hidden",
              }}
            >
              <div
                style={{
                  width: `${fill * 100}%`,
                  height: "100%",
                  borderRadius: 999,
                  backgroundColor: COLORS.orange,
                }}
              />
            </div>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};
