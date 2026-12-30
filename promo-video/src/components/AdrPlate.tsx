import React from "react";
import { COLORS, FONTS } from "../theme";

interface AdrPlateProps {
  kemler: string;
  un: string;
  scale?: number;
  style?: React.CSSProperties;
}

export const AdrPlate: React.FC<AdrPlateProps> = ({
  kemler,
  un,
  scale = 1,
  style,
}) => {
  return (
    <div
      style={{
        display: "inline-flex",
        flexDirection: "column",
        width: 240 * scale,
        borderRadius: 14 * scale,
        backgroundColor: COLORS.orange,
        border: `${6 * scale}px solid #0B0F14`,
        boxShadow: `0 ${14 * scale}px ${36 * scale}px rgba(255, 130, 0, 0.35), 0 0 0 ${2 * scale}px rgba(255,130,0,0.45)`,
        overflow: "hidden",
        fontFamily: FONTS.mono,
        ...style,
      }}
    >
      <div
        style={{
          textAlign: "center",
          fontSize: 54 * scale,
          fontWeight: 900,
          letterSpacing: 4 * scale,
          color: "#090D12",
          padding: `${10 * scale}px 0`,
          lineHeight: 1.05,
          borderBottom: `${6 * scale}px solid #0B0F14`,
        }}
      >
        {kemler}
      </div>
      <div
        style={{
          textAlign: "center",
          fontSize: 54 * scale,
          fontWeight: 900,
          letterSpacing: 4 * scale,
          color: "#090D12",
          padding: `${10 * scale}px 0`,
          lineHeight: 1.05,
        }}
      >
        {un}
      </div>
    </div>
  );
};
