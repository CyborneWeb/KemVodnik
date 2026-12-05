/**
 * Authoritative offline reference data for firefighting & hazmat response:
 * - Kemler (HIN) individual digit meanings (ADR 5.3.2.3, SL & EN)
 * - ADR Tunnel Restriction Codes (ADR 8.6.4)
 * - Verified emergency contacts by country (Slovenia, United States, Germany)
 */

import type { ContentLanguage } from "../types/models";

export interface KemlerDigitInfo {
  symbol: string;
  shortLabel: string;
  shortLabelEn: string;
  meaningSl: string;
  meaningEn: string;
  isDanger?: boolean;
}

export const KEMLER_DIGITS: KemlerDigitInfo[] = [
  {
    symbol: "X",
    shortLabel: "PREPOVED VODE",
    shortLabelEn: "NO WATER",
    meaningSl:
      "Predpona X: Snov NEVARNO reagira z vodo! Vode se ne sme uporabljati brez strokovne odobritve.",
    meaningEn:
      "Prefix X: Substance reacts DANGEROUSLY with water! Water may not be used except with expert approval.",
    isDanger: true,
  },
  {
    symbol: "1",
    shortLabel: "Eksplozivnost",
    shortLabelEn: "Explosive",
    meaningSl:
      "Eksplozivnost snovi (razred 1). Pri prevozu eksplozivov se namesto klasične Kemlerjeve kode uporablja oznaka podrazreda in združljivostne skupine (npr. 1.5D).",
    meaningEn:
      "Explosive substance (Class 1). Class 1 uses division and compatibility group codes (e.g. 1.5D) instead of standard Kemler numbers.",
  },
  {
    symbol: "2",
    shortLabel: "Plin",
    shortLabelEn: "Gas emission",
    meaningSl: "Sproščanje plina zaradi tlaka ali kemične reakcije.",
    meaningEn: "Emission of gas due to pressure or to chemical reaction.",
  },
  {
    symbol: "3",
    shortLabel: "Vnetljivost tekočin",
    shortLabelEn: "Flammable liquid",
    meaningSl:
      "Vnetljivost tekočin (hlapov) in plinov ali samosegrevajoča se tekočina.",
    meaningEn:
      "Flammability of liquids (vapours) and gases or self-heating liquid.",
  },
  {
    symbol: "4",
    shortLabel: "Vnetljivost trdnih",
    shortLabelEn: "Flammable solid",
    meaningSl: "Vnetljivost trdnih snovi ali samosegrevajoča se trdna snov.",
    meaningEn: "Flammability of solids or self-heating solid.",
  },
  {
    symbol: "5",
    shortLabel: "Oksidativnost",
    shortLabelEn: "Oxidizing",
    meaningSl: "Oksidativni učinek (pospešuje gorenje).",
    meaningEn: "Oxidizing (fire-intensifying) effect.",
  },
  {
    symbol: "6",
    shortLabel: "Strupenost",
    shortLabelEn: "Toxicity",
    meaningSl: "Strupenost ali nevarnost okužbe.",
    meaningEn: "Toxicity or risk of infection.",
  },
  {
    symbol: "7",
    shortLabel: "Radioaktivnost",
    shortLabelEn: "Radioactivity",
    meaningSl: "Radioaktivnost (ionizirajoče sevanje).",
    meaningEn: "Radioactivity (ionizing radiation).",
  },
  {
    symbol: "8",
    shortLabel: "Jedkost",
    shortLabelEn: "Corrosivity",
    meaningSl: "Jedkost (kemične opekline, poškodbe tkiva in opreme).",
    meaningEn: "Corrosivity (chemical burns, tissue and equipment damage).",
  },
  {
    symbol: "9",
    shortLabel: "Burna reakcija",
    shortLabelEn: "Violent reaction",
    meaningSl:
      "Nevarnost spontane burne reakcije (eksplozija, razpad ali polimerizacija z veliko toplote).",
    meaningEn:
      "Risk of spontaneous violent reaction (explosion, decomposition, or exothermic polymerization).",
  },
  {
    symbol: "0",
    shortLabel: "Brez dodatne nev.",
    shortLabelEn: "No secondary hazard",
    meaningSl:
      "Brez dodatne nevarnosti (uporablja se, kadar zadostuje ena sama števka, npr. 30, 80).",
    meaningEn:
      "No secondary hazard (placeholder when a single digit suffices, e.g. 30, 80).",
  },
];

export interface KemlerBreakdownPart {
  symbol: string;
  role: string;
  meaningSl: string;
  isDanger?: boolean;
}

/**
 * Breaks any Kemler/HIN string (e.g. 'X88', '336', '688', '1.5D') into readable digit meanings.
 */
export function decodeKemlerDigits(
  code: string,
  lang: ContentLanguage = "sl"
): KemlerBreakdownPart[] {
  const clean = code.trim().toUpperCase();
  if (!clean) return [];

  const isEn = lang === "en";

  // Class 1 explosive HIN format (e.g. 1.5D)
  if (/^1\.[1-6][A-Z]$/.test(clean)) {
    return [
      {
        symbol: clean,
        role: isEn ? "Class 1 (Explosives)" : "Razred 1 (Eksplozivi)",
        meaningSl: isEn
          ? `Explosive division (${clean.slice(0, 3)}) and compatibility group (${clean.slice(3)}). See ERG Guide 112/114.`
          : `Oznaka podrazreda eksploziva (${clean.slice(0, 3)}) in združljivostne skupine (${clean.slice(3)}). Glejte ERG Vodič 112/114.`,
        isDanger: true,
      },
    ];
  }

  const parts: KemlerBreakdownPart[] = [];
  let digits = clean;

  if (digits.startsWith("X")) {
    const xInfo = KEMLER_DIGITS.find((d) => d.symbol === "X")!;
    parts.push({
      symbol: "X",
      role: isEn ? "Special warning" : "Posebno opozorilo",
      meaningSl: isEn ? xInfo.meaningEn : xInfo.meaningSl,
      isDanger: true,
    });
    digits = digits.slice(1);
  }

  for (let i = 0; i < digits.length; i++) {
    const ch = digits[i];
    const info = KEMLER_DIGITS.find((d) => d.symbol === ch);
    if (!info) continue;

    // Detect doubled digit intensification (e.g. 33, 66, 88, 688)
    if (i > 0 && digits[i - 1] === ch && ch !== "0") {
      parts.push({
        symbol: `${ch}${ch}`,
        role: isEn ? "Doubled digit" : "Podvojena števka",
        meaningSl: isEn
          ? `Intensified hazard: ${info.shortLabelEn.toLowerCase()} (${info.meaningEn})`
          : `Okrepljena nevarnost: ${info.shortLabel.toLowerCase()} (${info.meaningSl})`,
        isDanger: ch === "6" || ch === "8" || ch === "3" || ch === "5",
      });
    } else {
      const role =
        i === 0
          ? isEn
            ? "Primary hazard"
            : "Glavna nevarnost"
          : isEn
            ? "Secondary hazard"
            : "Dodatna nevarnost";
      parts.push({
        symbol: ch,
        role,
        meaningSl: isEn ? info.meaningEn : info.meaningSl,
      });
    }
  }

  return parts;
}

export const TUNNEL_CODE_MEANINGS: Record<string, string> = {
  "(B)": "Prepovedan prehod skozi predore kategorij B, C, D in E.",
  "(B1000C)":
    "Prepovedan prehod skozi predore B (če skupna neto masa eksploziva > 1000 kg) ter C, D in E.",
  "(B/D)":
    "Prevoz v cisternah: prepovedan B, C, D, E. Drugi prevozi: prepovedan D in E.",
  "(B/E)":
    "Prevoz v cisternah: prepovedan B, C, D, E. Drugi prevozi: prepovedan E.",
  "(C)": "Prepovedan prehod skozi predore kategorij C, D in E.",
  "(C5000D)":
    "Prepovedan prehod skozi predore C (neto masa eksploziva > 5000 kg) ter D in E.",
  "(C/D)":
    "Prevoz v cisternah: prepovedan C, D, E. Drugi prevozi: prepovedan D in E.",
  "(C/E)":
    "Prevoz v cisternah: prepovedan C, D, E. Drugi prevozi: prepovedan E.",
  "(D)": "Prepovedan prehod skozi predore kategorij D in E.",
  "(D/E)":
    "Prevoz v cisternah ali v razsutem stanju: prepovedan D in E. Drugi prevozi: prepovedan E.",
  "(E)": "Prepovedan prehod skozi predore kategorije E.",
  "(-)": "Ni posebnih predorskih omejitev ADR.",
};

export function describeTunnelCode(code: string | null | undefined): string | null {
  if (!code) return null;
  return TUNNEL_CODE_MEANINGS[code.trim().toUpperCase()] ?? null;
}

export type CountryCode = "SI" | "US" | "DE";

export const DEFAULT_COUNTRY: CountryCode = "SI";

export interface CountryInfo {
  code: CountryCode;
  nameSl: string;
  nativeName: string;
  flagLabel: string;
  summarySl: string;
}

export const COUNTRIES: CountryInfo[] = [
  {
    code: "SI",
    nameSl: "Slovenija",
    nativeName: "Slovenija",
    flagLabel: "SI",
    summarySl: "112 (ReCO/Gasilci/NMP/ELME) · 113 (Policija) · UKC Toksikologija · URSZR",
  },
  {
    code: "DE",
    nameSl: "Nemčija",
    nativeName: "Deutschland",
    flagLabel: "DE",
    summarySl: "112 (Feuerwehr/NMP) · 110 (Polizei) · Giftnotruf · 116 117 · BfS",
  },
  {
    code: "US",
    nameSl: "Združene države Amerike",
    nativeName: "United States",
    flagLabel: "US",
    summarySl: "911 (Fire/EMS/Police) · Poison Help · NRC · CHEMTREC",
  },
];

export interface EmergencyContact {
  id: string;
  number: string;
  dialNumber: string;
  nameSl: string;
  descriptionSl: string;
  priority: "critical" | "medical" | "agency";
}

export const SLOVENIAN_EMERGENCY_CONTACTS: EmergencyContact[] = [
  {
    id: "112",
    number: "112",
    dialNumber: "112",
    nameSl: "Center za obveščanje (ReCO)",
    descriptionSl:
      "Gasilci, nujna medicinska pomoč (NMP), ELME (Ekološki laboratorij z mobilno enoto), Civilna zaščita. Klic 24/7.",
    priority: "critical",
  },
  {
    id: "113",
    number: "113",
    dialNumber: "113",
    nameSl: "Policija",
    descriptionSl:
      "Zavarovanje območja nesreče, zapore prometa, evakuacija in varovanje kraja dogodka. Klic 24/7.",
    priority: "critical",
  },
  {
    id: "tox",
    number: "01 522 52 83",
    dialNumber: "+38615225283",
    nameSl: "Center za zastrupitve (UKC Ljubljana)",
    descriptionSl:
      "Center za klinično toksikologijo in farmakologijo – strokovni nasveti ob zastrupitvah s kemikalijami in zdravili.",
    priority: "medical",
  },
  {
    id: "urszr",
    number: "01 471 33 22",
    dialNumber: "+38614713322",
    nameSl: "URSZR – Uprava RS za zaščito in reševanje",
    descriptionSl:
      "Centralna služba za zaščito, reševanje in pomoč ob večjih nesrečah z nevarnimi snovmi.",
    priority: "agency",
  },
  {
    id: "ursjv",
    number: "01 472 11 00",
    dialNumber: "+38614721100",
    nameSl: "URSJV – Uprava RS za jedrsko varnost",
    descriptionSl:
      "Strokovna podpora in posredovanje pri dogodkih z radioaktivnimi snovmi (ADR razred 7).",
    priority: "agency",
  },
  {
    id: "pic",
    number: "1970",
    dialNumber: "1970",
    nameSl: "Prometno-informacijski center (PIC)",
    descriptionSl:
      "Informacije o zaporah cest, predorih in obvozih na avtocestnem omrežju RS.",
    priority: "agency",
  },
];

/**
 * Verified official United States emergency & hazmat numbers (U.S. DOT ERG 2024, HRSA, USCG/EPA).
 */
export const US_EMERGENCY_CONTACTS: EmergencyContact[] = [
  {
    id: "us-911",
    number: "911",
    dialNumber: "911",
    nameSl: "911 – Nujne službe (Fire / EMS / Police)",
    descriptionSl:
      "Enotna številka v ZDA za gasilce, nujno medicinsko pomoč (EMS), enote HAZMAT in policijo (v nasprotju z EU sta policija in gasilci na isti številki). Klic 24/7.",
    priority: "critical",
  },
  {
    id: "us-poison",
    number: "1-800-222-1222",
    dialNumber: "+18002221222",
    nameSl: "Poison Help (America's Poison Centers)",
    descriptionSl:
      "Nacionalna 24/7 linija za zastrupitve v ZDA – takojšnje strokovno svetovanje ob vdihavanju, stiku ali zaužitju kemikalij.",
    priority: "medical",
  },
  {
    id: "us-nrc",
    number: "1-800-424-8802",
    dialNumber: "+18004248802",
    nameSl: "National Response Center (NRC – USCG / EPA)",
    descriptionSl:
      "Zvezni center za obvezno prijavo izpustov in razlitij nafte, kemikalij, bioloških ter radioaktivnih snovi v okolje (naveden v ERG 2024). Klic 24/7.",
    priority: "agency",
  },
  {
    id: "us-chemtrec",
    number: "1-800-424-9300",
    dialNumber: "+18004249300",
    nameSl: "CHEMTREC (24/7 Hazmat tehnična podpora)",
    descriptionSl:
      "Tehnična podpora kemikov in dostop do varnostnih listov (SDS) za prometne nesreče z nevarnimi snovmi (vedno preverite tudi številko na prevoznem dokumentu).",
    priority: "agency",
  },
];

/**
 * Verified official Germany emergency & hazmat numbers (BBK, Charité Giftnotruf, BfS, KBV).
 */
export const GERMANY_EMERGENCY_CONTACTS: EmergencyContact[] = [
  {
    id: "de-112",
    number: "112",
    dialNumber: "112",
    nameSl: "Feuerwehr & Rettungsdienst (Gasilci in NMP)",
    descriptionSl:
      "Enotna številka za gasilce, reševalce in nujno medicinsko pomoč (24/7). Prek centra 112 se aktivirajo tudi enote za nevarne snovi in sistem TUIS.",
    priority: "critical",
  },
  {
    id: "de-110",
    number: "110",
    dialNumber: "110",
    nameSl: "Polizei (Policija)",
    descriptionSl:
      "V Nemčiji ima policija ločeno številko 110 (ne 113) – zavarovanje območja nesreče, zapore prometa in evakuacija. Klic 24/7.",
    priority: "critical",
  },
  {
    id: "de-giftnotruf",
    number: "030 19240",
    dialNumber: "+493019240",
    nameSl: "Giftnotruf Berlin (Charité – Center za zastrupitve)",
    descriptionSl:
      "24/7 strokovni nasveti ob zastrupitvah s kemikalijami. Opomba: Nemčija ima regionalne centre (običajno [omrežna skupina] 19240, npr. München 089 19240, Mainz 06131 19240).",
    priority: "medical",
  },
  {
    id: "de-116117",
    number: "116 117",
    dialNumber: "116117",
    nameSl: "Ärztlicher Bereitschaftsdienst (Dežurni zdravnik)",
    descriptionSl:
      "Dežurna zdravniška pomoč za nujna, a ne življenjsko ogrožajoča stanja (za življenjsko ogrožajoče primere in nesreče vedno kličite 112).",
    priority: "medical",
  },
  {
    id: "de-bfs",
    number: "+49 30 18333-0",
    dialNumber: "+4930183330",
    nameSl: "BfS – Bundesamt für Strahlenschutz",
    descriptionSl:
      "Nemški zvezni urad za varstvo pred sevanji (podpora pri dogodkih z radioaktivnimi snovmi – razred 7; takojšnje ukrepanje na terenu poteka prek 112).",
    priority: "agency",
  },
];

export const EMERGENCY_CONTACTS_BY_COUNTRY: Record<
  CountryCode,
  EmergencyContact[]
> = {
  SI: SLOVENIAN_EMERGENCY_CONTACTS,
  US: US_EMERGENCY_CONTACTS,
  DE: GERMANY_EMERGENCY_CONTACTS,
};

export function isCountryCode(value: unknown): value is CountryCode {
  return value === "SI" || value === "US" || value === "DE";
}

export function getCountryInfo(country: CountryCode): CountryInfo {
  return (
    COUNTRIES.find((c) => c.code === country) ??
    COUNTRIES[0]
  );
}

export function getEmergencyContacts(country: CountryCode): EmergencyContact[] {
  return EMERGENCY_CONTACTS_BY_COUNTRY[country] ?? SLOVENIAN_EMERGENCY_CONTACTS;
}

/**
 * Returns the primary critical emergency contact (112 for SI/DE, 911 for US)
 * used for the quick-call CTA on the Substance Detail Response tab.
 */
export function getPrimaryEmergencyContact(country: CountryCode): EmergencyContact {
  const list = getEmergencyContacts(country);
  return list[0];
}
