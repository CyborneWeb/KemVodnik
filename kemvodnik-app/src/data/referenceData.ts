/**
 * Authoritative Slovenian reference data for firefighting & hazmat response:
 * - Kemler (HIN) individual digit meanings (ADR 5.3.2.3)
 * - ADR Tunnel Restriction Codes (ADR 8.6.4)
 * - Slovenian emergency contacts (112, 113, Toksikologija UKC, URSZR, URSJV, PIC)
 */

export interface KemlerDigitInfo {
  symbol: string;
  shortLabel: string;
  meaningSl: string;
  isDanger?: boolean;
}

export const KEMLER_DIGITS: KemlerDigitInfo[] = [
  {
    symbol: "X",
    shortLabel: "PREPOVED VODE",
    meaningSl:
      "Predpona X: Snov NEVARNO reagira z vodo! Vode se ne sme uporabljati brez strokovne odobritve.",
    isDanger: true,
  },
  {
    symbol: "1",
    shortLabel: "Eksplozivnost",
    meaningSl:
      "Eksplozivnost snovi (razred 1). Pri prevozu eksplozivov se namesto klasične Kemlerjeve kode uporablja oznaka podrazreda in združljivostne skupine (npr. 1.5D).",
  },
  {
    symbol: "2",
    shortLabel: "Plin",
    meaningSl: "Sproščanje plina zaradi tlaka ali kemične reakcije.",
  },
  {
    symbol: "3",
    shortLabel: "Vnetljivost tekočin",
    meaningSl: "Vnetljivost tekočin (hlapov) in plinov ali samosegrevajoča se tekočina.",
  },
  {
    symbol: "4",
    shortLabel: "Vnetljivost trdnih",
    meaningSl: "Vnetljivost trdnih snovi ali samosegrevajoča se trdna snov.",
  },
  {
    symbol: "5",
    shortLabel: "Oksidativnost",
    meaningSl: "Oksidativni učinek (pospešuje gorenje).",
  },
  {
    symbol: "6",
    shortLabel: "Strupenost",
    meaningSl: "Strupenost ali nevarnost okužbe.",
  },
  {
    symbol: "7",
    shortLabel: "Radioaktivnost",
    meaningSl: "Radioaktivnost (ionizirajoče sevanje).",
  },
  {
    symbol: "8",
    shortLabel: "Jedkost",
    meaningSl: "Jedkost (kemične opekline, poškodbe tkiva in opreme).",
  },
  {
    symbol: "9",
    shortLabel: "Burna reakcija",
    meaningSl:
      "Nevarnost spontane burne reakcije (eksplozija, razpad ali polimerizacija z veliko toplote).",
  },
  {
    symbol: "0",
    shortLabel: "Brez dodatne nev.",
    meaningSl: "Brez dodatne nevarnosti (uporablja se, kadar zadostuje ena sama števka, npr. 30, 80).",
  },
];

export interface KemlerBreakdownPart {
  symbol: string;
  role: string;
  meaningSl: string;
  isDanger?: boolean;
}

/**
 * Breaks any Kemler/HIN string (e.g. 'X88', '336', '688', '1.5D') into readable Slovenian digit meanings.
 */
export function decodeKemlerDigits(code: string): KemlerBreakdownPart[] {
  const clean = code.trim().toUpperCase();
  if (!clean) return [];

  // Class 1 explosive HIN format (e.g. 1.5D)
  if (/^1\.[1-6][A-Z]$/.test(clean)) {
    return [
      {
        symbol: clean,
        role: "Razred 1 (Eksplozivi)",
        meaningSl: `Oznaka podrazreda eksploziva (${clean.slice(0, 3)}) in združljivostne skupine (${clean.slice(3)}). Glejte ERG Vodič 112/114.`,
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
      role: "Posebno opozorilo",
      meaningSl: xInfo.meaningSl,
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
        role: "Podvojena števka",
        meaningSl: `Okrepljena nevarnost: ${info.shortLabel.toLowerCase()} (${info.meaningSl})`,
        isDanger: ch === "6" || ch === "8" || ch === "3" || ch === "5",
      });
    } else {
      const role = i === 0 ? "Glavna nevarnost" : "Dodatna nevarnost";
      parts.push({
        symbol: ch,
        role,
        meaningSl: info.meaningSl,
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
