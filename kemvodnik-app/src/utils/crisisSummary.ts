import {
  type ContentLanguage,
  type SubstanceDetail,
  hasKemlerWaterX,
} from "../types/models";
import {
  type TihSelection,
  computeSafetyZones,
  formatDistanceMetric,
} from "./zoneCalculator";

export type CrisisTileKey = "extinguishing" | "ppe" | "isolation" | "hazard";
export type CrisisSeverity = "danger" | "warning" | "tih" | "info";
export type CrisisTargetTab = "hazards" | "ppe" | "response";

export interface CrisisSummaryTile {
  key: CrisisTileKey;
  /** Short uppercase tile heading (e.g. "GAŠENJE", "ZAŠČITNA OPREMA", "IZOLACIJA", "KLJUČNA NEVARNOST") */
  label: string;
  /** Concise 1–4 word primary decision readable within seconds */
  headline: string;
  /** Brief operational context / secondary cue */
  detail: string;
  /** Visual urgency level mapped to high-contrast dark/light palette tokens */
  severity: CrisisSeverity;
  /** Tab to open when the commander taps this tile */
  targetTab: CrisisTargetTab;
  /** Optional compact badge displayed in the tile header (e.g. "X", "TIH", "P", "BLEVE") */
  tag?: string;
}

export interface CrisisSummary {
  title: string;
  subtitle: string;
  tiles: [
    CrisisSummaryTile,
    CrisisSummaryTile,
    CrisisSummaryTile,
    CrisisSummaryTile,
  ];
}

const DEFAULT_TIH_SELECTION: TihSelection = {
  spillSize: "small",
  timeOfDay: "day",
  inWater: false,
};

const GUIDE_135_FLOOD_WATER_UNS = new Set(["1384", "1923", "1929", "3342"]);
const INVISIBLE_FLAME_UNS = new Set(["1049", "1170", "1957", "1966", "2034"]);
const ACETYL_HALIDE_UNS = new Set(["1716", "1717"]);

function isChlorosilane(substance: SubstanceDetail["substance"]): boolean {
  const combined = `${substance.name_en} ${substance.name_sl}`.toLowerCase();
  return /chlorosilane|klorosilan/.test(combined);
}

function buildExtinguishingTile(
  detail: SubstanceDetail,
  lang: ContentLanguage
): CrisisSummaryTile {
  const isEn = lang === "en";
  const { substance, guide, kemler } = detail;
  const un = substance.un_number.trim();
  const guideNum = guide?.guide_number ?? substance.erg_guide_id;
  const fireEn = guide?.response_fire_en ?? "";
  const hasX = hasKemlerWaterX(substance.kemler_hin);
  const reactsWithWater = hasX || kemler?.reacts_with_water === 1;
  const label = isEn ? "FIREFIGHTING" : "GAŠENJE";

  // 1. Explosives: NEVER fight cargo fire
  if (
    guideNum === 112 ||
    guideNum === 113 ||
    guideNum === 114 ||
    /do not fight fire when fire reaches cargo/i.test(fireEn)
  ) {
    return {
      key: "extinguishing",
      label,
      headline: isEn ? "DO NOT FIGHT CARGO!" : "NE GASI TOVORA!",
      detail: isEn
        ? "Withdraw & isolate – explosion risk"
        : "Umik in izolacija – nevarnost eksplozije",
      severity: "danger",
      targetTab: "response",
      tag: "STOP",
    };
  }

  // 2. Guide 135 explicit ERG exceptions where flooding with water IS required
  if (guideNum === 135 && GUIDE_135_FLOOD_WATER_UNS.has(un)) {
    return {
      key: "extinguishing",
      label,
      headline: isEn ? "FLOOD WITH WATER" : "OBILICA VODE",
      detail: isEn
        ? "Exception: smothering does not work"
        : "Izjema: dušenje/prah ne ustavi reakcije",
      severity: "info",
      targetTab: "response",
      tag: "VODA",
    };
  }

  // 3. Guide 170 (Metal powders/dusts): NO WATER, FOAM, OR CO2
  if (
    guideNum === 170 ||
    /\bdo not use water,\s*foam\s*or\s*co2\b/i.test(fireEn)
  ) {
    return {
      key: "extinguishing",
      label,
      headline: isEn ? "NO WATER / FOAM / CO₂" : "NE VODA / PENA / CO₂",
      detail: isEn
        ? "Dry sand, Class D powder only"
        : "Suh pesek ali prah razreda D",
      severity: "danger",
      targetTab: "response",
      tag: hasX ? "X" : isEn ? "NO H₂O" : "NE VODA",
    };
  }

  // 4. Guide 135 (Spontaneously combustible): NO WATER, CO2, OR FOAM
  if (
    guideNum === 135 ||
    /\bdo not use water,\s*co2\s*or\s*foam\b/i.test(fireEn)
  ) {
    return {
      key: "extinguishing",
      label,
      headline: isEn ? "NO WATER / CO₂ / FOAM" : "NE VODA / CO₂ / PENA",
      detail: isEn
        ? "Dry chem, dry sand, soda ash"
        : "Prah, suh pesek, soda ali apno",
      severity: "danger",
      targetTab: "response",
      tag: hasX ? "X" : isEn ? "NO H₂O" : "NE VODA",
    };
  }

  // 5. LNG pool fire exception (UN 1972 in Guide 115)
  if (un === "1972") {
    return {
      key: "extinguishing",
      label,
      headline: isEn ? "NO WATER ON LNG FIRE" : "BREZ VODE NA LNG!",
      detail: isEn
        ? "Dry chem or high-exp foam · Stop leak"
        : "Prah ali težka pena · Zapri dotok",
      severity: "danger",
      targetTab: "response",
      tag: isEn ? "NO H₂O" : "NE VODA",
    };
  }

  // 6. Chlorosilanes (explicit ERG callout in Guides 119, 139, 155, 156)
  if (
    isChlorosilane(substance) &&
    (guideNum === 119 || guideNum === 139 || guideNum === 155 || guideNum === 156)
  ) {
    return {
      key: "extinguishing",
      label,
      headline: isEn ? "NO WATER – AR FOAM" : "NE VODE – ALK. PENA",
      detail: isEn
        ? "Chlorosilanes: alcohol-resistant foam"
        : "Klorosilani: alkoholno odporna pena",
      severity: "danger",
      targetTab: "response",
      tag: hasX ? "X" : isEn ? "NO H₂O" : "NE VODA",
    };
  }

  // 7. Acetyl chloride / Acetyl bromide explicit ERG callout
  if (ACETYL_HALIDE_UNS.has(un)) {
    return {
      key: "extinguishing",
      label,
      headline: isEn ? "NO WATER – CO₂ / DRY" : "NE VODE – CO₂ / PRAH",
      detail: isEn
        ? "Use CO₂ or dry chemical only"
        : "Uporabi izključno CO₂ ali prah",
      severity: "danger",
      targetTab: "response",
      tag: hasX ? "X" : isEn ? "NO H₂O" : "NE VODA",
    };
  }

  // 8. Water-prohibited guides & Kemler 'X' water-reactive prefix
  const guideProhibitsWaterFoam =
    guideNum === 138 ||
    guideNum === 139 ||
    guideNum === 144 ||
    guideNum === 166 ||
    guideNum === 169 ||
    /\bdo not use water\s+or\s+foam\b/i.test(fireEn);

  if (guideProhibitsWaterFoam || reactsWithWater) {
    if (guideNum === 166) {
      return {
        key: "extinguishing",
        label,
        headline: isEn ? "NO WATER / FOAM" : "NE VODA / PENA",
        detail: isEn
          ? "Dry chem, CO₂ (water if pkg intact)"
          : "Prah, CO₂ (voda le na cel ovoj)",
        severity: "danger",
        targetTab: "response",
        tag: hasX ? "X" : isEn ? "NO H₂O" : "NE VODA",
      };
    }

    if (guideNum === 169) {
      return {
        key: "extinguishing",
        label,
        headline: isEn ? "NO WATER / FOAM" : "NE VODA / PENA",
        detail: isEn
          ? "Molten metal! Keep water & halons away"
          : "Talina! Brez vode, pene in halonov",
        severity: "danger",
        targetTab: "response",
        tag: isEn ? "NO H₂O" : "NE VODA",
      };
    }

    if (guideProhibitsWaterFoam) {
      return {
        key: "extinguishing",
        label,
        headline: isEn ? "NO WATER / FOAM" : "NE VODA / PENA",
        detail: isEn
          ? "Dry chem, dry sand, soda ash, lime"
          : "Prah, suh pesek, soda ali apno",
        severity: "danger",
        targetTab: "response",
        tag: hasX ? "X" : isEn ? "NO H₂O" : "NE VODA",
      };
    }

    // Kemler X or water-reactive flag on a broader ERG guide (e.g. 137, 155–157)
    return {
      key: "extinguishing",
      label,
      headline: hasX
        ? isEn
          ? "DO NOT USE WATER!"
          : "NE UPORABLJAJ VODE!"
        : isEn
          ? "AVOID WATER ON CARGO"
          : "NE VODE NA SNOV!",
      detail: isEn
        ? "Dry chem, CO₂ or dry sand"
        : "Gasilni prah, CO₂ ali suh pesek",
      severity: "danger",
      targetTab: "response",
      tag: hasX ? "X" : isEn ? "NO H₂O" : "NE VODA",
    };
  }

  // 9. Leaking gas fires (Guides 115–119, 168, 173, 174)
  if (/do not extinguish a leaking gas fire/i.test(fireEn)) {
    const invisibleFlame = guideNum === 168 || INVISIBLE_FLAME_UNS.has(un);
    return {
      key: "extinguishing",
      label,
      headline: isEn ? "DON'T EXTINGUISH LEAK" : "NE GASI UHAJANJA",
      detail: invisibleFlame
        ? isEn
          ? "Invisible flame! Stop leak · Cool tanks"
          : "Neviden plamen! Zapri dotok · Hlajenje"
        : isEn
          ? "Stop leak first · Dry chem / CO₂ / fog"
          : "Zapri dotok · Prah / CO₂ / vodna megla",
      severity: "warning",
      targetTab: "response",
      tag: isEn ? "GAS" : "PLIN",
    };
  }

  // 10. Lithium / Sodium-ion batteries (Guide 147)
  if (guideNum === 147) {
    return {
      key: "extinguishing",
      label,
      headline: isEn ? "LARGE AMOUNTS OF WATER" : "OBILICA VODE",
      detail: isEn
        ? "Cool battery · Reignition risk!"
        : "Hlajenje · Nevarnost ponovnega vžiga!",
      severity: "warning",
      targetTab: "response",
      tag: isEn ? "COOL" : "HLAJENJE",
    };
  }

  // 11. Water-sensitive / foam-reactive guides without Kemler X (137, 155, 156, 157)
  if (
    guideNum === 137 ||
    guideNum === 155 ||
    guideNum === 156 ||
    guideNum === 157
  ) {
    return {
      key: "extinguishing",
      label,
      headline: isEn ? "DRY CHEM / CO₂ (CAUTION)" : "PRAH / CO₂ (PAZI VODO)",
      detail: isEn
        ? "Water/foam may react with material"
        : "Voda ali pena lahko reagira s snovjo",
      severity: "warning",
      targetTab: "response",
      tag: isEn ? "WARN" : "POZOR",
    };
  }

  // 12. Alcohol-resistant foam preferred (Guides 127, 129, 131, 132, 134, 153, 154, 160)
  const hasArFoam = /alcohol-resistant foam/i.test(fireEn);
  const hasRegFoam = /regular foam/i.test(fireEn);
  const lowFlashPoint = /very low flash point/i.test(fireEn);
  const noSolidStream = /avoid aiming straight or solid streams/i.test(fireEn);

  if (hasArFoam && !hasRegFoam) {
    const invisibleEthanol = un === "1170";
    return {
      key: "extinguishing",
      label,
      headline: isEn ? "AR FOAM / DRY CHEM" : "ALK. PENA / PRAH",
      detail: invisibleEthanol
        ? isEn
          ? "Invisible flame! Also CO₂ / water fog"
          : "Neviden plamen! Tudi CO₂ / vodna megla"
        : noSolidStream
          ? isEn
            ? "Also CO₂ / fog · No solid water stream"
            : "Tudi CO₂ / megla · Ne polni curek"
          : isEn
            ? "Also CO₂ or water spray"
            : "Tudi CO₂ ali vodna megla",
      severity: lowFlashPoint ? "warning" : "info",
      targetTab: "response",
      tag: isEn ? "AR FOAM" : "PENA",
    };
  }

  // 13. Flammable liquids – regular / AR foam + dry chemical (Guides 128, 130)
  if (lowFlashPoint && hasRegFoam) {
    return {
      key: "extinguishing",
      label,
      headline: isEn ? "FOAM / DRY CHEM / CO₂" : "PENA / PRAH / CO₂",
      detail: isEn
        ? "Water fog · Avoid solid water stream"
        : "Vodna megla · Ne polni curek vode",
      severity: "warning",
      targetTab: "response",
      tag: isEn ? "FOAM" : "PENA",
    };
  }

  // 14. Water spray / flooding preferred (Guides 136, 145, 146, 148)
  if (
    guideNum === 136 ||
    guideNum === 145 ||
    guideNum === 146 ||
    guideNum === 148 ||
    /water spray or fog is preferred/i.test(fireEn)
  ) {
    return {
      key: "extinguishing",
      label,
      headline: isEn ? "WATER SPRAY / FLOOD" : "VODNA MEGLA / VODA",
      detail:
        guideNum === 136
          ? isEn
            ? "Water spray, wet sand or wet earth"
            : "Vodna megla, moker pesek ali zemlja"
          : isEn
            ? "Preferred · Small fire: dry chem / CO₂"
            : "Priporočeno · Manjši: prah ali CO₂",
      severity: "info",
      targetTab: "response",
      tag: isEn ? "WATER" : "VODA",
    };
  }

  // 15. Surrounding fire only (Guides 120, 172)
  if (
    guideNum === 120 ||
    guideNum === 172 ||
    (/suitable for type of surrounding fire/i.test(fireEn) &&
      !/small fire/i.test(fireEn))
  ) {
    return {
      key: "extinguishing",
      label,
      headline: isEn ? "MATCH SURROUNDING FIRE" : "GLEDE NA OKOLIŠKI POŽAR",
      detail: isEn
        ? "Do not aim water directly at source"
        : "Ne usmerjaj vode neposredno na izvor",
      severity: "info",
      targetTab: "response",
    };
  }

  // 16. General multi-agent ERG fire response
  const hasDryChem = /dry chemical/i.test(fireEn);
  const hasCo2 = /\bco2\b/i.test(fireEn);
  const hasWaterSpray = /water spray|flood/i.test(fireEn);
  const hasFoam = hasRegFoam || hasArFoam;
  const hasDrySand = /soda ash|lime|\bsand\b/i.test(fireEn);

  const agents: string[] = [];
  if (hasDryChem) agents.push(isEn ? "DRY CHEM" : "PRAH");
  if (hasCo2) agents.push("CO₂");
  if (hasFoam) agents.push(isEn ? "FOAM" : "PENA");
  if (hasWaterSpray && agents.length < 3) {
    agents.push(isEn ? "WATER FOG" : "VODNA MEGLA");
  }
  if (hasDrySand && agents.length < 3) {
    agents.push(isEn ? "SAND / LIME" : "PESEK / APNO");
  }

  if (agents.length > 0) {
    return {
      key: "extinguishing",
      label,
      headline: agents.slice(0, 3).join(" / "),
      detail: hasWaterSpray
        ? isEn
          ? "Large fire: water spray, fog or foam"
          : "Večji požar: vodna megla ali pena"
        : isEn
          ? "Adapt agent to surrounding fire"
          : "Prilagodi vrsti okoliškega požara",
      severity: "info",
      targetTab: "response",
    };
  }

  return {
    key: "extinguishing",
    label,
    headline: isEn ? "CHECK ERG GUIDE" : "GLEJ ERG VODIČ",
    detail: isEn
      ? "Use agent suitable for surrounding fire"
      : "Izberi sredstvo glede na vrsto požara",
    severity: "info",
    targetTab: "response",
  };
}

function buildPpeTile(
  detail: SubstanceDetail,
  lang: ContentLanguage
): CrisisSummaryTile {
  const isEn = lang === "en";
  const { substance, guide } = detail;
  const un = substance.un_number.trim();
  const guideNum = guide?.guide_number ?? substance.erg_guide_id;
  const ppeEn = guide?.protective_clothing_en ?? "";
  const label = isEn ? "PROTECTIVE GEAR" : "ZAŠČITNA OPREMA";

  // 1. Chemical protective clothing + SCBA
  if (/chemical protective clothing/i.test(ppeEn)) {
    const isCryo = /refrigerated\/cryogenic/i.test(ppeEn);
    const isPhosphorus = guideNum === 136 && un === "1381";
    return {
      key: "ppe",
      label,
      headline: isEn ? "SCBA + CHEMICAL SUIT" : "IDA + KEMIČNA OBLEKA",
      detail: isPhosphorus
        ? isEn
          ? "Aluminized suit for direct contact"
          : "Aluminizirana obleka pri stiku"
        : isCryo
          ? isEn
            ? "Cryo: thermal gear · Fire: turnout"
            : "Kriogeno: termo · Požar: gasilska"
          : isEn
            ? "When no fire · Turnout gear if fire"
            : "Brez požara · Ob požaru gasilska + IDA",
      severity: "warning",
      targetTab: "ppe",
      tag: isEn ? "CHEM" : "KEMIČNA",
    };
  }

  // 2. Biohazard / Infectious substances (Guide 158)
  if (guideNum === 158 || /\btyvek\b|\bn95\b/i.test(ppeEn)) {
    return {
      key: "ppe",
      label,
      headline: isEn ? "SCBA / N95 + TYVEK" : "IDA / FFP3 + TYVEK",
      detail: isEn
        ? "Faceshield, fluid-resistant gloves"
        : "Vizir in neprepustne rokavice",
      severity: "warning",
      targetTab: "ppe",
      tag: "BIO",
    };
  }

  // 3. External radiation exposure warning (Guides 163, 164, 165)
  if (/not external radiation/i.test(ppeEn)) {
    return {
      key: "ppe",
      label,
      headline: isEn ? "SCBA + TURNOUT GEAR" : "IDA + GASILSKA OBLEKA",
      detail: isEn
        ? "NO protection vs external radiation!"
        : "NE ščiti pred zunanjim sevanjem!",
      severity: "warning",
      targetTab: "ppe",
      tag: "RAD",
    };
  }

  // 4. Molten aluminum / flame-retardant gear (Guide 169)
  if (guideNum === 169 || /flame-retardant/i.test(ppeEn)) {
    return {
      key: "ppe",
      label,
      headline: isEn ? "SCBA + FLAME-RETARDANT" : "IDA + OGNJEVARNA OBLEKA",
      detail: isEn
        ? "Faceshield, helmet, gloves – molten!"
        : "Vizir, čelada, rokavice – talina!",
      severity: "warning",
      targetTab: "ppe",
      tag: isEn ? "THERMAL" : "TERMO",
    };
  }

  // 5. Cryogenic / thermal protective clothing (Guides 115, 120)
  if (/refrigerated\/cryogenic/i.test(ppeEn)) {
    return {
      key: "ppe",
      label,
      headline: isEn ? "SCBA + TURNOUT / CRYO" : "IDA + GASILSKA / TERMO",
      detail: isEn
        ? "Thermal protection for cryo liquids"
        : "Termo zaščita za kriogene tekočine",
      severity: "warning",
      targetTab: "ppe",
      tag: isEn ? "CRYO" : "KRIO",
    };
  }

  // 6. Standard SCBA + structural firefighters' protective clothing
  const adequateLowRad = /provide adequate protection\./i.test(ppeEn);
  return {
    key: "ppe",
    label,
    headline: isEn ? "SCBA + TURNOUT GEAR" : "IDA + GASILSKA OBLEKA",
    detail: adequateLowRad
      ? isEn
        ? "Adequate for low-level radiation"
        : "Zadostna zaščita pri nizkem sevanju"
      : isEn
        ? "Thermal · Limited chemical protection"
        : "Termična · Omejena kemična zaščita",
    severity: "info",
    targetTab: "ppe",
    tag: isEn ? "SCBA" : "IDA",
  };
}

function buildIsolationTile(
  detail: SubstanceDetail,
  tihSelection: TihSelection,
  lang: ContentLanguage
): CrisisSummaryTile {
  const isEn = lang === "en";
  const { guide, greenDistances } = detail;
  const zones = computeSafetyZones(
    guide,
    greenDistances,
    "spill",
    tihSelection,
    lang
  );
  const label = isEn ? "ISOLATION" : "IZOLACIJA";
  const isoText = formatDistanceMetric(zones.redRadiusM, lang);

  if (greenDistances.length > 0) {
    const sizeText =
      tihSelection.spillSize === "large"
        ? isEn
          ? "large"
          : "veliko"
        : isEn
          ? "small"
          : "majhno";
    const timeText =
      tihSelection.timeOfDay === "night"
        ? isEn
          ? "night"
          : "noč"
        : isEn
          ? "day"
          : "dan";

    const detailLine =
      zones.evacuationRadiusM !== null
        ? isEn
          ? `Protect ${formatDistanceMetric(zones.evacuationRadiusM, lang)} (${sizeText}, ${timeText})`
          : `Zaščita ${formatDistanceMetric(zones.evacuationRadiusM, lang)} (${sizeText}, ${timeText})`
        : isEn
          ? `TIH immediate (${sizeText} spill)`
          : `TIH takojšnja (${sizeText} razlitje)`;

    return {
      key: "isolation",
      label,
      headline: isoText,
      detail: detailLine,
      severity: "tih",
      targetTab: "ppe",
      tag: "TIH",
    };
  }

  const severity: CrisisSeverity =
    zones.redRadiusM >= 500
      ? "danger"
      : zones.redRadiusM >= 100
        ? "warning"
        : "info";

  let detailLine: string;
  if (zones.parsedErg.fireEvacM !== null) {
    detailLine = isEn
      ? `All directions · Fire: ${formatDistanceMetric(zones.parsedErg.fireEvacM, lang)}`
      : `V vse smeri · Požar: ${formatDistanceMetric(zones.parsedErg.fireEvacM, lang)}`;
  } else if (zones.parsedErg.largeSpillEvacM !== null) {
    detailLine = isEn
      ? `All directions · Large: ${formatDistanceMetric(zones.parsedErg.largeSpillEvacM, lang)}`
      : `V vse smeri · Večje: ${formatDistanceMetric(zones.parsedErg.largeSpillEvacM, lang)}`;
  } else {
    detailLine = isEn
      ? "Immediate isolation all directions"
      : "Takojšnja izolacija v vse smeri";
  }

  return {
    key: "isolation",
    label,
    headline: isoText,
    detail: detailLine,
    severity,
    targetTab: "ppe",
    tag: guide ? `ERG ${guide.guide_number}` : "ERG",
  };
}

interface DetectedHazard {
  id: string;
  headlineSl: string;
  headlineEn: string;
  shortSl: string;
  shortEn: string;
  fallbackDetailSl: string;
  fallbackDetailEn: string;
  tagSl: string;
  tagEn: string;
  severity: CrisisSeverity;
}

const GAS_BLEVE_GUIDES = new Set([
  115, 116, 117, 118, 119, 120, 122, 123, 124, 125, 126, 168, 173, 174,
]);
const WATER_REACTIVE_GUIDES = new Set([137, 138, 139, 144, 155, 156, 157, 166]);
const RADIOACTIVE_GUIDES = new Set([161, 162, 163, 164, 165, 166]);
const PEROXIDE_GUIDES = new Set([145, 146, 148]);
const SELF_REACTIVE_GUIDES = new Set([149, 150]);
const PYROPHORIC_GUIDES = new Set([135, 136]);
const OXIDIZER_GUIDES = new Set([122, 124, 140, 141, 142, 143, 144]);
const FLAMMABLE_LIQUID_GUIDES = new Set([127, 128, 129, 130, 131, 132]);
const FLAMMABLE_SOLID_GUIDES = new Set([133, 134, 170]);
const FLAMMABLE_GAS_GUIDES = new Set([115, 116, 117, 118, 119, 168, 174]);
const TOXIC_GUIDES = new Set([
  117, 119, 123, 124, 125, 131, 134, 136, 139, 141, 142, 151, 152, 153, 154,
  155, 156, 157, 173,
]);
const CORROSIVE_GUIDES = new Set([
  118, 124, 125, 132, 134, 136, 137, 153, 154, 155, 156, 157, 166,
]);

function buildHazardTile(
  detail: SubstanceDetail,
  lang: ContentLanguage
): CrisisSummaryTile {
  const isEn = lang === "en";
  const { substance, guide, kemler, greenDistances } = detail;
  const guideNum = guide?.guide_number ?? substance.erg_guide_id;
  const adrClass = (substance.adr_class ?? "").trim();
  const hasX = hasKemlerWaterX(substance.kemler_hin);
  const reactsWithWater =
    hasX ||
    kemler?.reacts_with_water === 1 ||
    WATER_REACTIVE_GUIDES.has(guideNum);
  const isTih = substance.is_tih_green === 1 || greenDistances.length > 0;
  const isPoly =
    substance.has_polymerization === 1 || SELF_REACTIVE_GUIDES.has(guideNum);
  const isExplosive =
    adrClass.startsWith("1") ||
    guideNum === 112 ||
    guideNum === 113 ||
    guideNum === 114;
  const isBleve = adrClass.startsWith("2") || GAS_BLEVE_GUIDES.has(guideNum);
  const isRadioactive =
    adrClass.startsWith("7") || RADIOACTIVE_GUIDES.has(guideNum);
  const isPeroxide = adrClass === "5.2" || PEROXIDE_GUIDES.has(guideNum);
  const isPyrophoric = adrClass === "4.2" || PYROPHORIC_GUIDES.has(guideNum);
  const isBattery = guideNum === 147;
  const isInfectious = adrClass === "6.2" || guideNum === 158;
  const isOxidizer = adrClass === "5.1" || OXIDIZER_GUIDES.has(guideNum);
  const isFlammableGas = FLAMMABLE_GAS_GUIDES.has(guideNum);
  const isFlammableLiquid =
    adrClass === "3" || FLAMMABLE_LIQUID_GUIDES.has(guideNum);
  const isFlammableSolid =
    adrClass === "4.1" || FLAMMABLE_SOLID_GUIDES.has(guideNum);
  const isToxic = adrClass === "6.1" || TOXIC_GUIDES.has(guideNum);
  const isCorrosive = adrClass === "8" || CORROSIVE_GUIDES.has(guideNum);
  const isMolten = guideNum === 169;

  const detected: DetectedHazard[] = [];

  // Ordered by immediate operational danger to incident commander
  if (isExplosive) {
    detected.push({
      id: "explosive",
      headlineSl: "EKSPLOZIVNOST",
      headlineEn: "EXPLOSIVE HAZARD",
      shortSl: "Eksplozivno",
      shortEn: "Explosive",
      fallbackDetailSl: "Nevarnost množične detonacije",
      fallbackDetailEn: "Mass detonation & fragment risk",
      tagSl: "EKSPL.",
      tagEn: "EXPL.",
      severity: "danger",
    });
  }

  if (isTih) {
    detected.push({
      id: "tih",
      headlineSl: "TIH – STRUPEN VDIH",
      headlineEn: "TIH – TOXIC INHALATION",
      shortSl: "TIH (strup. vdih)",
      shortEn: "TIH gas",
      fallbackDetailSl: "Smrtno nevarni strupeni hlapi/plini",
      fallbackDetailEn: "Fatal toxic inhalation vapor/gas",
      tagSl: "TIH",
      tagEn: "TIH",
      severity: "danger",
    });
  }

  if (reactsWithWater) {
    detected.push({
      id: "water",
      headlineSl: hasX ? "VODOREAKTIVNO (X)" : "VODOREAKTIVNO",
      headlineEn: hasX ? "WATER-REACTIVE (X)" : "WATER-REACTIVE",
      shortSl: hasX ? "Vodoreaktivno (X)" : "Vodoreaktivno",
      shortEn: hasX ? "Water-reactive (X)" : "Water-reactive",
      fallbackDetailSl: "Burna reakcija z vodo – sprošča pline",
      fallbackDetailEn: "Violent reaction with water",
      tagSl: hasX ? "X VODA" : "VODA!",
      tagEn: hasX ? "X H₂O" : "H₂O!",
      severity: "danger",
    });
  }

  if (isPoly) {
    detected.push({
      id: "poly",
      headlineSl: "POLIMERIZACIJA (P)",
      headlineEn: "POLYMERIZATION (P)",
      shortSl: "Polimerizacija (P)",
      shortEn: "Polymerization (P)",
      fallbackDetailSl: "Eksplozivna reakcija pri segrevanju",
      fallbackDetailEn: "Explosive reaction when heated",
      tagSl: "P",
      tagEn: "P",
      severity: "danger",
    });
  }

  if (isRadioactive) {
    detected.push({
      id: "radioactive",
      headlineSl: "RADIOAKTIVNOST",
      headlineEn: "RADIOACTIVE",
      shortSl: "Radioaktivno",
      shortEn: "Radioactive",
      fallbackDetailSl: "Ionizirajoče sevanje in kontaminacija",
      fallbackDetailEn: "Radiation & contamination hazard",
      tagSl: "RAD",
      tagEn: "RAD",
      severity: "danger",
    });
  }

  if (isPeroxide) {
    detected.push({
      id: "peroxide",
      headlineSl: "EKSPLOZIVNI RAZPAD",
      headlineEn: "EXPLOSIVE DECOMP.",
      shortSl: "Organski peroksid",
      shortEn: "Organic peroxide",
      fallbackDetailSl: "Občutljivo na toploto in trenje",
      fallbackDetailEn: "Heat, shock & friction sensitive",
      tagSl: "5.2",
      tagEn: "5.2",
      severity: "danger",
    });
  }

  if (isBleve) {
    detected.push({
      id: "bleve",
      headlineSl: isFlammableGas ? "BLEVE / VNETLJIV PLIN" : "BLEVE / TLAK POSOD",
      headlineEn: isFlammableGas ? "BLEVE / FLAMMABLE GAS" : "BLEVE / PRESSURIZED",
      shortSl: "BLEVE",
      shortEn: "BLEVE",
      fallbackDetailSl: "Posode lahko ob segrevanju počijo",
      fallbackDetailEn: "Containers may rupture violently",
      tagSl: "BLEVE",
      tagEn: "BLEVE",
      severity: isFlammableGas ? "danger" : "warning",
    });
  }

  if (isPyrophoric) {
    detected.push({
      id: "pyrophoric",
      headlineSl: "SAMOVŽIGLJIVO",
      headlineEn: "SPONTANEOUS IGNITION",
      shortSl: "Samovžig",
      shortEn: "Pyrophoric",
      fallbackDetailSl: "Vžig ob stiku z zrakom",
      fallbackDetailEn: "May ignite on contact with air",
      tagSl: "4.2",
      tagEn: "4.2",
      severity: "danger",
    });
  }

  if (isBattery) {
    detected.push({
      id: "battery",
      headlineSl: "TERMIČNI POBEG",
      headlineEn: "THERMAL RUNAWAY",
      shortSl: "Termični pobeg",
      shortEn: "Thermal runaway",
      fallbackDetailSl: "Strupeni plini in ponovni vžig",
      fallbackDetailEn: "Toxic off-gassing & reignition",
      tagSl: "LI-ION",
      tagEn: "LI-ION",
      severity: "warning",
    });
  }

  if (isInfectious) {
    detected.push({
      id: "infectious",
      headlineSl: "KUŽNA / BIO NEVARNOST",
      headlineEn: "INFECTIOUS / BIOHAZARD",
      shortSl: "Bio nevarnost",
      shortEn: "Biohazard",
      fallbackDetailSl: "Nevarnost okužbe pri stiku/vdihu",
      fallbackDetailEn: "Infection hazard on exposure",
      tagSl: "BIO",
      tagEn: "BIO",
      severity: "warning",
    });
  }

  if (isOxidizer) {
    detected.push({
      id: "oxidizer",
      headlineSl: "OKSIDANT",
      headlineEn: "OXIDIZER",
      shortSl: "Oksidant",
      shortEn: "Oxidizer",
      fallbackDetailSl: "Močno pospešuje gorenje",
      fallbackDetailEn: "Accelerates burning violently",
      tagSl: "5.1",
      tagEn: "5.1",
      severity: "warning",
    });
  }

  if (isFlammableLiquid) {
    detected.push({
      id: "flam_liq",
      headlineSl: "VNETLJIVA TEKOČINA",
      headlineEn: "FLAMMABLE LIQUID",
      shortSl: "Vnetljivo",
      shortEn: "Flammable",
      fallbackDetailSl: "Eksplozivne pare · Vžig na daljavo",
      fallbackDetailEn: "Explosive vapors · Flashback risk",
      tagSl: "VNET.",
      tagEn: "FLAM.",
      severity: "warning",
    });
  } else if (isFlammableSolid) {
    detected.push({
      id: "flam_sol",
      headlineSl: guideNum === 170 ? "GORLJIVE KOVINE" : "VNETLJIVA TRDNINA",
      headlineEn: guideNum === 170 ? "COMBUSTIBLE METALS" : "FLAMMABLE SOLID",
      shortSl: "Vnetljivo",
      shortEn: "Flammable",
      fallbackDetailSl:
        guideNum === 170
          ? "Eksplozivni prah in vodik z vodo"
          : "Hitro gorenje, nevarnost iskrenja",
      fallbackDetailEn:
        guideNum === 170
          ? "Dust explosion & hydrogen with water"
          : "Burns rapidly, spark sensitive",
      tagSl: "4.1",
      tagEn: "4.1",
      severity: "warning",
    });
  } else if (isFlammableGas) {
    detected.push({
      id: "flam_gas",
      headlineSl: "VNETLJIV PLIN",
      headlineEn: "FLAMMABLE GAS",
      shortSl: "Vnetljiv plin",
      shortEn: "Flammable gas",
      fallbackDetailSl: "Eksplozivna zmes z zrakom",
      fallbackDetailEn: "Explosive gas-air mixture",
      tagSl: "PLIN",
      tagEn: "GAS",
      severity: "warning",
    });
  }

  if (isToxic) {
    detected.push({
      id: "toxic",
      headlineSl: "STRUPENA SNOV",
      headlineEn: "TOXIC HAZARD",
      shortSl: "Strupeno",
      shortEn: "Toxic",
      fallbackDetailSl: "Zastrupitev pri vdihu ali stiku",
      fallbackDetailEn: "Toxic by inhalation or contact",
      tagSl: "6.1",
      tagEn: "6.1",
      severity: "warning",
    });
  }

  if (isCorrosive) {
    detected.push({
      id: "corrosive",
      headlineSl: "JEDKA SNOV",
      headlineEn: "CORROSIVE",
      shortSl: "Jedko",
      shortEn: "Corrosive",
      fallbackDetailSl: "Hude opekline kože in oči",
      fallbackDetailEn: "Severe skin & eye burns",
      tagSl: "8",
      tagEn: "8",
      severity: "warning",
    });
  }

  if (isMolten) {
    detected.push({
      id: "molten",
      headlineSl: "TALINA / PARNA EKSPL.",
      headlineEn: "MOLTEN / STEAM EXPL.",
      shortSl: "Talina",
      shortEn: "Molten",
      fallbackDetailSl: "Ekstremna vročina · Eksplozija z vodo",
      fallbackDetailEn: "Extreme heat · Explodes with water",
      tagSl: "VROČE",
      tagEn: "HOT",
      severity: "danger",
    });
  }

  const label = isEn ? "KEY HAZARD" : "KLJUČNA NEVARNOST";

  if (detected.length > 0) {
    const primary = detected[0];
    const secondaryTags = detected
      .slice(1)
      .filter((item) => !(primary.id === "bleve" && isFlammableGas && item.id === "flam_gas"))
      .slice(0, 3)
      .map((item) => (isEn ? item.shortEn : item.shortSl));

    const detailLine =
      secondaryTags.length > 0
        ? secondaryTags.join(" · ")
        : isEn
          ? primary.fallbackDetailEn
          : primary.fallbackDetailSl;

    return {
      key: "hazard",
      label,
      headline: isEn ? primary.headlineEn : primary.headlineSl,
      detail: detailLine,
      severity: primary.severity,
      targetTab: "hazards",
      tag: isEn ? primary.tagEn : primary.tagSl,
    };
  }

  // Fallback for remaining low/special guides (111, 159, 160, 171, 172)
  if (guideNum === 111) {
    return {
      key: "hazard",
      label,
      headline: isEn ? "UNIDENTIFIED CARGO" : "NEZNAN TOVOR",
      detail: isEn
        ? "Treat as high hazard until identified"
        : "Obravnavaj kot visoko nevarnost",
      severity: "warning",
      targetTab: "hazards",
      tag: "ERG 111",
    };
  }

  if (guideNum === 159) {
    return {
      key: "hazard",
      label,
      headline: isEn ? "IRRITATING SUBSTANCE" : "DRAŽLJIVA SNOV",
      detail: isEn
        ? "Irritating/toxic fumes in fire"
        : "Draži oči, kožo in dihalne poti",
      severity: "info",
      targetTab: "hazards",
    };
  }

  if (guideNum === 160) {
    return {
      key: "hazard",
      label,
      headline: isEn ? "TOXIC FIRE FUMES" : "STRUPENI PLINI OB POŽARU",
      detail: isEn
        ? "Halogenated solvent · Anesthetic vapor"
        : "Halogenirano topilo · Omamni hlapi",
      severity: "warning",
      targetTab: "hazards",
    };
  }

  if (guideNum === 172) {
    return {
      key: "hazard",
      label,
      headline: isEn ? "TOXIC METAL VAPOR" : "STRUPENI HLAPI KOVINE",
      detail: isEn
        ? "Corrosive to aluminum · Toxic vapor"
        : "Razjeda aluminij · Strupeni hlapi",
      severity: "warning",
      targetTab: "hazards",
    };
  }

  return {
    key: "hazard",
    label,
    headline: isEn ? "MODERATE HAZARD" : "ZMERNA NEVARNOST",
    detail: isEn
      ? "Toxic or irritating fumes when heated"
      : "Strupeni ali dražljivi plini ob požaru",
    severity: "info",
    targetTab: "hazards",
  };
}

/**
 * Generates the 30-second high-contrast crisis summary (4 operational tiles)
 * for the incident commander from offline ADR, Kemler, ERG, and TIH data.
 */
export function buildCrisisSummary(
  detail: SubstanceDetail,
  options?: {
    language?: ContentLanguage;
    tihSelection?: TihSelection;
  }
): CrisisSummary {
  const lang: ContentLanguage = options?.language === "en" ? "en" : "sl";
  const isEn = lang === "en";
  const tihSelection = options?.tihSelection ?? DEFAULT_TIH_SELECTION;

  const extinguishing = buildExtinguishingTile(detail, lang);
  const ppe = buildPpeTile(detail, lang);
  const isolation = buildIsolationTile(detail, tihSelection, lang);
  const hazard = buildHazardTile(detail, lang);

  return {
    title: isEn ? "30-SECOND CRISIS SUMMARY" : "30-SEKUNDNI KRIZNI POVZETEK",
    subtitle: isEn
      ? "Tap a tile to open full details"
      : "Tapni ploščico za podrobnosti",
    tiles: [extinguishing, ppe, isolation, hazard],
  };
}
