import React from "react";
import {
  AbsoluteFill,
  Img,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { Background } from "../components/Background";
import { PhoneMockup } from "../components/PhoneMockup";
import { AdrPlate } from "../components/AdrPlate";
import { ChromeOverlay } from "../components/ChromeOverlay";
import { COLORS, FONTS } from "../theme";

export const Scene01Intro: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const logoPop = spring({
    frame,
    fps,
    config: { damping: 14, stiffness: 120 },
  });
  const titlePop = spring({
    frame: Math.max(0, frame - 8),
    fps,
    config: { damping: 16, stiffness: 115 },
  });
  const subPop = spring({
    frame: Math.max(0, frame - 16),
    fps,
    config: { damping: 16, stiffness: 115 },
  });
  const pillsPop = spring({
    frame: Math.max(0, frame - 26),
    fps,
    config: { damping: 16, stiffness: 110 },
  });
  const phonePop = spring({
    frame: Math.max(0, frame - 10),
    fps,
    config: { damping: 15, stiffness: 95 },
  });
  const platePop = spring({
    frame: Math.max(0, frame - 28),
    fps,
    config: { damping: 14, stiffness: 110 },
  });

  const pulseScale = interpolate(frame % 75, [0, 75], [0.9, 1.85]);
  const pulseOpacity = interpolate(frame % 75, [0, 75], [0.42, 0]);

  const badges = [
    { label: "ADR 2025", accent: COLORS.orange },
    { label: "ERG 2024", accent: COLORS.orange },
    { label: "100 % OFFLINE", accent: COLORS.green },
    { label: "2.953 SNOVI", accent: COLORS.cyan },
  ];

  return (
    <AbsoluteFill style={{ fontFamily: FONTS.sans }}>
      <Background accentX={68} accentY={50} accentColor={COLORS.orange} />

      <div
        style={{
          position: "absolute",
          inset: "0 90px",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
        }}
      >
        {/* Left Hero Column */}
        <div style={{ maxWidth: 880, display: "flex", flexDirection: "column" }}>
          {/* Glowing icon lockup */}
          <div style={{ position: "relative", width: 120, height: 120 }}>
            <div
              style={{
                position: "absolute",
                inset: 0,
                borderRadius: 30,
                border: `2.5px solid ${COLORS.orange}`,
                transform: `scale(${pulseScale})`,
                opacity: pulseOpacity,
              }}
            />
            <Img
              src={staticFile("assets/icon.png")}
              style={{
                width: 120,
                height: 120,
                borderRadius: 28,
                boxShadow: "0 20px 55px rgba(255, 130, 0, 0.36)",
                transform: `scale(${logoPop})`,
              }}
            />
          </div>

          <h1
            style={{
              margin: "30px 0 0 0",
              fontSize: 108,
              fontWeight: 900,
              letterSpacing: -3,
              lineHeight: 0.98,
              color: COLORS.textPrimary,
              opacity: titlePop,
              transform: `translateY(${interpolate(titlePop, [0, 1], [34, 0])}px)`,
            }}
          >
            Kem<span style={{ color: COLORS.orange }}>Vodnik</span>
          </h1>

          <p
            style={{
              margin: "24px 0 0 0",
              fontSize: 34,
              fontWeight: 600,
              lineHeight: 1.35,
              color: COLORS.textSecondary,
              maxWidth: 780,
              opacity: subPop,
              transform: `translateY(${interpolate(subPop, [0, 1], [24, 0])}px)`,
            }}
          >
            Odprtokodni <span style={{ color: COLORS.textPrimary }}>offline</span> vodnik za
            nevarne snovi — zasnovan za slovenske gasilce in prve posredovalce.
          </p>

          {/* Feature pills */}
          <div
            style={{
              marginTop: 38,
              display: "flex",
              flexWrap: "wrap",
              gap: 14,
              opacity: pillsPop,
              transform: `translateY(${interpolate(pillsPop, [0, 1], [20, 0])}px)`,
            }}
          >
            {badges.map((b) => (
              <div
                key={b.label}
                style={{
                  padding: "12px 22px",
                  borderRadius: 14,
                  backgroundColor: `${b.accent}1A`,
                  border: `1.5px solid ${b.accent}77`,
                  color: COLORS.textPrimary,
                  fontSize: 20,
                  fontWeight: 800,
                  letterSpacing: 1.2,
                  fontFamily: FONTS.mono,
                }}
              >
                {b.label}
              </div>
            ))}
          </div>
        </div>

        {/* Right Hero Phone + Floating ADR Orange Plate */}
        <div
          style={{
            position: "relative",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            marginRight: 40,
            opacity: phonePop,
            transform: `translateX(${interpolate(phonePop, [0, 1], [90, 0])}px) scale(${interpolate(phonePop, [0, 1], [0.88, 1])})`,
          }}
        >
          <PhoneMockup
            src="screenshots/home-dark.jpg"
            width={360}
            rotateY={-12}
            rotateX={3}
            floatAmp={8}
          />

          <div
            style={{
              position: "absolute",
              left: -130,
              bottom: 105,
              opacity: platePop,
              transform: `translateY(${interpolate(platePop, [0, 1], [40, 0])}px) rotate(-6deg) scale(${platePop})`,
            }}
          >
            <AdrPlate kemler="33" un="1203" scale={0.92} />
          </div>
        </div>
      </div>

      <ChromeOverlay
        sceneIndex={0}
        totalScenes={8}
        sceneLabel="Uvod"
        showBrand={false}
      />
    </AbsoluteFill>
  );
};
