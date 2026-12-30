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

export const Scene07Themes: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();

  const enter = spring({
    frame: Math.max(0, frame - 4),
    fps,
    config: { damping: 16, stiffness: 110 },
  });

  // Dramatic Night -> Daylight sweep at 42%..62% of scene
  const sweepStart = Math.round(durationInFrames * 0.42);
  const sweepEnd = Math.round(durationInFrames * 0.62);
  const lightMix = interpolate(frame, [sweepStart, sweepEnd], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  const bgLightMix = interpolate(lightMix, [0.32, 0.68], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const isLight = lightMix > 0.5;

  return (
    <AbsoluteFill style={{ fontFamily: FONTS.sans }}>
      <Background
        accentX={70}
        accentY={48}
        accentColor={COLORS.orange}
        lightMix={bgLightMix}
      />

      <div
        style={{
          position: "absolute",
          inset: "80px 84px 50px 96px",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 50,
        }}
      >
        <div style={{ display: "flex", flexDirection: "column", maxWidth: 790 }}>
          <FeatureText
            badge={isLight ? "Dnevni način · Visok kontrast" : "Nočni način · Proti bleščanju"}
            title="Čitljivo ponoči in na močnem soncu"
            subtitle="Z enim dotikom preklapljajte med temnim nočnim načinom za nočne intervencije in svetlim dnevnim načinom."
            accentColor={COLORS.orange}
            isLight={isLight}
            bullets={[
              "Privzeti nočni način varuje nočni vid na terenu",
              "Svetli dnevni način z visokim kontrastom za močno sonce",
              "Ohranjanje prižganega zaslona in dvojezičnost SL / EN",
            ]}
          />

          {/* Interactive animated mode indicator pill */}
          <div
            style={{
              marginTop: 28,
              alignSelf: "flex-start",
              display: "inline-flex",
              alignItems: "center",
              gap: 10,
              padding: 6,
              borderRadius: 999,
              backgroundColor: isLight
                ? "rgba(15, 23, 42, 0.08)"
                : "rgba(255, 255, 255, 0.08)",
              border: `1.5px solid ${isLight ? "rgba(15,23,42,0.14)" : COLORS.borderLight}`,
            }}
          >
            <div
              style={{
                padding: "10px 22px",
                borderRadius: 999,
                backgroundColor: !isLight ? COLORS.orange : "transparent",
                color: !isLight ? "#090D12" : COLORS.lightMuted,
                fontSize: 18,
                fontWeight: 800,
              }}
            >
              ☾ Nočni način
            </div>
            <div
              style={{
                padding: "10px 22px",
                borderRadius: 999,
                backgroundColor: isLight ? COLORS.orange : "transparent",
                color: isLight ? "#090D12" : COLORS.textMuted,
                fontSize: 18,
                fontWeight: 800,
              }}
            >
              ☀ Dnevni način
            </div>
          </div>
        </div>

        {/* Right: Dual phones wiping simultaneously from Dark to Light */}
        <div
          style={{
            position: "relative",
            width: 685,
            height: 820,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            opacity: enter,
            transform: `translateY(${interpolate(enter, [0, 1], [50, 0])}px)`,
          }}
        >
          <div style={{ position: "absolute", left: 0, zIndex: 2 }}>
            <PhoneMockup
              src="screenshots/home-dark.jpg"
              secondarySrc="screenshots/home-light.jpg"
              wipeProgress={lightMix}
              width={325}
              rotateY={8}
              rotateX={2}
              floatAmp={6}
              glowColor={COLORS.orange}
            />
          </div>

          <div style={{ position: "absolute", right: 0, zIndex: 1 }}>
            <PhoneMockup
              src="screenshots/zones-map-dark.jpg"
              secondarySrc="screenshots/zones-map-light.jpg"
              wipeProgress={lightMix}
              width={315}
              rotateY={-8}
              rotateX={2}
              floatAmp={6}
              glowColor={COLORS.orange}
            />
          </div>
        </div>
      </div>

      <ChromeOverlay
        sceneIndex={6}
        totalScenes={8}
        sceneLabel="Nočni & Dnevni način"
        isLight={isLight}
      />
    </AbsoluteFill>
  );
};
