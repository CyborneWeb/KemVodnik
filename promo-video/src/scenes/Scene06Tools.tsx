import React from "react";
import {
  AbsoluteFill,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { Background } from "../components/Background";
import { PhoneMockup } from "../components/PhoneMockup";
import { ChromeOverlay } from "../components/ChromeOverlay";
import { COLORS, FONTS } from "../theme";

const TOOL_CARDS = [
  {
    src: "screenshots/tools-kemler-dark.jpg",
    tag: "KEMLER (HIN)",
    title: "Dekodirnik 98 kod za rokavice",
    accent: COLORS.orange,
    rotateY: 10,
  },
  {
    src: "screenshots/tools-placards-dark.jpg",
    tag: "ADR NALEPKE",
    title: "Vsi razredi 1–9 in predori",
    accent: COLORS.amber,
    rotateY: 0,
  },
  {
    src: "screenshots/tools-emergency-dark.jpg",
    tag: "NUJNE ŠTEVILKE",
    title: "Takojšen klic: 112, 113, UKC",
    accent: COLORS.red,
    rotateY: -10,
  },
];

export const Scene06Tools: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();

  const headerPop = spring({
    frame: Math.max(0, frame - 3),
    fps,
    config: { damping: 16, stiffness: 120 },
  });

  // Smooth frame-driven spotlight across each of the 3 tools as narrator names them
  const seg = durationInFrames / 3;
  const focusLevels = [0, 1, 2].map((i) => {
    const start = i * seg;
    const end = (i + 1) * seg;
    const rampIn = interpolate(frame, [start - 8, start + 10], [0, 1], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    });
    const rampOut =
      i === 2
        ? 1
        : interpolate(frame, [end - 8, end + 10], [1, 0], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          });
    return i === 0 ? rampOut : Math.min(rampIn, rampOut);
  });

  return (
    <AbsoluteFill style={{ fontFamily: FONTS.sans }}>
      <Background accentX={50} accentY={58} accentColor={COLORS.orange} />

      <div
        style={{
          position: "absolute",
          inset: "92px 84px 48px 84px",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
        }}
      >
        {/* Top Centered Header */}
        <div
          style={{
            textAlign: "center",
            opacity: headerPop,
            transform: `translateY(${interpolate(headerPop, [0, 1], [20, 0])}px)`,
          }}
        >
          <div
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 10,
              padding: "8px 18px",
              borderRadius: 999,
              backgroundColor: COLORS.orangeDim,
              border: `1.5px solid ${COLORS.orange}88`,
              color: COLORS.orange,
              fontSize: 16,
              fontWeight: 800,
              letterSpacing: 1.6,
              textTransform: "uppercase",
            }}
          >
            Terenska orodja · Pripravljeno za rokavice
          </div>
          <h1
            style={{
              margin: "14px 0 0 0",
              fontSize: 54,
              fontWeight: 900,
              letterSpacing: -1.2,
              color: COLORS.textPrimary,
            }}
          >
            Kemler, ADR nalepke in nujni klici
          </h1>
        </div>

        {/* 3-Phone Row */}
        <div
          style={{
            marginTop: 22,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: 84,
            width: "100%",
          }}
        >
          {TOOL_CARDS.map((card, i) => {
            const enter = spring({
              frame: Math.max(0, frame - (10 + i * 8)),
              fps,
              config: { damping: 16, stiffness: 110 },
            });
            const focus = focusLevels[i];
            const isActive = focus > 0.5;
            const scaleBoost = interpolate(focus, [0, 1], [0.94, 1.05]);
            const dimOpacity = interpolate(focus, [0, 1], [0.74, 1]);

            return (
              <div
                key={card.tag}
                style={{
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  opacity: enter * dimOpacity,
                  transform: `translateY(${interpolate(enter, [0, 1], [55, 0])}px) scale(${scaleBoost})`,
                }}
              >
                <PhoneMockup
                  src={card.src}
                  width={266}
                  rotateY={card.rotateY}
                  rotateX={2}
                  floatAmp={isActive ? 6 : 3}
                  glowColor={isActive ? card.accent : "#334155"}
                />

                <div
                  style={{
                    marginTop: 16,
                    padding: "10px 18px",
                    borderRadius: 14,
                    backgroundColor: isActive
                      ? `${card.accent}24`
                      : "rgba(18, 25, 35, 0.85)",
                    border: `1.5px solid ${isActive ? card.accent : COLORS.border}`,
                    textAlign: "center",
                    minWidth: 276,
                  }}
                >
                  <div
                    style={{
                      fontFamily: FONTS.mono,
                      fontSize: 13,
                      fontWeight: 800,
                      color: card.accent,
                      letterSpacing: 1.3,
                    }}
                  >
                    {card.tag}
                  </div>
                  <div
                    style={{
                      marginTop: 3,
                      fontSize: 18,
                      fontWeight: 800,
                      color: COLORS.textPrimary,
                    }}
                  >
                    {card.title}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <ChromeOverlay
        sceneIndex={5}
        totalScenes={8}
        sceneLabel="Terenska orodja"
      />
    </AbsoluteFill>
  );
};
