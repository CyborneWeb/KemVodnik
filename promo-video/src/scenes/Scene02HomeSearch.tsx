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

export const Scene02HomeSearch: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();

  const phoneEnter = spring({
    frame: Math.max(0, frame - 4),
    fps,
    config: { damping: 16, stiffness: 110 },
  });

  // Mid-scene smooth transition from Home -> Search UN 1203
  const switchFrame = Math.round(durationInFrames * 0.48);
  const searchBlend = interpolate(frame, [switchFrame, switchFrame + 20], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  const chipSpring = spring({
    frame: Math.max(0, frame - (switchFrame + 6)),
    fps,
    config: { damping: 14, stiffness: 130 },
  });

  return (
    <AbsoluteFill style={{ fontFamily: FONTS.sans }}>
      <Background accentX={73} accentY={52} accentColor={COLORS.orange} />

      <div
        style={{
          position: "absolute",
          inset: "80px 96px 50px 96px",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 60,
        }}
      >
        <FeatureText
          badge="Začetni zaslon & Iskanje"
          title="Interaktivna ADR oranžna tabla"
          subtitle="Neposreden vnos Kemlerjeve kode, stikala X za vodoreaktivnost ali 4-mestne UN številke — brez interneta."
          bullets={[
            "2.953 snovi iz uradnih tabel ADR 2025 in ERG 2024",
            "FTS5 iskanje pod 50 ms — odporno na slovenske šumnike",
            "Bližnjice za 6 najpogostejših intervencij in zadnjih 10 ogledov",
          ]}
        />

        <div
          style={{
            position: "relative",
            marginRight: 30,
            opacity: phoneEnter,
            transform: `translateY(${interpolate(phoneEnter, [0, 1], [60, 0])}px)`,
          }}
        >
          <PhoneMockup
            src="screenshots/home-dark.jpg"
            secondarySrc="screenshots/search-dark.jpg"
            secondaryBlend={searchBlend}
            width={368}
            rotateY={-10}
            rotateX={2}
          />

          {/* Dynamic speed & result callout chip when search screen appears */}
          <div
            style={{
              position: "absolute",
              left: -185,
              top: 465,
              padding: "14px 22px",
              borderRadius: 18,
              backgroundColor: "rgba(18, 25, 35, 0.96)",
              border: `2px solid ${COLORS.orange}`,
              boxShadow: "0 18px 42px rgba(0, 0, 0, 0.65)",
              opacity: chipSpring,
              transform: `scale(${interpolate(chipSpring, [0, 1], [0.8, 1])}) translateX(${interpolate(chipSpring, [0, 1], [-24, 0])}px)`,
            }}
          >
            <div
              style={{
                fontFamily: FONTS.mono,
                fontSize: 15,
                fontWeight: 800,
                color: COLORS.orange,
                letterSpacing: 1,
              }}
            >
              UN 1203 · &lt; 50 ms
            </div>
            <div
              style={{
                marginTop: 4,
                fontSize: 20,
                fontWeight: 800,
                color: COLORS.textPrimary,
              }}
            >
              MOTORNI BENCIN
            </div>
            <div
              style={{
                marginTop: 2,
                fontSize: 14,
                fontWeight: 600,
                color: COLORS.green,
              }}
            >
              Razred 3 · PG II · ERG 128
            </div>
          </div>
        </div>
      </div>

      <ChromeOverlay
        sceneIndex={1}
        totalScenes={8}
        sceneLabel="ADR Tabla & Iskanje"
      />
    </AbsoluteFill>
  );
};
