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
import { FeatureText } from "../components/FeatureText";
import { ChromeOverlay } from "../components/ChromeOverlay";
import { COLORS, FONTS } from "../theme";

export const Scene04ProtectionActions: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();

  const enter = spring({
    frame: Math.max(0, frame - 4),
    fps,
    config: { damping: 16, stiffness: 110 },
  });

  // Shift focus from Protection phone to Actions phone halfway through
  const mid = Math.round(durationInFrames * 0.5);
  const focusShift = interpolate(frame, [mid - 10, mid + 18], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  const leftScale = interpolate(focusShift, [0, 1], [1.02, 0.88]);
  const rightScale = interpolate(focusShift, [0, 1], [0.88, 1.02]);
  const leftOpacity = interpolate(focusShift, [0, 1], [1, 0.72]);
  const rightOpacity = interpolate(focusShift, [0, 1], [0.72, 1]);

  return (
    <AbsoluteFill style={{ fontFamily: FONTS.sans }}>
      <Background accentX={72} accentY={48} accentColor={COLORS.amber} />

      <div
        style={{
          position: "absolute",
          inset: "80px 80px 50px 96px",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 48,
        }}
      >
        <div style={{ display: "flex", flexDirection: "column", maxWidth: 790 }}>
          <FeatureText
            badge="Zavihek 2 & 3 · Zaščita in ukrepi"
            title="OVO, evakuacija in gašenje"
            subtitle="Zahtevana osebna varovalna oprema, metrične razdalje in konkretni operativni postopki."
            accentColor={COLORS.amber}
            bullets={[
              "Izključno metrične enote (m, km) in 537 TIH zapisov Zelene tabele",
              "Jasna priporočila za IDA, gasilsko ali kemično zaščitno obleko",
              "Gašenje požara, razlitje in prva pomoč z okviri POZOR",
            ]}
          />

          {/* Compact Metric Distance Strip */}
          <div
            style={{
              marginTop: 26,
              display: "flex",
              gap: 14,
              opacity: enter,
            }}
          >
            {[
              { label: "Izolacija", val: "50 m", col: COLORS.red },
              { label: "Večje razlitje", val: "300 m", col: COLORS.orange },
              { label: "Požar cisterne", val: "800 m", col: COLORS.amber },
            ].map((m) => (
              <div
                key={m.label}
                style={{
                  flex: 1,
                  padding: "12px 16px",
                  borderRadius: 14,
                  backgroundColor: "rgba(18,25,35,0.85)",
                  border: `1.5px solid ${m.col}77`,
                }}
              >
                <div
                  style={{
                    fontSize: 13,
                    fontWeight: 700,
                    color: COLORS.textMuted,
                    textTransform: "uppercase",
                    letterSpacing: 1,
                  }}
                >
                  {m.label}
                </div>
                <div
                  style={{
                    marginTop: 3,
                    fontFamily: FONTS.mono,
                    fontSize: 28,
                    fontWeight: 900,
                    color: m.col,
                  }}
                >
                  {m.val}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Right: Dual phones showcasing Protection + Actions */}
        <div
          style={{
            position: "relative",
            width: 680,
            height: 820,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            opacity: enter,
          }}
        >
          <div
            style={{
              position: "absolute",
              left: 0,
              zIndex: focusShift < 0.5 ? 2 : 1,
              transform: `scale(${leftScale})`,
              opacity: leftOpacity,
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              gap: 12,
            }}
          >
            <div
              style={{
                padding: "7px 16px",
                borderRadius: 999,
                backgroundColor: "rgba(18, 25, 35, 0.9)",
                border: `1.5px solid ${COLORS.cyan}99`,
                color: COLORS.cyan,
                fontFamily: FONTS.mono,
                fontSize: 13,
                fontWeight: 800,
                letterSpacing: 1.2,
              }}
            >
              ZAVIHEK 2 · ZAŠČITA (OVO)
            </div>
            <PhoneMockup
              src="screenshots/detail-protection-dark.jpg"
              width={318}
              rotateY={8}
              rotateX={2}
              floatAmp={6}
              glowColor={COLORS.cyan}
            />
          </div>

          <div
            style={{
              position: "absolute",
              right: 0,
              zIndex: focusShift >= 0.5 ? 2 : 1,
              transform: `scale(${rightScale})`,
              opacity: rightOpacity,
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              gap: 12,
            }}
          >
            <div
              style={{
                padding: "7px 16px",
                borderRadius: 999,
                backgroundColor: "rgba(18, 25, 35, 0.9)",
                border: `1.5px solid ${COLORS.orange}99`,
                color: COLORS.orange,
                fontFamily: FONTS.mono,
                fontSize: 13,
                fontWeight: 800,
                letterSpacing: 1.2,
              }}
            >
              ZAVIHEK 3 · UKREPI &amp; GAŠENJE
            </div>
            <PhoneMockup
              src="screenshots/detail-actions-dark.jpg"
              width={318}
              rotateY={-8}
              rotateX={2}
              floatAmp={6}
              glowColor={COLORS.orange}
            />
          </div>
        </div>
      </div>

      <ChromeOverlay
        sceneIndex={3}
        totalScenes={8}
        sceneLabel="Zaščita (OVO) & Ukrepi"
      />
    </AbsoluteFill>
  );
};
