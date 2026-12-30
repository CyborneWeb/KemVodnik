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
import { FeatureText } from "../components/FeatureText";
import { ChromeOverlay } from "../components/ChromeOverlay";
import { COLORS, FONTS } from "../theme";

const FLOATING_PLACARDS = [
  { src: "assets/placards/adr_3.png", x: -95, y: 120, delay: 14, rot: -10 },
  { src: "assets/placards/adr_2_3.png", x: 355, y: 170, delay: 22, rot: 9 },
  { src: "assets/placards/adr_8.png", x: -85, y: 540, delay: 30, rot: -7 },
  { src: "assets/placards/adr_5_1.png", x: 350, y: 590, delay: 38, rot: 11 },
];

export const Scene03Hazards: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const phoneEnter = spring({
    frame: Math.max(0, frame - 4),
    fps,
    config: { damping: 16, stiffness: 110 },
  });

  return (
    <AbsoluteFill style={{ fontFamily: FONTS.sans }}>
      <Background accentX={27} accentY={52} accentColor={COLORS.red} />

      <div
        style={{
          position: "absolute",
          inset: "80px 96px 50px 96px",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 70,
        }}
      >
        {/* Left: Phone + Orbiting ADR Placards */}
        <div
          style={{
            position: "relative",
            marginLeft: 70,
            opacity: phoneEnter,
            transform: `translateY(${interpolate(phoneEnter, [0, 1], [60, 0])}px)`,
          }}
        >
          <PhoneMockup
            src="screenshots/detail-hazards-dark.jpg"
            width={368}
            rotateY={10}
            rotateX={2}
            glowColor={COLORS.red}
          />

          {FLOATING_PLACARDS.map((p, i) => {
            const sp = spring({
              frame: Math.max(0, frame - p.delay),
              fps,
              config: { damping: 14, stiffness: 120 },
            });
            const bob = Math.sin(frame * 0.055 + i * 1.4) * 6;
            return (
              <div
                key={p.src}
                style={{
                  position: "absolute",
                  left: p.x,
                  top: p.y + bob,
                  width: 96,
                  height: 96,
                  padding: 8,
                  borderRadius: 18,
                  backgroundColor: "rgba(18, 25, 35, 0.9)",
                  border: "1.5px solid rgba(255,255,255,0.14)",
                  boxShadow: "0 14px 32px rgba(0,0,0,0.55)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  opacity: sp,
                  transform: `scale(${sp}) rotate(${p.rot}deg)`,
                }}
              >
                <Img
                  src={staticFile(p.src)}
                  style={{ width: "100%", height: "100%", objectFit: "contain" }}
                />
              </div>
            );
          })}
        </div>

        {/* Right: Feature copy */}
        <FeatureText
          badge="Zavihek 1 · Nevarnosti"
          title="Takojšnja ADR klasifikacija"
          subtitle="Vsi ključni podatki o nevarni snovi v enem pogledu — prilagojeni vodji intervencije."
          accentColor={COLORS.orange}
          bullets={[
            "ADR razred, embalažna skupina (PG) in predorska koda",
            "Uradne ADR 2025 nalepke nevarnosti in razčlenitev Kemlerja",
            "Kritični opozorilni pasovi za vodoreaktivnost (X), P in TIH",
          ]}
        />
      </div>

      <ChromeOverlay
        sceneIndex={2}
        totalScenes={8}
        sceneLabel="Nevarnosti & Kemler"
      />
    </AbsoluteFill>
  );
};
