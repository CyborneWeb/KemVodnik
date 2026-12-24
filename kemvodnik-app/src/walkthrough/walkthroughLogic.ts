import { compareVersions } from "../utils/versionCompare";

export type WalkthroughTargetRoute =
  | "home"
  | "substance"
  | "tools"
  | "settings"
  | "about";

export type SubstanceTourTab = "hazards" | "ppe" | "response";
export type ToolsTourTab = "kemler" | "adr" | "contacts";

export type WalkthroughActionId =
  | "home-un-entered"
  | "home-substance-opened"
  | "crisis-tile-tapped"
  | "zone-map-opened"
  | "zone-wind-set"
  | "zone-tactical-used"
  | "kemler-key-pressed";

export type WalkthroughDemoCommandType =
  | "fill-un-1202"
  | "set-demo-wind-se"
  | "fill-kemler-x33";

export type WalkthroughTargetId =
  | "home-adr-plate"
  | "home-search"
  | "substance-crisis"
  | "substance-hazards"
  | "substance-protection"
  | "zone-wind"
  | "zone-tactical"
  | "substance-response"
  | "tools-kemler"
  | "tools-contacts"
  | "settings-keep-awake"
  | "settings-walkthrough";

export interface WalkthroughStep {
  id: string;
  route: WalkthroughTargetRoute;
  /** Optional target sub-tab on SubstanceDetailScreen */
  substanceTab?: SubstanceTourTab;
  /** Optional target sub-tab on ToolsScreen */
  toolsTab?: ToolsTourTab;
  /** When true, automatically opens the full-screen Satellite Zone Sketch modal for this step */
  openZoneMap?: boolean;
  /** Component spotlight target scrolled into view and visually emphasized during this step */
  targetId?: WalkthroughTargetId;
  /** Preferred placement of the floating guide card */
  placement: "top" | "bottom";
  /** Short badge text shown on the card */
  badgeSl: string;
  badgeEn: string;
  titleSl: string;
  titleEn: string;
  bodySl: string;
  bodyEn: string;
  /** Optional interactive challenge prompt */
  tryPromptSl?: string;
  tryPromptEn?: string;
  /** Action ID that marks the interactive challenge completed */
  expectedAction?: WalkthroughActionId;
  /** Optional one-tap auto-demo helper so users can watch or skip manual typing */
  demoCommand?: WalkthroughDemoCommandType;
  demoButtonSl?: string;
  demoButtonEn?: string;
}

export interface VersionFeatureTour {
  /** SemVer version that introduced these major features (e.g. "1.4.0") */
  version: string;
  titleSl: string;
  titleEn: string;
  summarySl: string;
  summaryEn: string;
  highlightsSl: string[];
  highlightsEn: string[];
  steps: WalkthroughStep[];
}

export type PendingTourPrompt =
  | { kind: "none" }
  | { kind: "full-onboarding" }
  | { kind: "whats-new"; tour: VersionFeatureTour };

/**
 * Comprehensive interactive walkthrough covering the core workflow and features
 * of KemVodnik across Home, Substance Details, Safety Zone Sketch, Tools, and Settings.
 */
export const FULL_WALKTHROUGH_STEPS: readonly WalkthroughStep[] = [
  {
    id: "home-welcome",
    route: "home",
    placement: "bottom",
    badgeSl: "ZAČETNI ZASLON · OFFLINE",
    badgeEn: "HOME SCREEN · OFFLINE",
    titleSl: "100 % brez interneta na terenu",
    titleEn: "100% Offline Field Reference",
    bodySl:
      "KemVodnik hrani vseh 2.953 nevarnih snovi (ADR 2025 & ERG 2024) lokalno na telefonu. Zgoraj desno lahko z enim dotikom preklapljate med nočnim in dnevnim načinom ali odprete stranski meni (Nastavitve in O aplikaciji).",
    bodyEn:
      "KemVodnik stores all 2,953 hazardous materials (ADR 2025 & ERG 2024) locally on your device. Use the top-right icons anytime to switch Day/Night mode or open the side menu (Settings & About).",
  },
  {
    id: "home-adr-plate",
    route: "home",
    targetId: "home-adr-plate",
    placement: "bottom",
    badgeSl: "INTERAKTIVNO · ADR TABLA",
    badgeEn: "INTERACTIVE · ADR PLATE",
    titleSl: "Vnos UN številke in Kemler (HIN) kode",
    titleEn: "UN Number & Kemler (HIN) Input",
    bodySl:
      "V zgornje polje oranžne table vnesete kodo nevarnosti (Kemler) — veliki gumb X hitro doda opozorilo za reakcijo z vodo. V spodnje polje vpišete 4-mestno UN številko (ohranja tudi vodilne ničle, npr. 0004).",
    bodyEn:
      "Enter the hazard code (Kemler/HIN) in the top box—the large X switch toggles violent water-reaction warnings. Enter the 4-digit UN number below (leading zeros like 0004 are preserved).",
    tryPromptSl:
      "Poskusite: vpišite 1202 v spodnje polje UN ali tapnite bližnjico 1202 spodaj.",
    tryPromptEn:
      "Try it: type 1202 into the bottom UN box, or tap the 1202 quick preset.",
    expectedAction: "home-un-entered",
    demoCommand: "fill-un-1202",
    demoButtonSl: "Vpiši 1202 zame",
    demoButtonEn: "Fill 1202 for me",
  },
  {
    id: "home-search-open",
    route: "home",
    targetId: "home-search",
    placement: "bottom",
    badgeSl: "ISKANJE & ZADNJI OGLEDI",
    badgeEn: "SEARCH & RECENTS",
    titleSl: "Iskanje po imenu in zadnji ogledi",
    titleEn: "Name Search & Recent Lookups",
    bodySl:
      "Iščete lahko tudi po slovenskem ali angleškem imenu (odporno na šumnike, npr. zveplova). Zadnjih 10 pregledanih snovi se samodejno shrani za hiter povratek.",
    bodyEn:
      "You can also search by Slovenian or English substance name (diacritic-tolerant). Your last 10 viewed substances are saved automatically for instant return.",
    tryPromptSl:
      "Tapnite kartico snovi UN 1202 za odprtje podrobnosti ali pritisnite Naprej.",
    tryPromptEn:
      "Tap the UN 1202 result card to open substance details, or press Next.",
    expectedAction: "home-substance-opened",
  },
  {
    id: "substance-crisis",
    route: "substance",
    substanceTab: "hazards",
    targetId: "substance-crisis",
    placement: "bottom",
    badgeSl: "ZASLON SNOVI · POVZETEK",
    badgeEn: "SUBSTANCE · SUMMARY",
    titleSl: "Krizni povzetek za vodjo intervencije",
    titleEn: "Incident Commander Crisis Summary",
    bodySl:
      "Takoj pod glavo snovi 4 ploščice povzamejo ključne odločitve: Gašenje (z opozorilom za prepoved vode), Zaščitna oprema, Izolacija in Ključna nevarnost. Kartico lahko kadar koli zložite.",
    bodyEn:
      "Right below the header, 4 tiles summarize critical first-minute decisions: Extinguishing (with water-prohibition alerts), Protective Gear, Isolation, and Key Hazard. Tap the header anytime to collapse it.",
    tryPromptSl:
      "Poskusite: tapnite katerokoli ploščico v Kriznem povzetku za skok na zavihek.",
    tryPromptEn:
      "Try it: tap any tile in the Crisis Summary to jump straight to its detail tab.",
    expectedAction: "crisis-tile-tapped",
  },
  {
    id: "substance-hazards",
    route: "substance",
    substanceTab: "hazards",
    targetId: "substance-hazards",
    placement: "bottom",
    badgeSl: "ZAVIHEK 1 · NEVARNOSTI",
    badgeEn: "TAB 1 · HAZARDS",
    titleSl: "ADR nalepke, predori in razčlenitev Kemlerja",
    titleEn: "ADR Placards, Tunnels & Kemler Breakdown",
    bodySl:
      "V glavi vidite uradne ADR nalepke, embalažno skupino (PG) in predorsko omejitveno kodo. Zavihek Nevarnosti razloži vsako števko Kemlerjeve kode ter požarne in zdravstvene nevarnosti iz ERG 2024.",
    bodyEn:
      "The header displays official ADR placards, packing group (PG), and tunnel restriction codes. The Hazards tab decodes each Kemler digit alongside ERG 2024 Fire and Health hazards.",
  },
  {
    id: "substance-protection",
    route: "substance",
    substanceTab: "ppe",
    targetId: "substance-protection",
    placement: "bottom",
    badgeSl: "ZAVIHEK 2 · ZAŠČITA & RAZDALJE",
    badgeEn: "TAB 2 · PROTECTION & DISTANCES",
    titleSl: "Zaščitna oprema, evakuacija in Zelena tabela (TIH)",
    titleEn: "PPE, Evacuation & Green Table (TIH)",
    bodySl:
      "Vse varnostne razdalje so izključno v metričnih enotah (m, km). Pri strupenih plinih (TIH, npr. UN 1017 Klor) se tukaj prikaže interaktivna Zelena tabela s preklopi Majhno/Veliko, Dan/Noč in V vodi.",
    bodyEn:
      "All isolation and evacuation distances are strictly metric (m, km). For Toxic Inhalation Hazards (TIH, e.g. UN 1017 Chlorine), this tab adds interactive Small/Large, Day/Night, and Water spill toggles.",
  },
  {
    id: "substance-zone-map-wind",
    route: "substance",
    substanceTab: "ppe",
    openZoneMap: true,
    targetId: "zone-wind",
    placement: "top",
    badgeSl: "SKICA CON · VETER & KOMPAS",
    badgeEn: "ZONE MAP · WIND & COMPASS",
    titleSl: "Satelitska skica con, veter in kompasna navigacija",
    titleEn: "Satellite Zone Sketch, Wind & Compass Navigation",
    bodySl:
      "Skica izriše rdečo, rumeno, zeleno in evakuacijsko cono v merilu z gladkim 60 FPS premikanjem in ščipom. Spodaj izberite smer vetra (»Pridobi veter« iz vremena, »Veter s kompasom« offline ali ročno), ob desnem robu pa lahko vklopite tudi vrtenje karte s kompasom.",
    bodyEn:
      "This sketch draws Red, Yellow, Green, and Evacuation rings to scale with smooth 60 FPS pan/pinch. Pick a wind direction below (“Fetch Wind” online, “Wind via Compass” offline, or manual chips) and use the compass button on the right for Heading-Up map rotation.",
    tryPromptSl:
      "Poskusite: izberite smer vetra spodaj (npr. JV) in opazujte oranžni sektor ter zeleno puščico PRISTOP!",
    tryPromptEn:
      "Try it: pick a wind direction below (e.g. SE) to see the orange plume and green APPROACH arrow!",
    expectedAction: "zone-wind-set",
    demoCommand: "set-demo-wind-se",
    demoButtonSl: "Nastavi veter JV zame",
    demoButtonEn: "Set SE wind for me",
  },
  {
    id: "substance-zone-map-tactical",
    route: "substance",
    substanceTab: "ppe",
    openZoneMap: true,
    targetId: "zone-tactical",
    placement: "top",
    badgeSl: "SKICA CON · TAKTIČNA ORODJA",
    badgeEn: "ZONE MAP · TACTICAL TOOLS",
    titleSl: "Pristop proti vetru, zaklep, taktične točke & deljenje",
    titleEn: "Upwind Approach, Lock, Tactical Pins & Sharing",
    bodySl:
      "Zelena puščica PRISTOP (PROTI VETRU) kaže varno privetrno smer. Ključavnica zaklene skico pred dežjem, spodaj dodate PM, DEKON in več vodnih virov, z ikono zgoraj desno razširite karto čez celoten zaslon (in skrijete gumbe z ikono očesa), z gumbom »Deli« pa pošljete PNG skico in poročilo za ReCO 112.",
    bodyEn:
      "The green APPROACH (UPWIND) arrow marks the safe upwind side. Lock the sketch in rain, drop CP, DECON, and multiple Water Sources below, expand fullscreen in the header (or hide map buttons with the eye icon), and tap Share to send a PNG + report.",
    tryPromptSl:
      "Poskusite: zaklenite ključavnico na desni ali postavite taktično točko (PM / Vodni vir)!",
    tryPromptEn:
      "Try it: tap the lock button on the right or place a tactical pin (CP / Water Source)!",
    expectedAction: "zone-tactical-used",
  },
  {
    id: "substance-response",
    route: "substance",
    substanceTab: "response",
    targetId: "substance-response",
    placement: "bottom",
    badgeSl: "ZAVIHEK 3 · UKREPI",
    badgeEn: "TAB 3 · RESPONSE",
    titleSl: "Gašenje, razlitje, prva pomoč in klic 112",
    titleEn: "Firefighting, Spill Control, First Aid & 112",
    bodySl:
      "Operativni postopki za gašenje požara, omejevanje razlitja in prvo pomoč z izpostavljenimi okviri POZOR/OPOMBA, klikljivimi sklici na sorodne ERG vodnike ter hitrim gumbom za klic primarne nujne številke.",
    bodyEn:
      "Operational procedures for fire, spill/leak, and first aid with highlighted CAUTION/NOTE boxes, clickable cross-referenced ERG guide modals, and a quick call button for your primary emergency number.",
  },
  {
    id: "tools-kemler",
    route: "tools",
    toolsTab: "kemler",
    targetId: "tools-kemler",
    placement: "bottom",
    badgeSl: "INTERAKTIVNO · ORODJA",
    badgeEn: "INTERACTIVE · FIELD TOOLS",
    titleSl: "Rokavicam prijazen Kemler (HIN) dekodirnik",
    titleEn: "Glove-Friendly Kemler (HIN) Decoder",
    bodySl:
      "Ko na cisterni vidite samo zgornjo kodo nevarnosti, jo vtipkajte na veliki tipkovnici (≥ 48 dp). Aplikacija takoj prikaže pomen celotne kode in razlago posameznih števk po ADR 5.3.2.3.",
    bodyEn:
      "When only the upper hazard number is visible on a tanker, tap it into the oversized keypad (≥ 48 dp). KemVodnik immediately decodes the full Kemler code and each digit per ADR 5.3.2.3.",
    tryPromptSl: "Poskusite: pritisnite X ali številko na tipkovnici zgoraj!",
    tryPromptEn: "Try it: tap X or any digit on the Kemler keypad above!",
    expectedAction: "kemler-key-pressed",
    demoCommand: "fill-kemler-x33",
    demoButtonSl: "Vnesi X33 zame",
    demoButtonEn: "Enter X33 for me",
  },
  {
    id: "tools-adr-emergency",
    route: "tools",
    toolsTab: "contacts",
    targetId: "tools-contacts",
    placement: "bottom",
    badgeSl: "ORODJA · ADR & NUJNE ŠT.",
    badgeEn: "TOOLS · ADR & EMERGENCY",
    titleSl: "ADR nalepke, predori in nujne številke",
    titleEn: "ADR Placards, Tunnels & Emergency Contacts",
    bodySl:
      "Na zavihku »ADR Nalepke« najdete vizualni pregled vseh razredov 1–9 in tabelo predorskih kod. Na zavihku »Nujne št.« so preverjene offline številke za takojšen klic (112, 113, UKC Toksikologija, URSZR, URSJV, PIC).",
    bodyEn:
      "The “ADR Placards” tab gives a visual reference of Classes 1–9 and tunnel codes. The “Emergency” tab provides verified offline one-tap numbers for your selected country (SI, DE, US).",
  },
  {
    id: "settings-finish",
    route: "settings",
    targetId: "settings-walkthrough",
    placement: "bottom",
    badgeSl: "NASTAVITVE · PRIPRAVLJENI STE",
    badgeEn: "SETTINGS · YOU ARE READY",
    titleSl: "Jezik, država, prižgan zaslon in posodobitve",
    titleEn: "Language, Country, Keep Awake & Updates",
    bodySl:
      "Tukaj kadarkoli nastavite jezik aplikacije (SL / EN z izvirnim ERG 2024), državo za nujne številke, dnevni/nočni način, ohranjanje prižganega zaslona in kanal posodobitev (Stabilne/Beta). Ta vodnik lahko tukaj ali na zaslonu »O aplikaciji« kadarkoli znova zaženete!",
    bodyEn:
      "Configure app language (SL / EN with original ERG 2024), emergency country, Day/Night mode, Keep Screen Awake, and update channel (Stable/Beta) here anytime. You can also relaunch this walkthrough or the What's New tour here or in About whenever you want!",
  },
];

/**
 * Registry of focused "What's New" tours for major feature releases.
 * Ordered newest-first. Adding a new entry for future releases (e.g. "1.5.0")
 * automatically prompts upgrading users once to see where the new features live.
 */
export const WHATS_NEW_TOURS: readonly VersionFeatureTour[] = [
  {
    version: "1.4.0",
    titleSl: "Novosti v KemVodnik v1.4.0",
    titleEn: "What's New in KemVodnik v1.4.0",
    summarySl:
      "Dodali smo krizni povzetek, ohranjanje prižganega zaslona, veter in kompasno orientacijo, zeleno puščico pristopa proti vetru, zaklep skice, taktične točke (vključno z več vodnimi viri) ter gladko 60 FPS karto.",
    summaryEn:
      "Added the Crisis Summary, Keep Screen Awake, live weather/compass wind, green upwind approach arrow, rain sketch lock, tactical markers (including multiple water sources), and smooth 60 FPS map panning/zoom.",
    highlightsSl: [
      "Krizni povzetek za vodjo intervencije na vrhu snovi",
      "Veter (Open-Meteo & kompas), kompasna puščica lokacije in vrtenje karte",
      "Zelena puščica PRISTOP (PROTI VETRU), zaklep skice in taktične točke (PM, DEKON, več vodnih virov)",
      "Celozaslonski zemljevid, skriti gumbi in gladko 60 FPS premikanje/ščip",
      "Ohranjanje prižganega zaslona in poenotene Nastavitve",
    ],
    highlightsEn: [
      "Incident Commander Crisis Summary right below substance header",
      "Live Open-Meteo wind, offline compass wind, user heading arrow & Heading-Up rotation",
      "Green APPROACH (UPWIND) arrow, rain sketch lock & tactical pins (CP, DECON, multiple Water Sources)",
      "Fullscreen map mode, collapsible map buttons & 60 FPS GPU pan/pinch-zoom",
      "Keep Screen Awake & streamlined Settings",
    ],
    steps: [
      {
        id: "wn-140-crisis",
        route: "substance",
        substanceTab: "hazards",
        targetId: "substance-crisis",
        placement: "bottom",
        badgeSl: "NOVO v1.4 · KRIZNI POVZETEK",
        badgeEn: "NEW IN v1.4 · CRISIS SUMMARY",
        titleSl: "Krizni povzetek na vrhu vsake snovi",
        titleEn: "Crisis Summary at the Top of Every Substance",
        bodySl:
          "Ta nova zložljiva 2×2 kartica takoj povzame Gašenje, Zaščitno opremo, Izolacijo in Ključno nevarnost. Dotik posamezne ploščice skoči na ustrezen zavihek.",
        bodyEn:
          "This new collapsible 2×2 card immediately summarizes Extinguishing, Protective Gear, Isolation, and Key Hazard. Tap any tile to jump directly to its tab.",
        tryPromptSl: "Poskusite tapniti katerokoli ploščico povzetka.",
        tryPromptEn: "Try tapping any summary tile.",
        expectedAction: "crisis-tile-tapped",
      },
      {
        id: "wn-140-wind-compass",
        route: "substance",
        substanceTab: "ppe",
        openZoneMap: true,
        targetId: "zone-wind",
        placement: "top",
        badgeSl: "NOVO v1.4 · VETER & KOMPAS",
        badgeEn: "NEW IN v1.4 · WIND & COMPASS",
        titleSl: "Veter, kompasna navigacija in 60 FPS karta",
        titleEn: "Wind, Compass Navigation & 60 FPS Map",
        bodySl:
          "V satelitski skici con sta nova gumba »Pridobi veter« (vreme) in »Veter s kompasom« (offline). Vaša GPS lokacija je zdaj usmerjena kompasna puščica, z gumbom kompasa na karti pa vklopite vrtenje zemljevida v smer pogleda. Premikanje in ščip tečeta gladko na 60 FPS.",
        bodyEn:
          "Inside the satellite zone sketch, use “Fetch Wind” (live weather) or “Wind via Compass” (offline). Your GPS marker is now a live compass arrow, and the right-side compass button enables Heading-Up rotation with 60 FPS GPU pan and pinch-zoom.",
        tryPromptSl:
          "Poskusite izbrati smer vetra spodaj (npr. JV) ali pritisnite gumb za hiter prikaz!",
        tryPromptEn:
          "Try picking a wind direction below (e.g. SE) or tap the quick demo button!",
        expectedAction: "zone-wind-set",
        demoCommand: "set-demo-wind-se",
        demoButtonSl: "Nastavi veter JV zame",
        demoButtonEn: "Set SE wind for me",
      },
      {
        id: "wn-140-tactical",
        route: "substance",
        substanceTab: "ppe",
        openZoneMap: true,
        targetId: "zone-tactical",
        placement: "top",
        badgeSl: "NOVO v1.4 · TAKTIČNA SKICA",
        badgeEn: "NEW IN v1.4 · TACTICAL SKETCH",
        titleSl: "Pristop proti vetru, zaklep, taktične točke & celoten zaslon",
        titleEn: "Upwind Approach, Sketch Lock, Tactical Pins & Fullscreen",
        bodySl:
          "Ob smeri vetra se na varni privetrni strani izriše zelena puščica PRISTOP (PROTI VETRU). Ključavnica na desni zaklene skico pred dežjem, dodate lahko PM, DEKON in neomejeno vodnih virov, s tipko v glavi razširite zemljevid čez celoten zaslon, z ikono očesa pa skrijete gumbe na karti.",
        bodyEn:
          "When wind is set, a green APPROACH (UPWIND) arrow marks the safe upwind side. Lock the sketch in rain, drop CP, DECON, and multiple Water Sources, expand fullscreen from the header, or hide map buttons with the eye icon.",
        tryPromptSl:
          "Poskusite zakleniti ključavnico ali dodati taktično točko (PM / Vodni vir)!",
        tryPromptEn:
          "Try tapping the lock button or dropping a tactical pin (CP / Water Source)!",
        expectedAction: "zone-tactical-used",
      },
      {
        id: "wn-140-settings",
        route: "settings",
        targetId: "settings-keep-awake",
        placement: "bottom",
        badgeSl: "NOVO v1.4 · NASTAVITVE",
        badgeEn: "NEW IN v1.4 · SETTINGS",
        titleSl: "Prižgan zaslon in poenotene Nastavitve",
        titleEn: "Keep Screen Awake & Streamlined Settings",
        bodySl:
          "Dodano je samodejno ohranjanje prižganega zaslona na zaslonu snovi in skici con (idealno v rokavicah). Tako to stikalo kot preklop jezika SL/EN sta zdaj pregledno na voljo tukaj v Nastavitvah, kjer lahko kadarkoli znova zaženete tudi vodnik.",
        bodyEn:
          "Keep Screen Awake now keeps your screen on automatically on substance details and the zone sketch (ideal with gloves). Both Keep Screen Awake and the SL/EN language switch live cleanly here in Settings, along with tour relaunch buttons.",
      },
    ],
  },
];

/**
 * Returns the latest registered "What's New" tour applicable to `currentVersion`
 * (i.e. `tour.version <= currentVersion`), or `null` if none exists.
 */
export function getLatestWhatsNewTour(
  currentVersion: string,
  tours: readonly VersionFeatureTour[] = WHATS_NEW_TOURS
): VersionFeatureTour | null {
  let best: VersionFeatureTour | null = null;
  for (const tour of tours) {
    if (compareVersions(tour.version, currentVersion) <= 0) {
      if (!best || compareVersions(tour.version, best.version) > 0) {
        best = tour;
      }
    }
  }
  return best;
}

/**
 * Determines whether the app should show an initial walkthrough invite or a
 * "What's New" major-update tour prompt on launch.
 *
 * Rules:
 * - Never prompts before first-run onboarding is complete.
 * - Brand-new users (who just finished onboarding on `currentVersion` and haven't
 *   completed/skipped the walkthrough yet) are offered the full interactive walkthrough.
 * - Existing users upgrading from an older version (or from before tour tracking
 *   existed, where `lastSeenTourVersion === null`) are offered the latest "What's New"
 *   feature tour if one exists for a version newer than `lastSeenTourVersion`.
 * - Bugfix releases without a newer registered tour never nag the user.
 */
export function determinePendingTourPrompt(params: {
  currentVersion: string;
  onboardingCompleted: boolean;
  walkthroughCompleted: boolean;
  lastSeenTourVersion: string | null;
  tours?: readonly VersionFeatureTour[];
}): PendingTourPrompt {
  const {
    currentVersion,
    onboardingCompleted,
    walkthroughCompleted,
    lastSeenTourVersion,
    tours = WHATS_NEW_TOURS,
  } = params;

  if (!onboardingCompleted) {
    return { kind: "none" };
  }

  // Brand-new user who completed onboarding on this version -> invite to full tour once
  if (
    !walkthroughCompleted &&
    lastSeenTourVersion !== null &&
    compareVersions(lastSeenTourVersion, currentVersion) === 0
  ) {
    return { kind: "full-onboarding" };
  }

  // Upgrading user: check if there is a major-feature tour newer than what they've seen
  const latestTour = getLatestWhatsNewTour(currentVersion, tours);
  if (latestTour) {
    const baseline = lastSeenTourVersion ?? "0.0.0";
    if (compareVersions(latestTour.version, baseline) > 0) {
      return { kind: "whats-new", tour: latestTour };
    }
  }

  return { kind: "none" };
}
