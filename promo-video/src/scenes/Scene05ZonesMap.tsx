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

export const Scene05ZonesMap: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();

  const enter = spring({
    frame: Math.max(0, frame - 4),
    fps,
    config: { damping: 16, stiffness: 110 },
  });

  const controlsSlide = spring({
    frame: Math.max(0, frame - Math.round(durationInFrames * 0.4)),
    fps,
    config: { damping: 17, stiffness: 100 },
  });

  const radar1 = interpolate(frame % 80, [0, 80], [0.7, 1.55]);
  const radar1Op = interpolate(frame % 80, [0, 80], [0.38, 0]);
  const radar2 = interpolate((frame + 40) % 80, [0, 80], [0.7, 1.55]);
  const radar2Op = interpolate((frame + 40) % 80, [0, 80], [0.38, 0]);

  const zones = [
    { label: "Rdeča", dist: "50 m", color: "#EF4444" },
    { label: "Rumena", dist: "75 m", color: "#F59E0B" },
    { label: "Zelena", dist: "> 75 m", color: "#22C55E" },
    { label: "Evakuacija", dist: "300 m", color: "#FF8200" },
  ];

  return (
    <AbsoluteFill style={{ fontFamily: FONTS.sans }}>
      <Background accentX={28} accentY={52} accentColor={COLORS.green} />

      <div
        style={{
          position: "absolute",
          inset: "80px 88px 50px 76px",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 54,
        }}
      >
        {/* Left: Dual Map Phones + Subtle Tactical Radar Pulses */}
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
          {/* Animated radar rings behind map */}
          <div
            style={{
              position: "absolute",
              width: 440,
              height: 440,
              borderRadius: "50%",
              border: "2px solid rgba(34, 197, 94, 0.45)",
              transform: `scale(${radar1})`,
              opacity: radar1Op,
            }}
          />
          <div
            style={{
              position: "absolute",
              width: 440,
              height: 440,
              borderRadius: "50%",
              border: "2px solid rgba(255, 130, 0, 0.45)",
              transform: `scale(${radar2})`,
              opacity: radar2Op,
            }}
          />

          {/* Secondary phone: coordinates & wind controls */}
          <div
            style={{
              position: "absolute",
              right: 8,
              opacity: interpolate(controlsSlide, [0, 1], [0, 0.92]),
              transform: `translateX(${interpolate(controlsSlide, [0, 1], [-120, 0])}px) scale(0.88)`,
              zIndex: 1,
            }}
          >
            <PhoneMockup
              src="screenshots/zones-controls-dark.jpg"
              width={325}
              rotateY={-8}
              rotateX={2}
              floatAmp={5}
              glowColor={COLORS.orange}
            />
          </div>

          {/* Primary hero phone: satellite zone map */}
          <div
            style={{
              position: "absolute",
              left: 20,
              zIndex: 2,
              transform: `translateX(${interpolate(controlsSlide, [0, 1], [115, 0])}px)`,
            }}
          >
            <PhoneMockup
              src="screenshots/zones-map-dark.jpg"
              width={355}
              rotateY={8}
              rotateX={2}
              floatAmp={7}
              glowColor={COLORS.green}
            />
          </div>
        </div>

        {/* Right: Feature description + 4-Zone Legend */}
        <div style={{ display: "flex", flexDirection: "column", maxWidth: 800 }}>
          <FeatureText
            badge="Novo v1.4 · Satelitska skica con"
            title="Varnostne cone v merilu in veter"
            subtitle="Celozaslonski izris con na satelitski podlagi ali offline mreži z natančno GPS in kompasno orientacijo."
            accentColor={COLORS.green}
            bullets={[
              "Rdeča, rumena, zelena in evakuacijska cona v pravem merilu",
              "Pridobitev vetra iz vremena ali usmerjanje s kompasom (offline)",
              "Enoklikno deljenje PNG skice in poročila za ReCO 112",
            ]}
          />

          <div
            style={{
              marginTop: 26,
              display: "grid",
              gridTemplateColumns: "repeat(4, 1fr)",
              gap: 12,
              opacity: enter,
            }}
          >
            {zones.map((z) => (
              <div
                key={z.label}
                style={{
                  padding: "12px 14px",
                  borderRadius: 14,
                  backgroundColor: "rgba(18, 25, 35, 0.88)",
                  border: `1.5px solid ${z.color}80`,
                  display: "flex",
                  flexDirection: "column",
                  gap: 4,
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <span
                    style={{
                      width: 11,
                      height: 11,
                      borderRadius: "50%",
                      backgroundColor: z.color,
                      boxShadow: `0 0 10px ${z.color}`,
                    }}
                  />
                  <span
                    style={{
                      fontSize: 14,
                      fontWeight: 800,
                      color: COLORS.textSecondary,
                      textTransform: "uppercase",
                    }}
                  >
                    {z.label}
                  </span>
                </div>
                <span
                  style={{
                    fontFamily: FONTS.mono,
                    fontSize: 22,
                    fontWeight: 900,
                    color: COLORS.textPrimary,
                  }}
                >
                  {z.dist}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <ChromeOverlay
        sceneIndex={4}
        totalScenes={8}
        sceneLabel="Satelitska skica con"
      />
    </AbsoluteFill>
  );
};
