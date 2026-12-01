import React from "react";
import { StyleSheet, Text, View } from "react-native";
import Svg, { Line, Polygon, Rect, Text as SvgText } from "react-native-svg";
import { useTheme } from "../theme/ThemeContext";

export interface AdrClassInfo {
  code: string;
  titleSl: string;
  descriptionSl: string;
  topBg: string;
  bottomBg: string;
  textColor: string;
  striped?: "red-white" | "black-white";
  symbolLabel: string;
}

export const ADR_CLASSES: AdrClassInfo[] = [
  {
    code: "1",
    titleSl: "Razred 1 – Eksplozivne snovi in predmeti",
    descriptionSl:
      "Nevarnost množične eksplozije, projektilov, udarnega vala ali požara (podrazredi 1.1–1.6).",
    topBg: "#F97316",
    bottomBg: "#F97316",
    textColor: "#0A0A0A",
    symbolLabel: "EKSPL.",
  },
  {
    code: "2.1",
    titleSl: "Razred 2.1 – Vnetljivi plini",
    descriptionSl:
      "Zelo lahko vnetljivi plini pod tlakom; tvorijo eksplozivne zmesi z zrakom (npr. propan, butan, vodik, acetilen).",
    topBg: "#DC2626",
    bottomBg: "#DC2626",
    textColor: "#FFFFFF",
    symbolLabel: "PLIN",
  },
  {
    code: "2.2",
    titleSl: "Razred 2.2 – Nevnetljivi, nestrupeni plini",
    descriptionSl:
      "Plini pod tlakom ali globoko ohlajeni utekočinjeni plini; nevarnost dušenja, razpočenja jeklenk in ozeblin (npr. dušik, CO2, argon).",
    topBg: "#16A34A",
    bottomBg: "#16A34A",
    textColor: "#FFFFFF",
    symbolLabel: "PLIN",
  },
  {
    code: "2.3",
    titleSl: "Razred 2.3 – Strupeni plini",
    descriptionSl:
      "Smrtno nevarni pri vdihavanju že v majhnih koncentracijah; pogosto tudi jedki ali oksidativni (npr. klor, amoniak, fosgen).",
    topBg: "#FFFFFF",
    bottomBg: "#FFFFFF",
    textColor: "#0A0A0A",
    symbolLabel: "STRUP",
  },
  {
    code: "3",
    titleSl: "Razred 3 – Vnetljive tekočine",
    descriptionSl:
      "Tekočine s plameniščem do 60 °C; hlapi so pogosto težji od zraka in se širijo ob tleh (npr. bencin, dizel, etanol, aceton).",
    topBg: "#DC2626",
    bottomBg: "#DC2626",
    textColor: "#FFFFFF",
    symbolLabel: "VNET.",
  },
  {
    code: "4.1",
    titleSl: "Razred 4.1 – Vnetljive trdne snovi, samoreaktivne snovi",
    descriptionSl:
      "Lahko vnetljive trdne snovi, samoreaktivne, polimerizirajoče in flegmatizirane eksplozivne snovi.",
    topBg: "#FFFFFF",
    bottomBg: "#FFFFFF",
    textColor: "#0A0A0A",
    striped: "red-white",
    symbolLabel: "4.1",
  },
  {
    code: "4.2",
    titleSl: "Razred 4.2 – Samovnetljive snovi",
    descriptionSl:
      "Piroforne in samosegrevajoče se snovi, ki se lahko spontano vnamejo ob stiku z zrakom (npr. beli fosfor).",
    topBg: "#FFFFFF",
    bottomBg: "#DC2626",
    textColor: "#0A0A0A",
    symbolLabel: "SAMOV.",
  },
  {
    code: "4.3",
    titleSl: "Razred 4.3 – Snovi, ki v stiku z vodo sproščajo vnetljive pline",
    descriptionSl:
      "NE UPORABLJAJTE VODE! Ob stiku z vodo ali vlago nastajajo vnetljivi ali eksplozivni plini (npr. natrij, kalcijev karbid).",
    topBg: "#2563EB",
    bottomBg: "#2563EB",
    textColor: "#FFFFFF",
    symbolLabel: "VODA!",
  },
  {
    code: "5.1",
    titleSl: "Razred 5.1 – Oksidativne snovi",
    descriptionSl:
      "Sami ne gorijo nujno, vendar sproščajo kisik in močno pospešujejo gorenje ali povzročajo vžig gorljivih snovi (npr. nitrati, peroksidi).",
    topBg: "#FACC15",
    bottomBg: "#FACC15",
    textColor: "#0A0A0A",
    symbolLabel: "OKSID.",
  },
  {
    code: "5.2",
    titleSl: "Razred 5.2 – Organski peroksidi",
    descriptionSl:
      "Termično nestabilne snovi z nevarnostjo eksotermnega razpada, požara ali eksplozije pri segrevanju ali udarcu.",
    topBg: "#DC2626",
    bottomBg: "#FACC15",
    textColor: "#0A0A0A",
    symbolLabel: "PEROK.",
  },
  {
    code: "6.1",
    titleSl: "Razred 6.1 – Strupene snovi",
    descriptionSl:
      "Lahko povzročijo smrt ali hude zastrupitve pri vdihavanju, zaužitju ali stiku s kožo (npr. cianidi, pesticidi, fenol).",
    topBg: "#FFFFFF",
    bottomBg: "#FFFFFF",
    textColor: "#0A0A0A",
    symbolLabel: "STRUP",
  },
  {
    code: "6.2",
    titleSl: "Razred 6.2 – Kužne (infektivne) snovi",
    descriptionSl:
      "Snovi, ki vsebujejo patogene mikroorganizme (bakterije, virusi, medicinski odpadki) z nevarnostjo okužbe.",
    topBg: "#FFFFFF",
    bottomBg: "#FFFFFF",
    textColor: "#0A0A0A",
    symbolLabel: "BIO",
  },
  {
    code: "7",
    titleSl: "Razred 7 – Radioaktivne snovi",
    descriptionSl:
      "Snovi, ki oddajajo ionizirajoče sevanje; uporaba principa čas–razdalja–zaščita in takojšnje obveščanje URSJV.",
    topBg: "#FACC15",
    bottomBg: "#FFFFFF",
    textColor: "#0A0A0A",
    symbolLabel: "RAD.",
  },
  {
    code: "8",
    titleSl: "Razred 8 – Jedke snovi",
    descriptionSl:
      "Kisline in baze, ki povzročajo hude kemične opekline kože, oči in dihal ter poškodujejo kovine/opremo.",
    topBg: "#FFFFFF",
    bottomBg: "#111827",
    textColor: "#0A0A0A",
    symbolLabel: "JEDKO",
  },
  {
    code: "9",
    titleSl: "Razred 9 – Različne nevarne snovi in predmeti",
    descriptionSl:
      "Litij-ionske in natrij-ionske baterije (9A), okolju nevarne snovi, snovi pri povišani temperaturi, azbest.",
    topBg: "#FFFFFF",
    bottomBg: "#FFFFFF",
    textColor: "#0A0A0A",
    striped: "black-white",
    symbolLabel: "RAZNO",
  },
];

function resolvePlacardStyle(rawLabel: string): AdrClassInfo {
  const clean = rawLabel.trim().toUpperCase().replace(/[^0-9A-Z.]/g, "");
  // Match exact class first, then prefix (e.g. "9A" -> "9", "1.4" -> "1", "7E" -> "7")
  const exact = ADR_CLASSES.find((c) => c.code === clean);
  if (exact) return exact;
  if (clean.startsWith("1")) return ADR_CLASSES[0];
  if (clean.startsWith("2.1")) return ADR_CLASSES[1];
  if (clean.startsWith("2.2")) return ADR_CLASSES[2];
  if (clean.startsWith("2.3")) return ADR_CLASSES[3];
  if (clean.startsWith("2")) return ADR_CLASSES[2];
  if (clean.startsWith("3")) return ADR_CLASSES[4];
  if (clean.startsWith("4.1")) return ADR_CLASSES[5];
  if (clean.startsWith("4.2")) return ADR_CLASSES[6];
  if (clean.startsWith("4.3")) return ADR_CLASSES[7];
  if (clean.startsWith("5.1")) return ADR_CLASSES[8];
  if (clean.startsWith("5.2")) return ADR_CLASSES[9];
  if (clean.startsWith("6.1")) return ADR_CLASSES[10];
  if (clean.startsWith("6.2")) return ADR_CLASSES[11];
  if (clean.startsWith("7")) return ADR_CLASSES[12];
  if (clean.startsWith("8")) return ADR_CLASSES[13];
  return ADR_CLASSES[14];
}

interface AdrDiamondProps {
  label: string;
  size?: number;
}

/**
 * Renders an authentic diamond-shaped ADR hazard placard using SVG.
 */
export function AdrDiamond({ label, size = 54 }: AdrDiamondProps) {
  const info = resolvePlacardStyle(label);
  const displayCode = label.trim().slice(0, 4);
  const bottomTextColor =
    info.bottomBg === "#111827" || info.bottomBg === "#DC2626" || info.bottomBg === "#2563EB" || info.bottomBg === "#16A34A"
      ? "#FFFFFF"
      : "#0A0A0A";

  return (
    <Svg width={size} height={size} viewBox="0 0 100 100">
      {/* Top triangle */}
      <Polygon points="50,3 97,50 3,50" fill={info.topBg} />
      {/* Bottom triangle */}
      <Polygon points="3,50 97,50 50,97" fill={info.bottomBg} />

      {/* Stripes for 4.1 (red/white vertical) or 9 (top black/white vertical) */}
      {info.striped === "red-white" && (
        <>
          <Rect x="22" y="26" width="8" height="48" fill="#DC2626" />
          <Rect x="38" y="12" width="8" height="76" fill="#DC2626" />
          <Rect x="54" y="12" width="8" height="76" fill="#DC2626" />
          <Rect x="70" y="26" width="8" height="48" fill="#DC2626" />
        </>
      )}
      {info.striped === "black-white" && (
        <>
          <Line x1="25" y1="28" x2="25" y2="50" stroke="#0A0A0A" strokeWidth="6" />
          <Line x1="37" y1="16" x2="37" y2="50" stroke="#0A0A0A" strokeWidth="6" />
          <Line x1="50" y1="6" x2="50" y2="50" stroke="#0A0A0A" strokeWidth="6" />
          <Line x1="63" y1="16" x2="63" y2="50" stroke="#0A0A0A" strokeWidth="6" />
          <Line x1="75" y1="28" x2="75" y2="50" stroke="#0A0A0A" strokeWidth="6" />
          <Line x1="5" y1="50" x2="95" y2="50" stroke="#0A0A0A" strokeWidth="2.5" />
        </>
      )}

      {/* Outer and inner diamond borders */}
      <Polygon
        points="50,3 97,50 50,97 3,50"
        fill="none"
        stroke="#0A0A0A"
        strokeWidth="4.5"
      />
      <Polygon
        points="50,9 91,50 50,91 9,50"
        fill="none"
        stroke={info.topBg === "#DC2626" || info.topBg === "#2563EB" || info.topBg === "#16A34A" ? "#FFFFFF" : "#0A0A0A"}
        strokeWidth="1.8"
      />

      {/* Center label chip */}
      <Rect
        x="19"
        y="37"
        width="62"
        height="22"
        rx="4"
        fill="rgba(255,255,255,0.88)"
      />
      <SvgText
        x="50"
        y="52"
        fill="#0A0A0A"
        fontSize="13"
        fontWeight="900"
        textAnchor="middle"
      >
        {info.symbolLabel}
      </SvgText>

      {/* Bottom class number */}
      <SvgText
        x="50"
        y="82"
        fill={bottomTextColor}
        fontSize="20"
        fontWeight="900"
        textAnchor="middle"
      >
        {displayCode}
      </SvgText>
    </Svg>
  );
}

/**
 * Parses ADR Column (5) labels string (e.g. "2.3+5.1+8" or "3+6.1") into diamond badges.
 */
export function AdrLabelList({ labels }: { labels: string | null }) {
  const { palette } = useTheme();
  if (!labels || !labels.trim()) {
    return null;
  }

  // Split by '+' while ignoring parenthetical notes like "(+13)" -> filter numeric class tokens
  const tokens = labels
    .replace(/[()]/g, "")
    .split("+")
    .map((t) => t.trim())
    .filter((t) => /^[1-9]/.test(t));

  if (tokens.length === 0) {
    return null;
  }

  return (
    <View style={styles.row}>
      {tokens.map((tok, idx) => (
        <View key={`${tok}-${idx}`} style={styles.item}>
          <AdrDiamond label={tok} size={50} />
          <Text style={[styles.caption, { color: palette.textMuted }]}>
            {tok}
          </Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
    alignItems: "center",
  },
  item: {
    alignItems: "center",
    gap: 2,
  },
  caption: {
    fontSize: 10,
    fontWeight: "800",
  },
});
