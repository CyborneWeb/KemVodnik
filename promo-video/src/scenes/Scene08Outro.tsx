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
import { ChromeOverlay } from "../components/ChromeOverlay";
import { COLORS, FONTS } from "../theme";

const PLACARDS = [
  "assets/placards/adr_1.png",
  "assets/placards/adr_2_1.png",
  "assets/placards/adr_2_2.png",
  "assets/placards/adr_2_3.png",
  "assets/placards/adr_3.png",
  "assets/placards/adr_4_1.png",
  "assets/placards/adr_4_2.png",
  "assets/placards/adr_4_3.png",
  "assets/placards/adr_5_1.png",
  "assets/placards/adr_5_2.png",
  "assets/placards/adr_6_1.png",
  "assets/placards/adr_7a.png",
  "assets/placards/adr_8.png",
  "assets/placards/adr_9.png",
  "assets/placards/adr_9a.png",
];

const STATS = [
  { val: "2.953", label: "Nevarnih snovi" },
  { val: "62", label: "ERG 2024 vodnikov" },
  { val: "98", label: "Kemlerjevih kod" },
  { val: "100 %", label: "Brezplačno & offline" },
];

export const Scene08Outro: React.FC = () => {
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
  const statsPop = spring({
    frame: Math.max(0, frame - 18),
    fps,
    config: { damping: 16, stiffness: 110 },
  });
  const ctaPop = spring({
    frame: Math.max(0, frame - 30),
    fps,
    config: { damping: 15, stiffness: 110 },
  });

  // Smooth horizontal placard marquee
  const scrollX = -(frame * 1.45) % (PLACARDS.length * 116);

  return (
    <AbsoluteFill style={{ fontFamily: FONTS.sans }}>
      <Background accentX={50} accentY={38} accentColor={COLORS.orange} />

      <div
        style={{
          position: "absolute",
          inset: "74px 96px 145px 96px",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          textAlign: "center",
        }}
      >
        <Img
          src={staticFile("assets/icon.png")}
          style={{
            width: 132,
            height: 132,
            borderRadius: 32,
            boxShadow: "0 24px 65px rgba(255, 130, 0, 0.42)",
            transform: `scale(${logoPop})`,
          }}
        />

        <h1
          style={{
            margin: "24px 0 0 0",
            fontSize: 96,
            fontWeight: 900,
            letterSpacing: -2.6,
            lineHeight: 1.0,
            color: COLORS.textPrimary,
            opacity: titlePop,
            transform: `translateY(${interpolate(titlePop, [0, 1], [26, 0])}px)`,
          }}
        >
          Kem<span style={{ color: COLORS.orange }}>Vodnik</span>
        </h1>

        <p
          style={{
            margin: "18px 0 0 0",
            fontSize: 32,
            fontWeight: 600,
            color: COLORS.textSecondary,
            opacity: titlePop,
          }}
        >
          Vedno pri roki, ko šteje vsaka sekunda.
        </p>

        {/* 4 Key Stat Cards */}
        <div
          style={{
            marginTop: 42,
            display: "grid",
            gridTemplateColumns: "repeat(4, 1fr)",
            gap: 22,
            width: "100%",
            maxWidth: 1120,
            opacity: statsPop,
            transform: `translateY(${interpolate(statsPop, [0, 1], [24, 0])}px)`,
          }}
        >
          {STATS.map((s) => (
            <div
              key={s.label}
              style={{
                padding: "22px 20px",
                borderRadius: 20,
                backgroundColor: "rgba(26, 36, 51, 0.78)",
                border: `1.5px solid ${COLORS.borderLight}`,
                boxShadow: "0 14px 32px rgba(0,0,0,0.35)",
              }}
            >
              <div
                style={{
                  fontFamily: FONTS.mono,
                  fontSize: 44,
                  fontWeight: 900,
                  color: COLORS.orange,
                  lineHeight: 1.05,
                }}
              >
                {s.val}
              </div>
              <div
                style={{
                  marginTop: 8,
                  fontSize: 18,
                  fontWeight: 700,
                  color: COLORS.textPrimary,
                }}
              >
                {s.label}
              </div>
            </div>
          ))}
        </div>

        {/* Download CTA Pill */}
        <div
          style={{
            marginTop: 40,
            display: "inline-flex",
            alignItems: "center",
            gap: 22,
            padding: "18px 36px",
            borderRadius: 20,
            background: `linear-gradient(135deg, ${COLORS.orange} 0%, #EA580C 100%)`,
            boxShadow: "0 20px 50px rgba(255, 130, 0, 0.36)",
            opacity: ctaPop,
            transform: `scale(${interpolate(ctaPop, [0, 1], [0.9, 1])})`,
          }}
        >
          <span
            style={{
              fontSize: 25,
              fontWeight: 900,
              color: "#090D12",
              letterSpacing: -0.3,
            }}
          >
            Prenesi brezplačno (Android APK)
          </span>
          <span
            style={{
              padding: "6px 16px",
              borderRadius: 10,
              backgroundColor: "rgba(9, 13, 18, 0.88)",
              color: COLORS.textPrimary,
              fontFamily: FONTS.mono,
              fontSize: 20,
              fontWeight: 700,
            }}
          >
            cyborneweb.github.io/KemVodnik
          </span>
        </div>

        <div
          style={{
            marginTop: 18,
            fontSize: 15,
            fontWeight: 600,
            color: COLORS.textMuted,
            opacity: ctaPop,
          }}
        >
          GitHub · CyborneWeb/KemVodnik · Licenca MIT · Informativni pripomoček (ni uradni priročnik)
        </div>
      </div>

      {/* Continuous ADR Placards Strip along bottom */}
      <div
        style={{
          position: "absolute",
          bottom: 46,
          left: 0,
          right: 0,
          height: 82,
          overflow: "hidden",
          display: "flex",
          alignItems: "center",
          maskImage:
            "linear-gradient(90deg, transparent 0%, black 12%, black 88%, transparent 100%)",
          WebkitMaskImage:
            "linear-gradient(90deg, transparent 0%, black 12%, black 88%, transparent 100%)",
        }}
      >
        <div
          style={{
            display: "flex",
            gap: 44,
            transform: `translateX(${scrollX}px)`,
          }}
        >
          {[...PLACARDS, ...PLACARDS].map((src, i) => (
            <Img
              key={`${src}-${i}`}
              src={staticFile(src)}
              style={{
                width: 72,
                height: 72,
                objectFit: "contain",
                flexShrink: 0,
                opacity: 0.9,
              }}
            />
          ))}
        </div>
      </div>

      <ChromeOverlay
        sceneIndex={7}
        totalScenes={8}
        sceneLabel="Prenos"
        showBrand={false}
      />
    </AbsoluteFill>
  );
};
