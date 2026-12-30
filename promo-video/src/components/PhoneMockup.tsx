import React from "react";
import { Img, staticFile, useCurrentFrame } from "remotion";
import { COLORS } from "../theme";

interface PhoneMockupProps {
  src: string;
  secondarySrc?: string;
  secondaryBlend?: number; // 0..1 crossfade to secondarySrc
  wipeProgress?: number; // optional horizontal wipe 0..1 revealing secondarySrc from right-to-left or left-to-right
  width?: number;
  rotateY?: number;
  rotateX?: number;
  rotateZ?: number;
  floatAmp?: number;
  glowColor?: string;
  style?: React.CSSProperties;
}

export const PhoneMockup: React.FC<PhoneMockupProps> = ({
  src,
  secondarySrc,
  secondaryBlend = 0,
  wipeProgress,
  width = 365,
  rotateY = -8,
  rotateX = 2,
  rotateZ = 0,
  floatAmp = 7,
  glowColor = COLORS.orange,
  style,
}) => {
  const frame = useCurrentFrame();
  const height = Math.round(width * (1600 / 720));
  const floatY = Math.sin(frame * 0.045) * floatAmp;
  const sheenPos = ((frame * 1.4) % 240) - 60;

  return (
    <div
      style={{
        perspective: 1400,
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        ...style,
      }}
    >
      <div
        style={{
          position: "relative",
          width: width + 22,
          height: height + 22,
          borderRadius: 48,
          padding: 11,
          background:
            "linear-gradient(145deg, #3A475A 0%, #171E29 35%, #0D121A 70%, #2B3647 100%)",
          boxShadow: `
            0 36px 80px rgba(0, 0, 0, 0.72),
            0 0 65px ${glowColor}28,
            inset 0 1px 2px rgba(255, 255, 255, 0.25)
          `,
          transform: `translateY(${floatY}px) rotateY(${rotateY}deg) rotateX(${rotateX}deg) rotateZ(${rotateZ}deg)`,
          transformStyle: "preserve-3d",
        }}
      >
        {/* Hardware side buttons */}
        <div
          style={{
            position: "absolute",
            right: -4,
            top: 135,
            width: 4,
            height: 64,
            borderRadius: "0 3px 3px 0",
            background: "#334155",
          }}
        />
        <div
          style={{
            position: "absolute",
            right: -4,
            top: 220,
            width: 4,
            height: 44,
            borderRadius: "0 3px 3px 0",
            background: "#334155",
          }}
        />

        {/* Inner screen bezel */}
        <div
          style={{
            position: "relative",
            width,
            height,
            borderRadius: 38,
            overflow: "hidden",
            backgroundColor: "#090D12",
            border: "1px solid rgba(255,255,255,0.08)",
          }}
        >
          {/* Base screenshot */}
          <Img
            src={staticFile(src)}
            style={{
              width: "100%",
              height: "100%",
              objectFit: "cover",
              display: "block",
            }}
          />

          {/* Crossfade secondary screenshot */}
          {secondarySrc && wipeProgress === undefined && secondaryBlend > 0.001 && (
            <Img
              src={staticFile(secondarySrc)}
              style={{
                position: "absolute",
                inset: 0,
                width: "100%",
                height: "100%",
                objectFit: "cover",
                opacity: secondaryBlend,
              }}
            />
          )}

          {/* Split-wipe secondary screenshot (for Dark <-> Light showcase) */}
          {secondarySrc && wipeProgress !== undefined && (
            <>
              <div
                style={{
                  position: "absolute",
                  inset: 0,
                  clipPath: `inset(0 0 0 ${Math.max(0, Math.min(100, (1 - wipeProgress) * 100))}%)`,
                }}
              >
                <Img
                  src={staticFile(secondarySrc)}
                  style={{
                    width: "100%",
                    height: "100%",
                    objectFit: "cover",
                  }}
                />
              </div>
              {wipeProgress > 0.02 && wipeProgress < 0.98 && (
                <div
                  style={{
                    position: "absolute",
                    top: 0,
                    bottom: 0,
                    left: `${(1 - wipeProgress) * 100}%`,
                    width: 3,
                    background: COLORS.orange,
                    boxShadow: `0 0 18px ${COLORS.orange}`,
                    zIndex: 10,
                  }}
                />
              )}
            </>
          )}

          {/* Subtle moving glass reflection */}
          <div
            style={{
              position: "absolute",
              inset: 0,
              pointerEvents: "none",
              background: `linear-gradient(115deg, transparent ${sheenPos}%, rgba(255,255,255,0.065) ${sheenPos + 14}%, transparent ${sheenPos + 28}%)`,
            }}
          />

          {/* Subtle top speaker / punch-hole accent */}
          <div
            style={{
              position: "absolute",
              top: 10,
              left: "50%",
              transform: "translateX(-50%)",
              width: 14,
              height: 14,
              borderRadius: "50%",
              backgroundColor: "#05070A",
              boxShadow: "inset 0 0 2px rgba(255,255,255,0.22)",
            }}
          />
        </div>
      </div>
    </div>
  );
};
