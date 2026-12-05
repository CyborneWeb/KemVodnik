import React from "react";
import { Image, ImageSourcePropType, StyleSheet, Text, View } from "react-native";
import { useTheme } from "../theme/ThemeContext";

export interface AdrClassInfo {
  code: string;
  titleSl: string;
  titleEn: string;
  descriptionSl: string;
  descriptionEn: string;
}

/**
 * Official UNECE ADR 2025 (§5.2.2.2.2) specimen placard PNGs bundled offline.
 */
/* eslint-disable @typescript-eslint/no-require-imports */
const PLACARD_ASSETS: Record<string, ImageSourcePropType> = {
  "1": require("../../assets/placards/adr_1.png"),
  "1.4": require("../../assets/placards/adr_1_4.png"),
  "1.5": require("../../assets/placards/adr_1_5.png"),
  "1.6": require("../../assets/placards/adr_1_6.png"),
  "2.1": require("../../assets/placards/adr_2_1.png"),
  "2.2": require("../../assets/placards/adr_2_2.png"),
  "2.3": require("../../assets/placards/adr_2_3.png"),
  "3": require("../../assets/placards/adr_3.png"),
  "4.1": require("../../assets/placards/adr_4_1.png"),
  "4.2": require("../../assets/placards/adr_4_2.png"),
  "4.3": require("../../assets/placards/adr_4_3.png"),
  "5.1": require("../../assets/placards/adr_5_1.png"),
  "5.2": require("../../assets/placards/adr_5_2.png"),
  "6.1": require("../../assets/placards/adr_6_1.png"),
  "6.2": require("../../assets/placards/adr_6_2.png"),
  "7A": require("../../assets/placards/adr_7a.png"),
  "7B": require("../../assets/placards/adr_7b.png"),
  "7C": require("../../assets/placards/adr_7c.png"),
  "7E": require("../../assets/placards/adr_7e.png"),
  "8": require("../../assets/placards/adr_8.png"),
  "9": require("../../assets/placards/adr_9.png"),
  "9A": require("../../assets/placards/adr_9a.png"),
};
/* eslint-enable @typescript-eslint/no-require-imports */

export const ADR_CLASSES: AdrClassInfo[] = [
  {
    code: "1",
    titleSl: "Razred 1 – Eksplozivne snovi in predmeti (1.1, 1.2, 1.3)",
    titleEn: "Class 1 – Explosive substances and articles (1.1, 1.2, 1.3)",
    descriptionSl:
      "Nevarnost množične eksplozije, projektilov, udarnega vala ali močnega požara.",
    descriptionEn:
      "Mass explosion, projection, blast wave, or severe fire hazard.",
  },
  {
    code: "1.4",
    titleSl: "Razred 1.4 – Eksplozivi z majhno nevarnostjo eksplozije",
    titleEn: "Class 1.4 – Minor explosion hazard explosives",
    descriptionSl:
      "Učinki večinoma omejeni na embalažo (npr. strelivo, pirotehnični izdelki).",
    descriptionEn:
      "Effects largely confined to the package (e.g. ammunition, pyrotechnics).",
  },
  {
    code: "1.5",
    titleSl: "Razred 1.5 – Zelo neobčutljive eksplozivne snovi",
    titleEn: "Class 1.5 – Very insensitive explosive substances",
    descriptionSl:
      "Snovi z nevarnostjo množične eksplozije, vendar zelo majhno verjetnostjo sprožitve (npr. ANFO).",
    descriptionEn:
      "Mass explosion hazard with very low probability of initiation (e.g. ANFO).",
  },
  {
    code: "1.6",
    titleSl: "Razred 1.6 – Izredno neobčutljivi predmeti",
    titleEn: "Class 1.6 – Extremely insensitive articles",
    descriptionSl:
      "Predmeti brez nevarnosti množične eksplozije z zanemarljivo verjetnostjo nenamerne aktivacije.",
    descriptionEn:
      "No mass explosion hazard with negligible probability of accidental initiation.",
  },
  {
    code: "2.1",
    titleSl: "Razred 2.1 – Vnetljivi plini",
    titleEn: "Class 2.1 – Flammable gases",
    descriptionSl:
      "Zelo lahko vnetljivi plini pod tlakom; tvorijo eksplozivne zmesi z zrakom (npr. propan, butan, vodik, acetilen).",
    descriptionEn:
      "Highly flammable gases under pressure forming explosive mixtures with air (e.g. propane, butane, hydrogen, acetylene).",
  },
  {
    code: "2.2",
    titleSl: "Razred 2.2 – Nevnetljivi, nestrupeni plini",
    titleEn: "Class 2.2 – Non-flammable, non-toxic gases",
    descriptionSl:
      "Plini pod tlakom ali globoko ohlajeni utekočinjeni plini; nevarnost dušenja, razpočenja jeklenk in ozeblin (npr. dušik, CO2, argon).",
    descriptionEn:
      "Compressed or refrigerated liquefied gases; asphyxiation, cylinder rupture, and frostbite hazards (e.g. nitrogen, CO2, argon).",
  },
  {
    code: "2.3",
    titleSl: "Razred 2.3 – Strupeni plini",
    titleEn: "Class 2.3 – Toxic gases",
    descriptionSl:
      "Smrtno nevarni pri vdihavanju že v majhnih koncentracijah; pogosto tudi jedki ali oksidativni (npr. klor, amoniak, fosgen).",
    descriptionEn:
      "Fatal if inhaled even at low concentrations; often also corrosive or oxidizing (e.g. chlorine, ammonia, phosgene).",
  },
  {
    code: "3",
    titleSl: "Razred 3 – Vnetljive tekočine",
    titleEn: "Class 3 – Flammable liquids",
    descriptionSl:
      "Tekočine s plameniščem do 60 °C; hlapi so pogosto težji od zraka in se širijo ob tleh (npr. bencin, dizel, etanol, aceton).",
    descriptionEn:
      "Liquids with flash point ≤ 60 °C; vapors are often heavier than air and spread along the ground (e.g. petrol, diesel, ethanol).",
  },
  {
    code: "4.1",
    titleSl: "Razred 4.1 – Vnetljive trdne snovi, samoreaktivne snovi",
    titleEn: "Class 4.1 – Flammable solids & self-reactive substances",
    descriptionSl:
      "Lahko vnetljive trdne snovi, samoreaktivne, polimerizirajoče in flegmatizirane eksplozivne snovi.",
    descriptionEn:
      "Readily combustible solids, self-reactive, polymerizing, and desensitized explosive substances.",
  },
  {
    code: "4.2",
    titleSl: "Razred 4.2 – Samovnetljive snovi",
    titleEn: "Class 4.2 – Spontaneously combustible substances",
    descriptionSl:
      "Piroforne in samosegrevajoče se snovi, ki se lahko spontano vnamejo ob stiku z zrakom (npr. beli fosfor).",
    descriptionEn:
      "Pyrophoric and self-heating substances that can ignite spontaneously in contact with air (e.g. white phosphorus).",
  },
  {
    code: "4.3",
    titleSl: "Razred 4.3 – Snovi, ki v stiku z vodo sproščajo vnetljive pline",
    titleEn: "Class 4.3 – Water-reactive substances emitting flammable gases",
    descriptionSl:
      "NE UPORABLJAJTE VODE! Ob stiku z vodo ali vlago nastajajo vnetljivi ali eksplozivni plini (npr. natrij, kalcijev karbid).",
    descriptionEn:
      "DO NOT USE WATER! Emits flammable or explosive gases upon contact with water or moisture (e.g. sodium, calcium carbide).",
  },
  {
    code: "5.1",
    titleSl: "Razred 5.1 – Oksidativne snovi",
    titleEn: "Class 5.1 – Oxidizing substances",
    descriptionSl:
      "Sami ne gorijo nujno, vendar sproščajo kisik in močno pospešujejo gorenje ali povzročajo vžig gorljivih snovi (npr. nitrati, peroksidi).",
    descriptionEn:
      "Release oxygen and intensify fire or cause ignition of combustible materials (e.g. nitrates, peroxides).",
  },
  {
    code: "5.2",
    titleSl: "Razred 5.2 – Organski peroksidi",
    titleEn: "Class 5.2 – Organic peroxides",
    descriptionSl:
      "Termično nestabilne snovi z nevarnostjo eksotermnega razpada, požara ali eksplozije pri segrevanju ali udarcu.",
    descriptionEn:
      "Thermally unstable substances liable to exothermic decomposition, fire, or explosion when heated or struck.",
  },
  {
    code: "6.1",
    titleSl: "Razred 6.1 – Strupene snovi",
    titleEn: "Class 6.1 – Toxic substances",
    descriptionSl:
      "Lahko povzročijo smrt ali hude zastrupitve pri vdihavanju, zaužitju ali stiku s kožo (npr. cianidi, pesticidi, fenol).",
    descriptionEn:
      "May cause death or serious poisoning by inhalation, ingestion, or skin contact (e.g. cyanides, pesticides, phenol).",
  },
  {
    code: "6.2",
    titleSl: "Razred 6.2 – Kužne (infektivne) snovi",
    titleEn: "Class 6.2 – Infectious substances",
    descriptionSl:
      "Snovi, ki vsebujejo patogene mikroorganizme (bakterije, virusi, medicinski odpadki) z nevarnostjo okužbe.",
    descriptionEn:
      "Substances containing pathogens (bacteria, viruses, clinical waste) posing an infection hazard.",
  },
  {
    code: "7B",
    titleSl: "Razred 7 – Radioaktivne snovi (7A / 7B / 7C)",
    titleEn: "Class 7 – Radioactive material (7A / 7B / 7C)",
    descriptionSl:
      "Snovi, ki oddajajo ionizirajoče sevanje; uporaba principa čas–razdalja–zaščita in takojšnje obveščanje URSJV.",
    descriptionEn:
      "Emits ionizing radiation; apply time–distance–shielding principles and notify radiation safety authorities immediately.",
  },
  {
    code: "7E",
    titleSl: "Razred 7E – Cepljive radioaktivne snovi (Fissile)",
    titleEn: "Class 7E – Fissile radioactive material",
    descriptionSl:
      "Cepljive jedrske snovi s posebnim indeksom kritične varnosti (CSI); strogi ukrepi in takojšnje obveščanje URSJV.",
    descriptionEn:
      "Fissile nuclear material with criticality safety index (CSI); strict controls and immediate authority notification.",
  },
  {
    code: "8",
    titleSl: "Razred 8 – Jedke snovi",
    titleEn: "Class 8 – Corrosive substances",
    descriptionSl:
      "Kisline in baze, ki povzročajo hude kemične opekline kože, oči in dihal ter poškodujejo kovine/opremo.",
    descriptionEn:
      "Acids and bases causing severe chemical burns to skin, eyes, and airways and damaging metals/equipment.",
  },
  {
    code: "9",
    titleSl: "Razred 9 – Različne nevarne snovi in predmeti",
    titleEn: "Class 9 – Miscellaneous dangerous substances and articles",
    descriptionSl:
      "Okolju nevarne snovi, snovi pri povišani temperaturi, azbest in druge nevarne snovi med prevozom.",
    descriptionEn:
      "Environmentally hazardous substances, elevated-temperature materials, asbestos, and other regulated hazards.",
  },
  {
    code: "9A",
    titleSl: "Razred 9A – Litijeve in natrij-ionske baterije",
    titleEn: "Class 9A – Lithium and sodium-ion batteries",
    descriptionSl:
      "Litij-ionske, litij-kovinske in natrij-ionske baterije; nevarnost termičnega pobega, ponovnega vžiga in strupenih plinov.",
    descriptionEn:
      "Lithium-ion, lithium-metal, and sodium-ion batteries; risk of thermal runaway, re-ignition, and toxic gases.",
  },
];

function resolvePlacardAsset(rawLabel: string): ImageSourcePropType {
  const clean = rawLabel.trim().toUpperCase().replace(/[^0-9A-Z.]/g, "");
  if (PLACARD_ASSETS[clean]) {
    return PLACARD_ASSETS[clean];
  }
  if (clean === "7X" || clean === "7") return PLACARD_ASSETS["7B"];
  if (clean.startsWith("1.4")) return PLACARD_ASSETS["1.4"];
  if (clean.startsWith("1.5")) return PLACARD_ASSETS["1.5"];
  if (clean.startsWith("1.6")) return PLACARD_ASSETS["1.6"];
  if (clean.startsWith("1")) return PLACARD_ASSETS["1"];
  if (clean.startsWith("2.1")) return PLACARD_ASSETS["2.1"];
  if (clean.startsWith("2.2")) return PLACARD_ASSETS["2.2"];
  if (clean.startsWith("2.3")) return PLACARD_ASSETS["2.3"];
  if (clean.startsWith("2")) return PLACARD_ASSETS["2.2"];
  if (clean.startsWith("3")) return PLACARD_ASSETS["3"];
  if (clean.startsWith("4.1")) return PLACARD_ASSETS["4.1"];
  if (clean.startsWith("4.2")) return PLACARD_ASSETS["4.2"];
  if (clean.startsWith("4.3")) return PLACARD_ASSETS["4.3"];
  if (clean.startsWith("5.1")) return PLACARD_ASSETS["5.1"];
  if (clean.startsWith("5.2")) return PLACARD_ASSETS["5.2"];
  if (clean.startsWith("6.1")) return PLACARD_ASSETS["6.1"];
  if (clean.startsWith("6.2")) return PLACARD_ASSETS["6.2"];
  if (clean.startsWith("7E")) return PLACARD_ASSETS["7E"];
  if (clean.startsWith("7A")) return PLACARD_ASSETS["7A"];
  if (clean.startsWith("7C")) return PLACARD_ASSETS["7C"];
  if (clean.startsWith("7")) return PLACARD_ASSETS["7B"];
  if (clean.startsWith("8")) return PLACARD_ASSETS["8"];
  if (clean.startsWith("9A")) return PLACARD_ASSETS["9A"];
  return PLACARD_ASSETS["9"];
}

interface AdrDiamondProps {
  label: string;
  size?: number;
}

/**
 * Renders the official UNECE ADR 2025 specimen hazard placard pictogram.
 */
export function AdrDiamond({ label, size = 56 }: AdrDiamondProps) {
  const source = resolvePlacardAsset(label);
  return (
    <Image
      source={source}
      style={{ width: size, height: size }}
      resizeMode="contain"
      accessibilityLabel={`ADR nalepka nevarnosti ${label}`}
    />
  );
}

/**
 * Parses ADR Column (5) labels string (e.g. "2.3+5.1+8" or "3+6.1") into official placard diamonds.
 */
export function AdrLabelList({ labels }: { labels: string | null }) {
  const { palette } = useTheme();
  if (!labels || !labels.trim()) {
    return null;
  }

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
          <AdrDiamond label={tok} size={56} />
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
    gap: 3,
  },
  caption: {
    fontSize: 11,
    fontWeight: "800",
  },
});
