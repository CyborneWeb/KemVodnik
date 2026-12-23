export type Lang = "sl" | "en";
export type ThemeMode = "dark" | "light";

export interface ScreenItem {
  id: string;
  category: "search" | "detail" | "tools";
  darkImg: string;
  lightImg: string;
  title: Record<Lang, string>;
  subtitle: Record<Lang, string>;
  description: Record<Lang, string>;
  highlights: Record<Lang, string[]>;
  badge: Record<Lang, string>;
}

export const SCREENS: ScreenItem[] = [
  {
    id: "home",
    category: "search",
    darkImg: "./screenshots/home-dark.jpg",
    lightImg: "./screenshots/home-light.jpg",
    badge: { sl: "Začetni zaslon", en: "Home Screen" },
    title: {
      sl: "Interaktivna ADR oranžna tabla",
      en: "Interactive ADR Orange Plate",
    },
    subtitle: {
      sl: "Vnos Kemler kode, stikala X in 4-mestne UN številke",
      en: "Direct Kemler/HIN, water-reactive X & 4-digit UN input",
    },
    description: {
      sl: "Zvesta grafična ponazoritev evropske ADR oranžne table na začetnem zaslonu. Z enim dotikom izberite najpogostejše snovi na terenu (dizel, bencin, UNP, amoniak, klor, žveplova kislina) ali dostopajte do zadnjih ogledov.",
      en: "Authentic European ADR orange plate right on launch. Tap quick presets for common field incidents (diesel, petrol, LPG, ammonia, chlorine, sulfuric acid) or reopen recent lookups.",
    },
    highlights: {
      sl: [
        "Velik gumb X za predpono nevarne reakcije z vodo",
        "FTS5 iskanje (< 50 ms) odporno na šumnike (slovenščina & angleščina)",
        "Bližnjice za 6 najpogostejših intervencij in zadnjih 10 ogledov",
      ],
      en: [
        "Dedicated X toggle for violent water-reactivity prefix",
        "Instant FTS5 offline search (< 50 ms) in Slovenian & English",
        "6 quick incident presets plus automatic last-10 history",
      ],
    },
  },
  {
    id: "search",
    category: "search",
    darkImg: "./screenshots/search-dark.jpg",
    lightImg: "./screenshots/search-light.jpg",
    badge: { sl: "Iskanje UN 1203", en: "Instant UN Lookup" },
    title: {
      sl: "Takojšnji rezultati brez interneta",
      en: "Sub-50 ms Offline Results",
    },
    subtitle: {
      sl: "Dvojezični prikaz imena, ADR razreda, PG in ERG vodnika",
      en: "Bilingual substance name, ADR class, packing group & ERG guide",
    },
    description: {
      sl: "Že med vpisovanjem 4-mestne UN številke (z ohranjanjem vodilnih ničel, npr. 0004) ali dela imena se prikažejo zadetki z miniaturno oranžno tablo, ADR razredom, embalažno skupino in številko ERG vodnika.",
      en: "Results appear instantaneously as you type a 4-digit UN number (preserving leading zeros like 0004) or substance name, displaying the orange plate, ADR class, PG, and ERG guide.",
    },
    highlights: {
      sl: [
        "Ohranja vodilne ničle za eksplozive razreda 1 (npr. 0004)",
        "Prikaz slovenskega imena in angleškega podnaslova",
        "Jasne oznake ADR razreda, embalažne skupine in ERG vodnika",
      ],
      en: [
        "Preserves leading zeros for Class 1 explosives (e.g. 0004)",
        "Shows Slovenian primary name with English official subtitle",
        "At-a-glance ADR class, packing group & ERG guide chips",
      ],
    },
  },
  {
    id: "detail-hazards",
    category: "detail",
    darkImg: "./screenshots/detail-hazards-dark.jpg",
    lightImg: "./screenshots/detail-hazards-light.jpg",
    badge: { sl: "Zavihek 1 · Nevarnosti", en: "Tab 1 · Hazards" },
    title: {
      sl: "ADR klasifikacija, nalepke in nevarnosti",
      en: "ADR Classification, Placards & Hazards",
    },
    subtitle: {
      sl: "Uradne ADR 2025 nalepke, predorske kode in razčlenitev Kemlerja",
      en: "Official ADR 2025 placards, tunnel codes & Kemler breakdown",
    },
    description: {
      sl: "Glava snovi združuje oranžno tablo, ERG vodnik, ADR razred, embalažno skupino, predorsko omejitveno kodo, uradne ADR nalepke ter zložljiv krizni povzetek (Gašenje, Zaščitna oprema, Izolacija, Ključna nevarnost). Jezik (SL / EN) in ohranjanje prižganega zaslona sta na voljo v Nastavitvah.",
      en: "Each substance header unifies the orange plate, ERG guide, ADR class, packing group, tunnel restriction, official placards, and a collapsible crisis summary (Extinguishing, Protective Gear, Isolation, Key Hazard)—with SL/EN language and Keep Screen Awake configurable in Settings.",
    },
    highlights: {
      sl: [
        "Krizni povzetek za vodjo intervencije (4 pregledne ploščice s skokom na zavihke)",
        "Preklop SL / EN (izvirni ERG 2024 brez interneta) in ohranjanje prižganega zaslona v Nastavitvah",
        "Uradni rombi ADR nalepk, predorske kode ter opozorila za X, P in TIH",
      ],
      en: [
        "Incident commander crisis summary (4 clean tap-to-jump tiles)",
        "App-wide SL / EN switch to original ERG 2024 offline & Keep Screen Awake in Settings",
        "Official ADR 2025 placards, tunnel codes & high-visibility X / P / TIH banners",
      ],
    },
  },
  {
    id: "detail-protection",
    category: "detail",
    darkImg: "./screenshots/detail-protection-dark.jpg",
    lightImg: "./screenshots/detail-protection-light.jpg",
    badge: { sl: "Zavihek 2 · Zaščita", en: "Tab 2 · Protection" },
    title: {
      sl: "OVO, evakuacija in Zelena tabela (TIH)",
      en: "PPE, Evacuation & Green Table (TIH)",
    },
    subtitle: {
      sl: "Izključno metrične enote (m, km) in interaktivni TIH izračuni",
      en: "Pure metric distances (m, km) & interactive TIH controls",
    },
    description: {
      sl: "Pregled zahtevane osebne varovalne opreme (IDA, gasilska ali kemična zaščitna obleka), takojšnjih izolacijskih ter evakuacijskih razdalj in varnosti ljudi. Pri strupenih plinih (TIH) omogoča preklope Majhno/Veliko, Dan/Noč in Na kopnem/V vodi.",
      en: "Clear PPE recommendations (SCBA, turnout vs. chemical protective gear) and metric isolation/evacuation radii. For Toxic Inhalation Hazard (TIH) materials, toggle Small/Large spill, Day/Night, and Land/Water.",
    },
    highlights: {
      sl: [
        "537 metričnih zapisov Zelene tabele (ERG Tabela 1 in 2)",
        "Prikaz sproščenih strupenih plinov ob stiku z vodo (npr. H₂S, SO₂)",
        "Ločene razdalje za začetno izolacijo, večje razlitje in požar cisterne",
      ],
      en: [
        "537 metric Green Table entries (ERG Table 1 & Table 2)",
        "Lists toxic gases evolved upon contact with water (e.g. H₂S, SO₂)",
        "Distinct distances for initial isolation, large spills & tank fires",
      ],
    },
  },
  {
    id: "zones-map",
    category: "detail",
    darkImg: "./screenshots/zones-map-dark.jpg",
    lightImg: "./screenshots/zones-map-light.jpg",
    badge: { sl: "NOVO v1.4 · Skica con & Veter", en: "NEW v1.4 · Zone Map & Wind" },
    title: {
      sl: "Satelitska skica con, veter in deljenje",
      en: "Satellite Zone Sketch, Wind & Sharing",
    },
    subtitle: {
      sl: "Vreme (Open-Meteo), kompasna orientacija, vrtenje karte in deljenje za ReCO 112",
      en: "Live wind (Open-Meteo), compass arrow & heading-up rotation, ReCO 112 share",
    },
    description: {
      sl: "V celozaslonskem pogledu izriše rdečo, rumeno, zeleno in evakuacijsko cono v merilu z gladkim 60 FPS premikanjem in ščipom. Vašo lokacijo prikaže kot kompasno puščico s snopom pogleda (z opcijo vrtenja karte v smer pogleda), omogoča pridobitev vetra iz vremena ali usmerjanje s kompasom telefona ter deljenje PNG skice in poročila za ReCO 112.",
      en: "Draws Red, Yellow, Green, and Evacuation radii to scale with smooth 60 FPS GPU pan & pinch-zoom. Displays your position as a compass arrow with optional Heading-Up map rotation, fetches live weather wind or sets wind direction via phone compass, and shares a PNG sketch + structured report in one tap.",
    },
    highlights: {
      sl: [
        "Gumb »Pridobi veter« (vreme, internet) + »Veter s kompasom« (100 % offline) + ročna izbira",
        "Kompasna puščica vaše lokacije, vrtenje zemljevida v smer pogleda in gladko 60 FPS premikanje/ščip",
        "Deljenje PNG skice con in poročila za ReCO 112 / enote (z offline SMS predlogo)",
      ],
      en: [
        "Live weather wind fetch (requires internet) + offline Wind via Compass lock + manual chips",
        "Compass user direction arrow, Heading-Up map rotation & smooth 60 FPS GPU pan/pinch-zoom",
        "One-tap PNG zone sketch & structured report sharing (plus offline SMS clipboard fallback)",
      ],
    },
  },
  {
    id: "detail-actions",
    category: "detail",
    darkImg: "./screenshots/detail-actions-dark.jpg",
    lightImg: "./screenshots/detail-actions-light.jpg",
    badge: { sl: "Zavihek 3 · Ukrepi", en: "Tab 3 · Response" },
    title: {
      sl: "Gašenje, razlitje in prva pomoč",
      en: "Firefighting, Spill Control & First Aid",
    },
    subtitle: {
      sl: "Izpostavljena POZOR opozorila in klikljivi sklici ERG",
      en: "Highlighted CAUTION callouts & cross-linked ERG guides",
    },
    description: {
      sl: "Operativni postopki gašenja požara, omejevanja razlitja ali uhajanja ter prve pomoči z jasno izpostavljenimi POZOR in OPOMBA okviri, klikljivimi sklici na povezane ERG vodnike ter hitrim gumbom za klic 112.",
      en: "Actionable firefighting, spill containment, and first-aid procedures with high-contrast CAUTION callout boxes, clickable cross-references to linked ERG guides, and quick 112 emergency call access.",
    },
    highlights: {
      sl: [
        "Jasno ločeni sklopi: Gašenje požara, Razlitje/uhajanje, Prva pomoč",
        "Vizualno izpostavljeni okviri POZOR in OPOMBA",
        "Klikljivi sklici na povezane oranžne ERG vodnike v modalnem oknu",
      ],
      en: [
        "Structured sections for Fire, Spill/Leak, and First Aid",
        "High-contrast amber CAUTION / NOTE operational warnings",
        "In-place modal viewer for cross-referenced ERG guides",
      ],
    },
  },
  {
    id: "tools-kemler",
    category: "tools",
    darkImg: "./screenshots/tools-kemler-dark.jpg",
    lightImg: "./screenshots/tools-kemler-light.jpg",
    badge: { sl: "Orodja · Kemler (HIN)", en: "Tools · Kemler (HIN)" },
    title: {
      sl: "Rokavicam prijazen Kemler dekodirnik",
      en: "Glove-Friendly Kemler Decoder",
    },
    subtitle: {
      sl: "Velika tipkovnica in vseh 98 Kemlerjevih kod (ADR 5.3.2.3)",
      en: "Oversized keypad & all 98 Kemler codes (ADR 5.3.2.3)",
    },
    description: {
      sl: "Ko na cisterni vidite le zgornjo kodo nevarnosti, jo vnesite na veliki oranžni tipkovnici (≥ 48 dp), zasnovani za delo v gasilskih rokavicah. Aplikacija sproti dekodira pomen celotne kode in vsake posamezne števke.",
      en: "When only the upper hazard code is visible on a tanker, punch it into the glove-sized keypad (≥ 48 dp). KemVodnik decodes both the full Kemler code and each individual digit per ADR 5.3.2.3.",
    },
    highlights: {
      sl: [
        "Velike tipke (X, 0–9) z visokim kontrastom za delo v rokavicah",
        "Takojšnje filtriranje med vsemi 98 Kemlerjevimi kodami",
        "Referenčni seznam pomena posameznih števk po ADR 5.3.2.3",
      ],
      en: [
        "Oversized high-contrast keypad (X, 0–9) designed for fire gloves",
        "Live search & filter across all 98 official Kemler codes",
        "Complete ADR 5.3.2.3 digit-by-digit reference underneath",
      ],
    },
  },
  {
    id: "tools-placards",
    category: "tools",
    darkImg: "./screenshots/tools-placards-dark.jpg",
    lightImg: "./screenshots/tools-placards-light.jpg",
    badge: { sl: "Orodja · ADR Nalepke", en: "Tools · ADR Placards" },
    title: {
      sl: "Vsi ADR razredi 1–9 in predorske kode",
      en: "All ADR Classes 1–9 & Tunnel Codes",
    },
    subtitle: {
      sl: "Vizualni vodnik nevarnostnih rombov in omejitev v predorih",
      en: "Visual guide to hazard diamonds & tunnel restriction codes",
    },
    description: {
      sl: "Hiter vizualni pregled vseh ADR razredov in podrazredov nevarnosti (od eksplozivov razreda 1 do raznih nevarnih snovi razreda 9 in litijevih baterij 9A) ter tabela predorskih omejitvenih kod (B)–(E).",
      en: "Fast visual lookup of every ADR hazard class and subdivision (from Class 1 explosives through Class 9 & 9A lithium batteries), paired with the full tunnel restriction table (B)–(E).",
    },
    highlights: {
      sl: [
        "Avtentične grafike ADR 2025 nalepk za vseh 15+ razredov",
        "Kratki operativni opisi glavnih nevarnosti za vsak razred",
        "Referenčna tabela predorskih omejitvenih kod",
      ],
      en: [
        "Authentic ADR 2025 diamond graphics for all 15+ classes",
        "Concise operational hazard descriptions per class",
        "Built-in ADR tunnel restriction code reference chart",
      ],
    },
  },
  {
    id: "tools-emergency",
    category: "tools",
    darkImg: "./screenshots/tools-emergency-dark.jpg",
    lightImg: "./screenshots/tools-emergency-light.jpg",
    badge: { sl: "Orodja · Nujne št.", en: "Tools · Emergency" },
    title: {
      sl: "Nujne številke po državah (SI, DE, US)",
      en: "One-Tap Emergency Numbers (SI, DE, US)",
    },
    subtitle: {
      sl: "ReCO 112, Policija 113, UKC Toksikologija, URSZR, URSJV, PIC",
      en: "ReCO 112, Police 113, Poison Center, URSZR, URSJV & PIC",
    },
    description: {
      sl: "Neposreden klic (tel:) ključnih intervencijskih in strokovnih služb neposredno s terena. Privzeto je izbrana Slovenija (ELME/ReCO 112, UKC Toksikologija), v Nastavitvah pa lahko preklopite tudi na preverjene številke za Nemčijo (DE) ali ZDA (US) — neodvisno od jezika SL/EN.",
      en: "One-tap calling directly from the field to verified local emergency and toxicology agencies. Defaults to Slovenia (ReCO/ELME 112, UKC Poison Center) with selectable verified presets for Germany (DE) and USA (US)—independent of SL/EN language.",
    },
    highlights: {
      sl: [
        "Slovenija (SI): 112 (ReCO/ELME), 113, Toksikologija UKC, URSZR, URSJV in PIC",
        "Podpora tudi za Nemčijo (DE) in ZDA (US) v Nastavitvah in pri prvem zagonu",
        "Neodvisno od izbire jezika SL / EN (100 % brez interneta)",
      ],
      en: [
        "Slovenia (SI): 112 (ReCO/ELME), 113, UKC Poison Control, URSZR, URSJV & PIC",
        "Verified offline emergency contact sets also available for Germany (DE) & USA (US)",
        "Independent of the SL / EN language switch (100% offline)",
      ],
    },
  },
];

export interface DemoSubstance {
  un: string;
  kemler: string;
  nameSl: string;
  nameEn: string;
  adrClass: string;
  pg: string;
  tunnel: string;
  ergGuide: string;
  ergTitleSl: string;
  ergTitleEn: string;
  placards: string[];
  waterReactive?: boolean;
  tih?: boolean;
  tihNoteSl?: string;
  tihNoteEn?: string;
  isolationSl: string;
  isolationEn: string;
}

export const DEMO_SUBSTANCES: DemoSubstance[] = [
  {
    un: "1202",
    kemler: "30",
    nameSl: "PLINSKO OLJE ali DIZELSKO GORIVO ali KURILNO OLJE, LAHKO",
    nameEn: "GAS OIL or DIESEL FUEL or HEATING OIL, LIGHT",
    adrClass: "3 (F1)",
    pg: "III",
    tunnel: "(D/E)",
    ergGuide: "128",
    ergTitleSl: "Vnetljive tekočine (ki se ne mešajo z vodo)",
    ergTitleEn: "Flammable Liquids (Water-Immiscible)",
    placards: ["./assets/placards/adr_3.png"],
    isolationSl: "Začetna izolacija: 50 m · Večje razlitje: 300 m · Požar cisterne: 800 m",
    isolationEn: "Initial isolation: 50 m · Large spill: 300 m · Tank fire: 800 m",
  },
  {
    un: "1203",
    kemler: "33",
    nameSl: "MOTORNI BENCIN",
    nameEn: "MOTOR SPIRIT or GASOLINE or PETROL",
    adrClass: "3 (F1)",
    pg: "II",
    tunnel: "(D/E)",
    ergGuide: "128",
    ergTitleSl: "Vnetljive tekočine (ki se ne mešajo z vodo)",
    ergTitleEn: "Flammable Liquids (Water-Immiscible)",
    placards: ["./assets/placards/adr_3.png"],
    isolationSl: "Začetna izolacija: 50 m · Večje razlitje: 300 m · Požar cisterne: 800 m",
    isolationEn: "Initial isolation: 50 m · Large spill: 300 m · Tank fire: 800 m",
  },
  {
    un: "1075",
    kemler: "23",
    nameSl: "NAFTNI PLINI, UTEKOČINJENI (UNP)",
    nameEn: "PETROLEUM GASES, LIQUEFIED (LPG)",
    adrClass: "2 (2F)",
    pg: "—",
    tunnel: "(B/D)",
    ergGuide: "115",
    ergTitleSl: "Plini – vnetljivi (vključno z utekočinjenimi plini)",
    ergTitleEn: "Gases – Flammable (Including Refrigerated Liquids)",
    placards: ["./assets/placards/adr_2_1.png"],
    isolationSl: "Začetna izolacija: 100 m · Večje razlitje: 800 m · Požar cisterne: 1.600 m",
    isolationEn: "Initial isolation: 100 m · Large spill: 800 m · Tank fire: 1,600 m",
  },
  {
    un: "1005",
    kemler: "268",
    nameSl: "AMONIAK, BREZVODNI",
    nameEn: "AMMONIA, ANHYDROUS",
    adrClass: "2 (2TC)",
    pg: "—",
    tunnel: "(C/D)",
    ergGuide: "125",
    ergTitleSl: "Plini – jedki",
    ergTitleEn: "Gases – Corrosive",
    placards: ["./assets/placards/adr_2_3.png", "./assets/placards/adr_8.png"],
    tih: true,
    tihNoteSl: "Zelena tabela (TIH) + Tabela 3 · Majhno razlitje: 30 m izolacija, 100 m (dan) / 200 m (noč)",
    tihNoteEn: "Green Table (TIH) + Table 3 · Small spill: 30 m isolate, 100 m (day) / 200 m (night)",
    isolationSl: "TIH: glej interaktivno Zeleno tabelo (Dan/Noč, Majhno/Veliko)",
    isolationEn: "TIH: check interactive Green Table (Day/Night, Small/Large)",
  },
  {
    un: "1017",
    kemler: "265",
    nameSl: "KLOR",
    nameEn: "CHLORINE",
    adrClass: "2 (2TOC)",
    pg: "—",
    tunnel: "(C/D)",
    ergGuide: "124",
    ergTitleSl: "Plini – strupeni in/ali jedki – oksidativni",
    ergTitleEn: "Gases – Toxic and/or Corrosive – Oxidizing",
    placards: [
      "./assets/placards/adr_2_3.png",
      "./assets/placards/adr_5_1.png",
      "./assets/placards/adr_8.png",
    ],
    tih: true,
    tihNoteSl: "Zelena tabela (TIH) + Tabela 3 · Majhno razlitje: 60 m izolacija, 400 m (dan) / 1,5 km (noč)",
    tihNoteEn: "Green Table (TIH) + Table 3 · Small spill: 60 m isolate, 400 m (day) / 1.5 km (night)",
    isolationSl: "TIH: izredno strupen plin — glej Zeleno tabelo in Tabelo 3",
    isolationEn: "TIH: high-toxicity gas — consult Green Table & Table 3",
  },
  {
    un: "1836",
    kemler: "X88",
    nameSl: "TIONIL KLORID",
    nameEn: "THIONYL CHLORIDE",
    adrClass: "8 (C1)",
    pg: "I",
    tunnel: "(E)",
    ergGuide: "137",
    ergTitleSl: "Snovi, ki reagirajo z vodo – jedke",
    ergTitleEn: "Substances – Water-Reactive – Corrosive",
    placards: ["./assets/placards/adr_8.png"],
    waterReactive: true,
    tih: true,
    tihNoteSl: "NEVARNA REAKCIJA Z VODO (X) · Ob stiku z vodo sprošča HCl in SO₂!",
    tihNoteEn: "VIOLENT WATER REACTION (X) · Evolves toxic HCl & SO₂ gases in water!",
    isolationSl: "TIH (Na kopnem / V vodi) · Prepovedana uporaba vode!",
    isolationEn: "TIH (Land / Water) · Do NOT apply water!",
  },
];

export const KEMLER_DIGITS: Record<string, Record<Lang, string>> = {
  X: {
    sl: "Predpona X: Snov NEVARNO reagira z vodo! Vode se ne sme uporabljati brez strokovne odobritve.",
    en: "Prefix X: Reacts DANGEROUSLY with water! Do not use water without expert approval.",
  },
  "2": {
    sl: "Sproščanje plina zaradi tlaka ali kemične reakcije.",
    en: "Emission of gas due to pressure or chemical reaction.",
  },
  "3": {
    sl: "Vnetljivost tekočin (hlapov) in plinov ali samosegrevajoča se tekočina.",
    en: "Flammability of liquids (vapors) and gases, or self-heating liquid.",
  },
  "4": {
    sl: "Vnetljivost trdnih snovi ali samosegrevajoča se trdna snov.",
    en: "Flammability of solids or self-heating solid.",
  },
  "5": {
    sl: "Oksidativni učinek (pospešuje gorenje).",
    en: "Oxidizing (fire-intensifying) effect.",
  },
  "6": {
    sl: "Strupenost ali nevarnost okužbe.",
    en: "Toxicity or risk of infection.",
  },
  "7": {
    sl: "Radioaktivnost.",
    en: "Radioactivity.",
  },
  "8": {
    sl: "Jedkost (korozivnost).",
    en: "Corrosivity.",
  },
  "9": {
    sl: "Nevarnost burne spontane reakcije.",
    en: "Risk of spontaneous violent reaction.",
  },
  "0": {
    sl: "Brez dodatne nevarnosti (poudarja pomen prve števke).",
    en: "No secondary hazard (placeholder).",
  },
};

export const ALL_PLACARD_STRIP = [
  { src: "./assets/placards/adr_1.png", label: "1" },
  { src: "./assets/placards/adr_2_1.png", label: "2.1" },
  { src: "./assets/placards/adr_2_2.png", label: "2.2" },
  { src: "./assets/placards/adr_2_3.png", label: "2.3" },
  { src: "./assets/placards/adr_3.png", label: "3" },
  { src: "./assets/placards/adr_4_1.png", label: "4.1" },
  { src: "./assets/placards/adr_4_2.png", label: "4.2" },
  { src: "./assets/placards/adr_4_3.png", label: "4.3" },
  { src: "./assets/placards/adr_5_1.png", label: "5.1" },
  { src: "./assets/placards/adr_5_2.png", label: "5.2" },
  { src: "./assets/placards/adr_6_1.png", label: "6.1" },
  { src: "./assets/placards/adr_7a.png", label: "7" },
  { src: "./assets/placards/adr_8.png", label: "8" },
  { src: "./assets/placards/adr_9.png", label: "9" },
  { src: "./assets/placards/adr_9a.png", label: "9A" },
];
