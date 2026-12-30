import { useEffect, useState } from "react";
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  Code2,
  Database,
  Download,
  ExternalLink,
  Flame,
  Github,
  Globe,
  Hand,
  Info,
  Languages,
  Layers,
  Map as MapIcon,
  Moon,
  PhoneCall,
  PlayCircle,
  Search,
  Shield,
  Smartphone,
  Sun,
  WifiOff,
  Wind,
  Zap,
} from "lucide-react";
import {
  formatBytes,
  RELEASE_CONFIG,
  useLatestRelease,
} from "./config/release";
import { ALL_PLACARD_STRIP, type Lang, type ThemeMode } from "./data/content";
import { InteractiveAdrDemo } from "./components/InteractiveAdrDemo";
import { PhoneMockup } from "./components/PhoneMockup";
import { ScreenShowcase } from "./components/ScreenShowcase";
import { VideoShowcase } from "./components/VideoShowcase";

export default function App() {
  const [theme, setTheme] = useState<ThemeMode>("dark");
  const [lang, setLang] = useState<Lang>("sl");
  const release = useLatestRelease();

  const isDark = theme === "dark";
  const toggleTheme = () => setTheme((t) => (t === "dark" ? "light" : "dark"));
  const toggleLang = () => setLang((l) => (l === "sl" ? "en" : "sl"));

  useEffect(() => {
    document.documentElement.classList.toggle("dark", isDark);
    document.documentElement.lang = lang;
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute("content", isDark ? "#090D12" : "#F1F5F9");
    }
  }, [isDark, lang]);

  const sizeLabel = formatBytes(release.sizeBytes);

  const stats = [
    {
      value: "2.953",
      label: lang === "sl" ? "Vnosov nevarnih snovi" : "Hazmat entries",
      accent: false,
    },
    {
      value: "2.361",
      label: lang === "sl" ? "Unikatnih UN številk" : "Unique UN numbers",
      accent: false,
    },
    {
      value: "62",
      label: lang === "sl" ? "Oranžnih ERG 2024 vodnikov" : "ERG 2024 orange guides",
      accent: true,
    },
    {
      value: "98",
      label: lang === "sl" ? "Kemler (HIN) kod" : "Kemler (HIN) codes",
      accent: true,
    },
    {
      value: "537",
      label: lang === "sl" ? "TIH razdalj Zelene tabele" : "Green Table TIH records",
      green: true,
    },
    {
      value: "< 50 ms",
      label: lang === "sl" ? "FTS5 iskanje brez interneta" : "Offline FTS5 search",
      accent: false,
    },
  ];

  const features = [
    {
      icon: WifiOff,
      color: "text-[#FF8200]",
      title:
        lang === "sl"
          ? "100 % delovanje brez interneta"
          : "100% Offline-First Architecture",
      desc:
        lang === "sl"
          ? "Celotna SQLite baza (~1,45 MB) z indeksom FTS5 je vgrajena neposredno v aplikacijo. Deluje v predorih, kleteh in na območjih brez signala."
          : "The complete ~1.45 MB SQLite + FTS5 database ships inside the app. Works reliably in tunnels, basements, and zero-signal incident zones.",
    },
    {
      icon: Zap,
      color: "text-[#F59E0B]",
      title:
        lang === "sl"
          ? "Krizni povzetek za vodjo intervencije"
          : "Incident Commander Crisis Summary",
      desc:
        lang === "sl"
          ? "Zložljiva 2×2 kartica takoj pod glavo snovi prikaže 4 ključne podatke (Gašenje, Zaščitna oprema, Izolacija, Ključna nevarnost) za hitre prve odločitve na kraju nesreče."
          : "Collapsible 2×2 card right below the substance header highlights Extinguishing, Protective Gear, Isolation, and Key Hazard for rapid first-minute decisions.",
    },
    {
      icon: MapIcon,
      color: "text-[#EF4444]",
      title:
        lang === "sl"
          ? "Skica con, veter, kompas & vrtenje karte"
          : "Zone Map, Wind, Compass & Heading-Up",
      desc:
        lang === "sl"
          ? "Gladko 60 FPS premikanje/ščip, kompasna puščica vaše smeri pogleda z vrtenjem zemljevida, pridobitev vetra iz vremena (Open-Meteo) ali usmerjanje vetra s kompasom telefona ter deljenje PNG skice za ReCO 112."
          : "Smooth 60 FPS pan/pinch, compass location arrow with Heading-Up map rotation, live Open-Meteo wind or phone compass aiming, and one-tap PNG sketch + report sharing for dispatch.",
    },
    {
      icon: Search,
      color: "text-[#FF8200]",
      title:
        lang === "sl"
          ? "Interaktivna ADR oranžna tabla"
          : "Interactive ADR Orange Plate",
      desc:
        lang === "sl"
          ? "Neposreden vnos Kemler kode z velikim gumbom X za vodoreaktivnost, 4-mestno UN število z vodilnimi ničlami ter iskanje brez šumnikov (SLO/ENG)."
          : "Direct Kemler/HIN input with a large water-reactivity X switch, 4-digit UN input preserving leading zeros, and diacritic-tolerant bilingual search.",
    },
    {
      icon: Wind,
      color: "text-[#22C55E]",
      title:
        lang === "sl"
          ? "Interaktivna Zelena tabela (TIH)"
          : "Interactive Green Table (TIH)",
      desc:
        lang === "sl"
          ? "537 metričnih zapisov za vseh 272 strupenih snovi pri vdihavanju s preklopi Majhno/Veliko razlitje, Dan/Noč in Na kopnem/V vodi ter izpisom sproščenih plinov."
          : "537 metric entries across all 272 Toxic Inhalation Hazard materials with Small/Large spill, Day/Night, and Land/Water toggles plus evolved toxic gases.",
    },
    {
      icon: Languages,
      color: "text-[#38BDF8]",
      title:
        lang === "sl"
          ? "Celoten SL / EN preklop (ERG 2024)"
          : "Full SL / EN Switch (Original ERG 2024)",
      desc:
        lang === "sl"
          ? "V Nastavitvah (in ob prvem zagonu) kadarkoli preklopite celoten vmesnik ter lokalno bazo ERG 2024, Kemler in TIH med slovenščino in izvirno angleščino — 100 % brez interneta."
          : "Switch the entire UI and local ERG 2024 / Kemler / TIH text between Slovenian and original English anytime in Settings (or onboarding) — 100% offline.",
    },
    {
      icon: Shield,
      color: "text-[#38BDF8]",
      title:
        lang === "sl"
          ? "Uradne ADR 2025 nalepke in predori"
          : "Official ADR 2025 Placards & Tunnels",
      desc:
        lang === "sl"
          ? "Avtomatski izris uradnih ADR rombov nevarnosti (tudi kombinacij, npr. 2.3+5.1+8), embalažnih skupin in predorskih omejitvenih kod s slovensko razlago."
          : "Automatic rendering of official ADR hazard diamonds (including multi-label sets like 2.3+5.1+8), packing groups, and decoded tunnel restriction codes.",
    },
    {
      icon: Hand,
      color: "text-[#F59E0B]",
      title:
        lang === "sl"
          ? "Prižgan zaslon, rokavice & posodobitve"
          : "Keep Awake, Glove UX & In-App Updates",
      desc:
        lang === "sl"
          ? "Ohranjanje prižganega zaslona na zaslonu snovi in skici con, velike tipke (≥ 48 dp), dnevni/nočni način, stranski meni z Nastavitvami ter posodobitve APK (Stabilne/Beta) z Markdown opombami."
          : "Keep Screen Awake on substance & zone map views, ≥ 48 dp touch targets, Night/Day themes, Settings drawer, and in-app APK updater (Stable/Beta) with Markdown release notes.",
    },
    {
      icon: PhoneCall,
      color: "text-[#22C55E]",
      title:
        lang === "sl"
          ? "Terenska orodja in nujne št. (SI/DE/US)"
          : "Field Tools & Emergency Dial (SI/DE/US)",
      desc:
        lang === "sl"
          ? "Vgrajen Kemler dekodirnik, pregled ADR razredov 1–9 ter preverjene offline nujne številke za Slovenijo (112, 113, UKC, URSZR, URSJV, PIC), Nemčijo in ZDA."
          : "Built-in Kemler keypad decoder, ADR Class 1–9 reference, and verified offline one-tap emergency contacts for Slovenia (default), Germany, and the USA.",
    },
  ];

  const installSteps = [
    {
      num: "01",
      title: lang === "sl" ? "Prenesite APK datoteko" : "Download the APK file",
      desc:
        lang === "sl"
          ? "Kliknite gumb »Prenesi Android APK« zgoraj ali neposredno na strani GitHub Releases na svojem Android telefonu."
          : "Tap the “Download Android APK” button above or grab the latest release file directly from GitHub Releases on your Android device.",
    },
    {
      num: "02",
      title:
        lang === "sl"
          ? "Dovoli namestitev iz neznanih virov"
          : "Allow installation from this source",
      desc:
        lang === "sl"
          ? `Odprite preneseno datoteko ${release.assetName}. Če vas Android vpraša, v nastavitvah brskalnika dovolite namestitev iz tega vira.`
          : "Open the downloaded APK file. If prompted by Android, toggle “Allow from this source” for your browser or file manager.",
    },
    {
      num: "03",
      title:
        lang === "sl"
          ? "Pripravljeno za teren (brez interneta)"
          : "Field-ready — zero internet needed",
      desc:
        lang === "sl"
          ? "Po namestitvi aplikacija deluje popolnoma brez povezave. Vseh 2.953 snovi, ERG vodnikov in ADR nalepk je že shranjenih na telefonu."
          : "Once installed, KemVodnik works 100% offline. All 2,953 substances, ERG guides, and ADR placards are already stored locally.",
    },
  ];

  return (
    <div
      className={`min-h-screen transition-colors duration-200 ${
        isDark
          ? "bg-[#090D12] text-[#F8FAFC]"
          : "bg-[#F1F5F9] text-[#090D12]"
      }`}
    >
      {/* Top thin ADR accent bar */}
      <div className="h-1 w-full bg-gradient-to-r from-[#FF8200] via-[#F59E0B] to-[#DC2626]" />

      {/* Sticky Navigation */}
      <header
        className={`sticky top-0 z-40 border-b backdrop-blur-md transition-colors ${
          isDark
            ? "border-[#1E2A3A] bg-[#090D12]/88"
            : "border-slate-300/80 bg-[#F1F5F9]/90"
        }`}
      >
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          {/* Brand */}
          <a href="#" className="flex items-center gap-2.5">
            <img
              src="./assets/icon.png"
              alt="KemVodnik logo"
              className="h-9 w-9 rounded-xl shadow-md ring-1 ring-[#FF8200]/30"
            />
            <div className="leading-tight">
              <span className="block text-base font-extrabold tracking-tight">
                KemVodnik
              </span>
              <span className="block font-mono text-[10px] font-bold uppercase tracking-wider text-[#FF8200]">
                v{release.version} · ADR / ERG
              </span>
            </div>
          </a>

          {/* Center nav links */}
          <nav className="hidden items-center gap-1.5 text-sm font-semibold md:flex">
            <a
              href="#video"
              className={`group inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 transition hover:text-[#FF8200] ${
                isDark
                  ? "text-[#CBD5E1] hover:bg-[#121923]"
                  : "text-[#334155] hover:bg-slate-200/70"
              }`}
            >
              <PlayCircle className="h-4 w-4 text-[#FF8200]/80 transition group-hover:text-[#FF8200]" />
              <span>{lang === "sl" ? "Video" : "Video"}</span>
            </a>
            <a
              href="#zasloni"
              className={`group inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 transition hover:text-[#FF8200] ${
                isDark
                  ? "text-[#CBD5E1] hover:bg-[#121923]"
                  : "text-[#334155] hover:bg-slate-200/70"
              }`}
            >
              <Smartphone className="h-4 w-4 text-[#FF8200]/80 transition group-hover:text-[#FF8200]" />
              <span>{lang === "sl" ? "Zasloni" : "Screens"}</span>
            </a>
            <a
              href="#demo"
              className={`group inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 transition hover:text-[#FF8200] ${
                isDark
                  ? "text-[#CBD5E1] hover:bg-[#121923]"
                  : "text-[#334155] hover:bg-slate-200/70"
              }`}
            >
              <Flame className="h-4 w-4 text-[#FF8200]/80 transition group-hover:text-[#FF8200]" />
              <span>{lang === "sl" ? "ADR Demo" : "ADR Demo"}</span>
            </a>
            <a
              href="#funkcionalnosti"
              className={`group inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 transition hover:text-[#FF8200] ${
                isDark
                  ? "text-[#CBD5E1] hover:bg-[#121923]"
                  : "text-[#334155] hover:bg-slate-200/70"
              }`}
            >
              <Layers className="h-4 w-4 text-[#FF8200]/80 transition group-hover:text-[#FF8200]" />
              <span>{lang === "sl" ? "Funkcionalnosti" : "Features"}</span>
            </a>
            <a
              href="#prenos"
              className={`group inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 transition hover:text-[#FF8200] ${
                isDark
                  ? "text-[#CBD5E1] hover:bg-[#121923]"
                  : "text-[#334155] hover:bg-slate-200/70"
              }`}
            >
              <Download className="h-4 w-4 text-[#FF8200]/80 transition group-hover:text-[#FF8200]" />
              <span>{lang === "sl" ? "Prenos" : "Download"}</span>
            </a>
          </nav>

          {/* Right controls */}
          <div className="flex items-center gap-2">
            {/* Language Toggle */}
            <button
              type="button"
              onClick={toggleLang}
              aria-label="Toggle language"
              className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 font-mono text-xs font-extrabold transition cursor-pointer ${
                isDark
                  ? "border-[#263447] bg-[#121923] text-[#CBD5E1] hover:border-[#FF8200] hover:text-white"
                  : "border-slate-300 bg-white text-[#1E293B] hover:border-[#D96B00]"
              }`}
            >
              <Globe className="h-3.5 w-3.5 text-[#FF8200]" />
              {lang === "sl" ? "SL" : "EN"}
            </button>

            {/* Day / Night Theme Toggle */}
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle day/night theme"
              className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-extrabold transition cursor-pointer ${
                isDark
                  ? "border-[#263447] bg-[#121923] text-[#F8FAFC] hover:border-[#FF8200]"
                  : "border-slate-300 bg-white text-[#090D12] hover:border-[#D96B00]"
              }`}
            >
              {isDark ? (
                <>
                  <Sun className="h-3.5 w-3.5 text-[#FF8200]" />
                  <span className="hidden sm:inline">
                    {lang === "sl" ? "Dan" : "Day"}
                  </span>
                </>
              ) : (
                <>
                  <Moon className="h-3.5 w-3.5 text-[#D96B00]" />
                  <span className="hidden sm:inline">
                    {lang === "sl" ? "Noč" : "Night"}
                  </span>
                </>
              )}
            </button>

            {/* GitHub Icon */}
            <a
              href={RELEASE_CONFIG.repoUrl}
              target="_blank"
              rel="noreferrer"
              aria-label="GitHub Repository"
              className={`hidden h-8 w-8 items-center justify-center rounded-lg border transition sm:inline-flex ${
                isDark
                  ? "border-[#263447] bg-[#121923] text-[#CBD5E1] hover:border-[#FF8200] hover:text-white"
                  : "border-slate-300 bg-white text-[#1E293B] hover:border-[#D96B00]"
              }`}
            >
              <Github className="h-4 w-4" />
            </a>

            {/* Primary Nav Download CTA */}
            <a
              href="#prenos"
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#FF8200] px-3 py-1.5 text-xs font-extrabold text-[#090909] shadow-sm transition hover:bg-[#E06D00] sm:px-3.5"
            >
              <Download className="h-3.5 w-3.5 stroke-[2.5]" />
              <span>{lang === "sl" ? "Prenesi" : "Download"}</span>
            </a>
          </div>
        </div>
      </header>

      {/* HERO SECTION */}
      <section
        className={`relative overflow-hidden pb-16 pt-12 sm:pb-24 sm:pt-16 ${
          isDark ? "bg-tactical-grid-dark" : "bg-tactical-grid-light"
        }`}
      >
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="grid items-center gap-12 lg:grid-cols-12 lg:gap-10 xl:gap-12">
            {/* Hero Left Copy */}
            <div className="min-w-0 lg:col-span-6">
              <div className="mb-5 flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[#FF8200]/50 bg-[#FF8200]/15 px-3 py-1 text-xs font-extrabold uppercase tracking-wider text-[#FF8200]">
                  <Flame className="h-3.5 w-3.5" />
                  {lang === "sl"
                    ? "Za slovenske gasilce in prve posredovalce"
                    : "For Firefighters & First Responders"}
                </span>
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-mono text-xs font-bold ${
                    isDark
                      ? "border-[#22C55E]/40 bg-[#0B321B] text-[#86EFAC]"
                      : "border-[#15803D]/40 bg-[#DCFCE7] text-[#14532D]"
                  }`}
                >
                  <WifiOff className="h-3 w-3" />
                  100 % Offline
                </span>
              </div>

              <h1 className="text-4xl font-extrabold leading-[1.08] tracking-tight sm:text-5xl lg:text-[3.4rem]">
                {lang === "sl" ? (
                  <>
                    Nevarne snovi v žepu.{" "}
                    <span className="text-[#FF8200]">Brez interneta.</span>
                  </>
                ) : (
                  <>
                    Hazmat field guide.{" "}
                    <span className="text-[#FF8200]">100% offline.</span>
                  </>
                )}
              </h1>

              <p
                className={`mt-5 max-w-xl text-base leading-relaxed sm:text-lg ${
                  isDark ? "text-[#CBD5E1]" : "text-[#334155]"
                }`}
              >
                {lang === "sl"
                  ? "KemVodnik je odprtokodna mobilna aplikacija za hitro prepoznavo nevarnih snovi po UN številki, Kemler (HIN) kodi ali imenu. Ponuja takojšen pregled nevarnosti, OVO, izolacijskih razdalj (TIH) in ukrepov posredovanja po ADR 2025 in ERG 2024."
                  : "KemVodnik is an open-source mobile field app for Slovenian firefighters and first responders. Look up any hazardous material by UN number, Kemler/HIN code, or name for instant ADR 2025 & ERG 2024 hazards, PPE, metric isolation distances, and response steps."}
              </p>

              {/* Primary CTA row */}
              <div className="mt-8 flex flex-wrap items-center gap-3.5">
                <a
                  href={release.downloadUrl}
                  download={release.isDirectFile ? release.assetName : undefined}
                  target={release.isDirectFile ? undefined : "_blank"}
                  rel={release.isDirectFile ? undefined : "noreferrer"}
                  className="inline-flex items-center gap-2.5 rounded-xl bg-[#FF8200] px-6 py-3.5 text-base font-extrabold text-[#090909] shadow-lg shadow-[#FF8200]/25 transition hover:-translate-y-0.5 hover:bg-[#E06D00]"
                >
                  <Download className="h-5 w-5 stroke-[2.5]" />
                  <span>
                    {lang === "sl" ? "Prenesi Android APK" : "Download Android APK"}
                  </span>
                  <span className="rounded-md bg-black/15 px-2 py-0.5 font-mono text-xs font-extrabold">
                    v{release.version}
                    {sizeLabel ? ` · ${sizeLabel}` : ""}
                  </span>
                </a>

                <a
                  href={RELEASE_CONFIG.repoUrl}
                  target="_blank"
                  rel="noreferrer"
                  className={`inline-flex items-center gap-2 rounded-xl border px-5 py-3.5 text-sm font-bold transition ${
                    isDark
                      ? "border-[#3B506B] bg-[#121923] text-[#F8FAFC] hover:border-[#FF8200] hover:bg-[#1A2433]"
                      : "border-slate-300 bg-white text-[#090D12] shadow-sm hover:border-[#D96B00]"
                  }`}
                >
                  <Github className="h-4 w-4" />
                  <span>{lang === "sl" ? "GitHub koda" : "View on GitHub"}</span>
                  <ExternalLink className="h-3.5 w-3.5 opacity-60" />
                </a>
              </div>

              {/* Compact meta pills */}
              <div
                className={`mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-semibold ${
                  isDark ? "text-[#94A3B8]" : "text-[#475569]"
                }`}
              >
                <span className="inline-flex items-center gap-1.5">
                  <Database className="h-3.5 w-3.5 text-[#FF8200]" />
                  ADR 2025 + ERG 2024 (~1,45 MB)
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Smartphone className="h-3.5 w-3.5 text-[#38BDF8]" />
                  Android APK · React Native / Expo
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-3.5 w-3.5 text-[#22C55E]" />
                  {lang === "sl" ? "Brezplačno & odprtokodno" : "Free & Open Source"}
                </span>
              </div>
            </div>

            {/* Hero Right: Layered Multi-Phone Hardware Mockup */}
            <div className="relative flex min-w-0 flex-col items-center lg:col-span-6">
              {/* Soft ambient glow */}
              <div className="pointer-events-none absolute top-1/2 left-1/2 -z-0 h-72 w-72 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#FF8200]/16 blur-3xl" />

              <div className="relative z-10 flex w-full items-center justify-center py-2">
                {/* Left angled companion phone (Satellite Safety Zones) */}
                <div className="hidden -mr-12 -rotate-5 translate-y-5 opacity-85 transition duration-500 hover:z-30 hover:rotate-0 hover:opacity-100 sm:block xl:-mr-11">
                  <PhoneMockup
                    src={
                      isDark
                        ? "./screenshots/zones-map-dark.jpg"
                        : "./screenshots/zones-map-light.jpg"
                    }
                    alt="KemVodnik Satelitska skica varnostnih con"
                    theme={theme}
                    size="xs"
                  />
                </div>

                {/* Primary Hero Phone (Home ADR Orange Plate) */}
                <div className="relative z-20 shrink-0">
                  <PhoneMockup
                    src={
                      isDark
                        ? "./screenshots/home-dark.jpg"
                        : "./screenshots/home-light.jpg"
                    }
                    alt="KemVodnik Home ADR Orange Plate"
                    theme={theme}
                    size="hero"
                  />
                </div>

                {/* Right angled companion phone (Kemler Keypad) */}
                <div className="hidden -ml-12 rotate-5 translate-y-5 opacity-85 transition duration-500 hover:z-30 hover:rotate-0 hover:opacity-100 sm:block xl:-ml-11">
                  <PhoneMockup
                    src={
                      isDark
                        ? "./screenshots/tools-kemler-dark.jpg"
                        : "./screenshots/tools-kemler-light.jpg"
                    }
                    alt="KemVodnik Kemler Keypad"
                    theme={theme}
                    size="xs"
                  />
                </div>
              </div>

              {/* Quick theme toggle pill beneath hero mockup */}
              <button
                type="button"
                onClick={toggleTheme}
                className={`relative z-20 mt-6 inline-flex items-center gap-2 rounded-full border px-4 py-1.5 text-xs font-bold transition cursor-pointer ${
                  isDark
                    ? "border-[#263447] bg-[#121923]/90 text-[#CBD5E1] hover:border-[#FF8200] hover:text-white"
                    : "border-slate-300 bg-white text-[#1E293B] shadow-sm hover:border-[#D96B00]"
                }`}
              >
                {isDark ? (
                  <>
                    <Sun className="h-3.5 w-3.5 text-[#FF8200]" />
                    {lang === "sl"
                      ? "Preizkusi dnevni način (za močno sonce)"
                      : "Switch to Daylight mode (for bright sun)"}
                  </>
                ) : (
                  <>
                    <Moon className="h-3.5 w-3.5 text-[#D96B00]" />
                    {lang === "sl"
                      ? "Nazaj na nočni način (za nočne intervencije)"
                      : "Back to Night mode (for low-light ops)"}
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* OFFLINE DATABASE METRICS STRIP */}
      <section
        className={`border-y py-8 ${
          isDark
            ? "border-[#1E2A3A] bg-[#0F151E]"
            : "border-slate-300 bg-white"
        }`}
      >
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
            {stats.map((stat) => (
              <div
                key={stat.label}
                className={`rounded-2xl border p-4 text-center transition ${
                  stat.green
                    ? isDark
                      ? "border-[#22C55E]/40 bg-[#0B321B]/50"
                      : "border-[#15803D]/30 bg-[#DCFCE7]/70"
                    : isDark
                      ? "border-[#263447] bg-[#121923]"
                      : "border-slate-200 bg-slate-50"
                }`}
              >
                <div
                  className={`font-mono text-2xl font-extrabold tracking-tight ${
                    stat.green
                      ? isDark
                        ? "text-[#86EFAC]"
                        : "text-[#14532D]"
                      : stat.accent
                        ? "text-[#FF8200]"
                        : isDark
                          ? "text-[#F8FAFC]"
                          : "text-[#090D12]"
                  }`}
                >
                  {stat.value}
                </div>
                <div
                  className={`mt-1 text-xs font-bold leading-snug ${
                    isDark ? "text-[#94A3B8]" : "text-[#475569]"
                  }`}
                >
                  {stat.label}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* VIDEO PRESENTATION SHOWCASE */}
      <VideoShowcase lang={lang} theme={theme} />

      {/* INTERACTIVE SCREEN SHOWCASE (ALL REAL SCREENSHOTS) */}
      <ScreenShowcase lang={lang} theme={theme} onToggleTheme={toggleTheme} />

      {/* INTERACTIVE ADR ORANGE PLATE DEMO */}
      <InteractiveAdrDemo lang={lang} theme={theme} />

      {/* KEY FIELD FEATURES + ADR PLACARDS STRIP */}
      <section id="funkcionalnosti" className="scroll-mt-24 py-20 sm:py-24">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="mb-12 max-w-2xl">
            <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-[#FF8200]/40 bg-[#FF8200]/10 px-3 py-1 text-xs font-extrabold uppercase tracking-wider text-[#FF8200]">
              {lang === "sl" ? "Zasnovano za teren" : "Field Capabilities"}
            </div>
            <h2 className="text-3xl font-extrabold tracking-tight sm:text-4xl">
              {lang === "sl"
                ? "Vse ključne informacije v nekaj sekundah"
                : "Critical Hazmat Intelligence in Seconds"}
            </h2>
            <p className={`mt-3 text-base ${isDark ? "text-[#94A3B8]" : "text-[#475569]"}`}>
              {lang === "sl"
                ? "Brez odvečnih korakov, brez registracije in brez odvisnosti od mobilnega omrežja — prilagojeno delu prvih posredovalcev."
                : "Zero clutter, zero login walls, zero network dependency — engineered from the ground up for real-world emergency response."}
            </p>
          </div>

          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {features.map((feat) => {
              const Icon = feat.icon;
              return (
                <div
                  key={feat.title}
                  className={`rounded-2xl border p-6 transition hover:-translate-y-0.5 ${
                    isDark
                      ? "border-[#263447] bg-[#121923] hover:border-[#3B506B]"
                      : "border-slate-300 bg-white shadow-sm hover:border-[#D96B00]/60"
                  }`}
                >
                  <div
                    className={`mb-4 inline-flex h-11 w-11 items-center justify-center rounded-xl border ${
                      isDark
                        ? "border-[#263447] bg-[#1A2433]"
                        : "border-slate-200 bg-slate-100"
                    }`}
                  >
                    <Icon className={`h-5 w-5 ${feat.color}`} />
                  </div>
                  <h3 className="text-lg font-extrabold leading-snug">
                    {feat.title}
                  </h3>
                  <p
                    className={`mt-2 text-sm leading-relaxed ${
                      isDark ? "text-[#94A3B8]" : "text-[#475569]"
                    }`}
                  >
                    {feat.desc}
                  </p>
                </div>
              );
            })}
          </div>

          {/* Authentic ADR 2025 Placards Strip */}
          <div
            className={`mt-12 rounded-2xl border p-5 sm:p-6 ${
              isDark
                ? "border-[#263447] bg-[#121923]/80"
                : "border-slate-300 bg-white shadow-sm"
            }`}
          >
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs font-extrabold uppercase tracking-wider text-[#FF8200]">
                {lang === "sl"
                  ? "Vključene uradne ADR 2025 nalepke nevarnosti (Razredi 1–9)"
                  : "Included Official ADR 2025 Hazard Placards (Classes 1–9)"}
              </div>
              <span className="font-mono text-xs font-bold text-[#94A3B8]">
                15+ {lang === "sl" ? "razredov in podrazredov" : "classes & divisions"}
              </span>
            </div>
            <div className="flex items-center gap-3 overflow-x-auto pb-1 no-scrollbar sm:grid sm:grid-cols-8 md:grid-cols-[repeat(15,minmax(0,1fr))]">
              {ALL_PLACARD_STRIP.map((item) => (
                <div
                  key={item.label}
                  className="flex shrink-0 flex-col items-center gap-1"
                >
                  <img
                    src={item.src}
                    alt={`ADR Class ${item.label}`}
                    loading="lazy"
                    className="h-11 w-11 object-contain transition hover:scale-110"
                  />
                  <span className="font-mono text-[10px] font-bold text-[#94A3B8]">
                    {item.label}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* DOWNLOAD & INSTALLATION SECTION */}
      <section
        id="prenos"
        className={`scroll-mt-24 border-y py-20 sm:py-24 ${
          isDark
            ? "border-[#1E2A3A] bg-[#0C121A]"
            : "border-slate-300 bg-white"
        }`}
      >
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="grid gap-8 lg:grid-cols-12">
            {/* Primary Android APK Download Card */}
            <div className="lg:col-span-7">
              <div
                className={`relative overflow-hidden rounded-3xl border-2 p-7 sm:p-9 ${
                  isDark
                    ? "border-[#FF8200]/70 bg-gradient-to-br from-[#16202D] via-[#121923] to-[#0F151E]"
                    : "border-[#D96B00] bg-gradient-to-br from-[#FFF7ED] via-white to-slate-50 shadow-md"
                }`}
              >
                <div className="mb-4 flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FF8200] px-3 py-1 font-mono text-xs font-extrabold text-[#090909]">
                    ANDROID APK · v{release.version}
                  </span>
                  {sizeLabel && (
                    <span
                      className={`rounded-full border px-2.5 py-1 font-mono text-xs font-bold ${
                        isDark
                          ? "border-[#3B506B] bg-[#1A2433] text-[#CBD5E1]"
                          : "border-slate-300 bg-white text-[#334155]"
                      }`}
                    >
                      {sizeLabel}
                    </span>
                  )}
                  <span
                    className={`rounded-full border px-2.5 py-1 text-xs font-bold ${
                      isDark
                        ? "border-[#22C55E]/40 bg-[#0B321B] text-[#86EFAC]"
                        : "border-[#15803D]/40 bg-[#DCFCE7] text-[#14532D]"
                    }`}
                  >
                    ARM64 &amp; ARMv7
                  </span>
                </div>

                <h2 className="text-3xl font-extrabold tracking-tight sm:text-4xl">
                  {lang === "sl"
                    ? "Prenesite KemVodnik za Android"
                    : "Download KemVodnik for Android"}
                </h2>
                <p
                  className={`mt-3 text-base leading-relaxed ${
                    isDark ? "text-[#CBD5E1]" : "text-[#334155]"
                  }`}
                >
                  {lang === "sl"
                    ? "Namestitvena datoteka (.apk) vključuje celotno offline bazo ADR 2025 in ERG 2024. Po namestitvi ne zahteva internetne povezave, računa ali posebnih dovoljenj."
                    : "The standalone APK package bundles the complete ADR 2025 & ERG 2024 SQLite database. Requires no internet connection, account, or telemetry after installation."}
                </p>

                <div className="mt-7 flex flex-wrap items-center gap-3">
                  <a
                    href={release.downloadUrl}
                    download={release.isDirectFile ? release.assetName : undefined}
                    target={release.isDirectFile ? undefined : "_blank"}
                    rel={release.isDirectFile ? undefined : "noreferrer"}
                    className="inline-flex items-center gap-2.5 rounded-xl bg-[#FF8200] px-6 py-4 text-base font-extrabold text-[#090909] shadow-lg shadow-[#FF8200]/25 transition hover:-translate-y-0.5 hover:bg-[#E06D00]"
                  >
                    <Download className="h-5 w-5 stroke-[2.5]" />
                    <span>
                      {release.isDirectFile
                        ? lang === "sl"
                          ? `Prenesi ${release.assetName}`
                          : `Download ${release.assetName}`
                        : lang === "sl"
                          ? "Odpri GitHub Releases (APK)"
                          : "Open GitHub Releases (APK)"}
                    </span>
                  </a>

                  <a
                    href={RELEASE_CONFIG.releasesPageUrl}
                    target="_blank"
                    rel="noreferrer"
                    className={`inline-flex items-center gap-2 rounded-xl border px-4 py-4 text-sm font-bold transition ${
                      isDark
                        ? "border-[#3B506B] bg-[#1A2433] text-[#F8FAFC] hover:border-[#FF8200]"
                        : "border-slate-300 bg-white text-[#090D12] hover:border-[#D96B00]"
                    }`}
                  >
                    <Github className="h-4 w-4" />
                    <span>
                      {lang === "sl" ? "Vse izdaje na GitHubu" : "All GitHub Releases"}
                    </span>
                    <ExternalLink className="h-3.5 w-3.5 opacity-60" />
                  </a>
                </div>

                {/* 3-step install guide */}
                <div className="mt-8 grid gap-4 border-t border-[#FF8200]/25 pt-6 sm:grid-cols-3">
                  {installSteps.map((step) => (
                    <div key={step.num}>
                      <div className="font-mono text-xs font-extrabold text-[#FF8200]">
                        {lang === "sl" ? `KORAK ${step.num}` : `STEP ${step.num}`}
                      </div>
                      <div className="mt-1 text-sm font-extrabold">{step.title}</div>
                      <p
                        className={`mt-1 text-xs leading-relaxed ${
                          isDark ? "text-[#94A3B8]" : "text-[#475569]"
                        }`}
                      >
                        {step.desc}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Right: Open-Source & iOS / Source Build Card */}
            <div className="flex flex-col gap-5 lg:col-span-5">
              <div
                className={`flex-1 rounded-3xl border p-6 sm:p-7 ${
                  isDark
                    ? "border-[#263447] bg-[#121923]"
                    : "border-slate-300 bg-slate-50"
                }`}
              >
                <div className="mb-3 inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#38BDF8]/15 text-[#38BDF8]">
                  <Code2 className="h-5 w-5" />
                </div>
                <h3 className="text-xl font-extrabold">
                  {lang === "sl"
                    ? "Odprta koda & gradnja iz izvora"
                    : "Open Source & Build from Source"}
                </h3>
                <p
                  className={`mt-2 text-sm leading-relaxed ${
                    isDark ? "text-[#94A3B8]" : "text-[#475569]"
                  }`}
                >
                  {lang === "sl"
                    ? "Celoten projekt — vključno s Python ETL cevovodom za gradnjo SQLite baze in mobilno aplikacijo (React Native + Expo Router) — je javno dostopen na GitHubu. Na iOS lahko aplikacijo zaženete prek Expo Go ali zgradite z EAS."
                    : "The full project—including the Python ETL pipeline for building the SQLite database and the React Native + Expo Router mobile app—is open source on GitHub. Run on iOS via Expo Go or build locally."}
                </p>

                <div
                  className={`mt-4 overflow-x-auto rounded-xl border p-3.5 font-mono text-xs leading-relaxed ${
                    isDark
                      ? "border-[#263447] bg-[#090D12] text-[#CBD5E1]"
                      : "border-slate-300 bg-[#0F172A] text-slate-200"
                  }`}
                >
                  <div className="text-[#64748B]"># Clone &amp; run locally</div>
                  <div>git clone https://github.com/CyborneWeb/KemVodnik.git</div>
                  <div>cd KemVodnik/kemvodnik-app</div>
                  <div>npm install &amp;&amp; npx expo start</div>
                </div>

                <div className="mt-5 flex flex-wrap gap-3">
                  <a
                    href={RELEASE_CONFIG.repoUrl}
                    target="_blank"
                    rel="noreferrer"
                    className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 text-xs font-extrabold transition ${
                      isDark
                        ? "border-[#3B506B] bg-[#1A2433] text-white hover:border-[#FF8200]"
                        : "border-slate-300 bg-white text-[#090D12] hover:border-[#D96B00]"
                    }`}
                  >
                    <Github className="h-4 w-4" />
                    CyborneWeb/KemVodnik
                  </a>
                  <a
                    href={`${RELEASE_CONFIG.repoUrl}/issues`}
                    target="_blank"
                    rel="noreferrer"
                    className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 text-xs font-extrabold transition ${
                      isDark
                        ? "border-[#263447] bg-transparent text-[#CBD5E1] hover:border-[#FF8200] hover:text-white"
                        : "border-slate-300 bg-white text-[#334155] hover:border-[#D96B00]"
                    }`}
                  >
                    {lang === "sl" ? "Prijavi napako / predlog" : "Report issue / Feedback"}
                  </a>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* SAFETY DISCLAIMER & DATA SOURCES */}
      <section className="py-16 sm:py-20">
        <div className="mx-auto max-w-6xl space-y-6 px-4 sm:px-6 lg:px-8">
          {/* Critical Disclaimer */}
          <div
            className={`rounded-2xl border-2 p-6 sm:p-7 ${
              isDark
                ? "border-[#EF4444]/80 bg-[#3B0D11]/65"
                : "border-[#B91C1C] bg-[#FEE2E2]"
            }`}
          >
            <div
              className={`flex items-center gap-2.5 text-sm font-extrabold uppercase tracking-wider ${
                isDark ? "text-[#FCA5A5]" : "text-[#7F1D1D]"
              }`}
            >
              <AlertTriangle className="h-5 w-5 shrink-0" />
              {lang === "sl"
                ? "POMEMBNO VARNOSTNO OPOZORILO (DISCLAIMER)"
                : "IMPORTANT SAFETY DISCLAIMER"}
            </div>
            <p
              className={`mt-3 text-sm leading-relaxed ${
                isDark ? "text-[#F8FAFC]" : "text-[#1E293B]"
              }`}
            >
              {lang === "sl"
                ? "Podatki v podatkovni bazi (kemvodnik.db) so bili samodejno izluščeni (parsani) iz uradnih PDF dokumentov (ADR 2025 in ERG 2024) ter prevedeni v slovenski jezik s pomočjo AI / LLM modelov. Zaradi avtomatiziranega parsanja in strojnega/AI prevajanja obstaja možnost napak, pomanjkljivosti ali odstopanj v imenih snovi, klasifikacijah, varnostnih razdaljah ali opisih ukrepov."
                : "Database records (kemvodnik.db) were automatically parsed from official ADR 2025 and ERG 2024 PDF documents and translated into Slovenian with AI/LLM assistance. Because of automated extraction and translation, inaccuracies, omissions, or discrepancies may exist in substance names, classifications, distances, or response instructions."}
            </p>
            <p
              className={`mt-3 text-sm font-extrabold leading-relaxed ${
                isDark ? "text-[#FCA5A5]" : "text-[#7F1D1D]"
              }`}
            >
              {lang === "sl"
                ? "Aplikacija ni uradni priročnik in služi izključno kot informativni pripomoček. Pred operativnimi odločitvami na intervencijah se izrecno priporoča dodatno preverjanje pri uradnih in zanesljivih virih (uradni ADR, ERG 2024, ERI-karte, varnostni listi SDS, Center za klinično toksikologijo UKC Ljubljana, ELME ter operativni postopki GZS/URSZR). Avtorji ne prevzemajo odgovornosti za kakršno koli škodo ali posledice."
                : "This app is NOT an official handbook and serves strictly as an informational field aid. Before operational decisions, always cross-verify with official sources (official ADR, ERG 2024, ERICards, manufacturer SDS, Poison Control Center UKC Ljubljana, ELME, and GZS/URSZR standard procedures). The authors assume no liability."}
            </p>
          </div>

          {/* Sources & Inspiration Card */}
          <div
            className={`grid gap-6 rounded-2xl border p-6 sm:grid-cols-2 ${
              isDark
                ? "border-[#263447] bg-[#121923]"
                : "border-slate-300 bg-white shadow-sm"
            }`}
          >
            <div>
              <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-[#38BDF8]">
                <BookOpen className="h-4 w-4" />
                {lang === "sl" ? "Viri podatkov" : "Data Sources"}
              </div>
              <ul
                className={`mt-3 space-y-2 text-sm ${
                  isDark ? "text-[#CBD5E1]" : "text-[#334155]"
                }`}
              >
                <li>
                  <strong className={isDark ? "text-white" : "text-[#090D12]"}>
                    ADR 2025
                  </strong>{" "}
                  —{" "}
                  {lang === "sl"
                    ? "Sporazum o mednarodnem cestnem prevozu nevarnega blaga (UNECE, Vol. I Tabela A & Vol. II §5.2–5.3)."
                    : "Agreement concerning the International Carriage of Dangerous Goods by Road (UNECE, Vol. I Table A & Vol. II §5.2–5.3)."}
                </li>
                <li>
                  <strong className={isDark ? "text-white" : "text-[#090D12]"}>
                    ERG 2024
                  </strong>{" "}
                  —{" "}
                  {lang === "sl"
                    ? "Emergency Response Guidebook 2024 (Rumena sekcija, Oranžni vodniki 111–174, Zelena tabela 1 & 2, Kemler tabela)."
                    : "Emergency Response Guidebook 2024 (Yellow section, Orange guides 111–174, Green Table 1 & 2, Kemler/HIN table)."}
                </li>
              </ul>
            </div>

            <div>
              <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-[#94A3B8]">
                <Info className="h-4 w-4" />
                {lang === "sl" ? "Navdih in neodvisnost" : "Inspiration & Independence"}
              </div>
              <p
                className={`mt-3 text-sm leading-relaxed ${
                  isDark ? "text-[#94A3B8]" : "text-[#475569]"
                }`}
              >
                {lang === "sl"
                  ? "Aplikacija KemVodnik je bila navdihnjena z obstoječo slovensko aplikacijo NevSnov, vendar gre za popolnoma samostojen, neodvisen in na novo zasnovan odprtokodni projekt, ki ni povezan z avtorji ali vzdrževalci aplikacije NevSnov oziroma URSZR."
                  : "KemVodnik was inspired by the existing Slovenian app NevSnov, but is an entirely independent, ground-up open-source project unaffiliated with the authors or maintainers of NevSnov or URSZR."}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* FOOTER */}
      <footer
        className={`border-t py-8 ${
          isDark
            ? "border-[#1E2A3A] bg-[#070A0F] text-[#94A3B8]"
            : "border-slate-300 bg-slate-200/70 text-[#475569]"
        }`}
      >
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 text-xs font-semibold sm:flex-row sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 sm:justify-start">
            <img
              src="./assets/icon.png"
              alt="KemVodnik"
              className="h-6 w-6 rounded-md"
            />
            <span className={isDark ? "text-[#F8FAFC]" : "text-[#090D12]"}>
              KemVodnik
            </span>
            <span>·</span>
            <span>
              © 2026{" "}
              <a
                href="https://github.com/CyborneWeb"
                target="_blank"
                rel="noreferrer"
                className={`transition hover:text-[#FF8200] ${
                  isDark ? "text-[#E2E8F0]" : "text-[#090D12]"
                }`}
              >
                Matic Štucin (@CyborneWeb)
              </a>
            </span>
            <span>·</span>
            <a
              href={`${RELEASE_CONFIG.repoUrl}/blob/main/LICENSE`}
              target="_blank"
              rel="noreferrer"
              className="transition hover:text-[#FF8200]"
            >
              MIT License
            </a>
          </div>
          <div className="flex items-center gap-5">
            <a
              href={RELEASE_CONFIG.repoUrl}
              target="_blank"
              rel="noreferrer"
              className="transition hover:text-[#FF8200]"
            >
              GitHub
            </a>
            <a
              href={RELEASE_CONFIG.releasesPageUrl}
              target="_blank"
              rel="noreferrer"
              className="transition hover:text-[#FF8200]"
            >
              Releases
            </a>
            <a href="#prenos" className="transition hover:text-[#FF8200]">
              {lang === "sl" ? "Prenesi APK" : "Download APK"}
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
