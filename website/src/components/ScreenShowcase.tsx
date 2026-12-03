import React, { useEffect, useState } from "react";
import { CheckCircle2, ChevronLeft, ChevronRight, Moon, Sun, X, ZoomIn } from "lucide-react";
import { SCREENS, type Lang, type ThemeMode } from "../data/content";
import { PhoneMockup } from "./PhoneMockup";

interface ScreenShowcaseProps {
  lang: Lang;
  theme: ThemeMode;
  onToggleTheme: () => void;
}

export const ScreenShowcase: React.FC<ScreenShowcaseProps> = ({
  lang,
  theme,
  onToggleTheme,
}) => {
  const isDark = theme === "dark";
  const [activeIndex, setActiveIndex] = useState(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);

  const activeScreen = SCREENS[activeIndex];
  const currentImg = isDark ? activeScreen.darkImg : activeScreen.lightImg;

  const prev = () => setActiveIndex((i) => (i - 1 + SCREENS.length) % SCREENS.length);
  const next = () => setActiveIndex((i) => (i + 1) % SCREENS.length);

  useEffect(() => {
    if (!lightboxOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setLightboxOpen(false);
      if (e.key === "ArrowLeft") prev();
      if (e.key === "ArrowRight") next();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [lightboxOpen]);

  return (
    <section id="zasloni" className="scroll-mt-24 py-20 sm:py-24">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        {/* Section header */}
        <div className="mb-10 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div className="max-w-2xl">
            <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-[#FF8200]/40 bg-[#FF8200]/10 px-3 py-1 text-xs font-extrabold uppercase tracking-wider text-[#FF8200]">
              {lang === "sl" ? "Zasloni aplikacije" : "App Tour"}
            </div>
            <h2
              className={`text-3xl font-extrabold tracking-tight sm:text-4xl ${
                isDark ? "text-[#F8FAFC]" : "text-[#090D12]"
              }`}
            >
              {lang === "sl"
                ? "Zasnovana za nočne intervencije in močno sonce"
                : "Built for Night Incidents and Harsh Daylight"}
            </h2>
            <p className={`mt-3 text-base ${isDark ? "text-[#94A3B8]" : "text-[#475569]"}`}>
              {lang === "sl"
                ? "Oglejte si dejanske zaslone aplikacije KemVodnik v nočnem in dnevnem načinu. Kliknite na telefon za povečavo."
                : "Browse real KemVodnik screens in both high-contrast Night and Daylight modes. Click the device to inspect full resolution."}
            </p>
          </div>

          {/* Direct Day / Night switch for screenshots */}
          <button
            type="button"
            onClick={onToggleTheme}
            className={`inline-flex shrink-0 items-center gap-2 self-start rounded-xl border px-4 py-2.5 text-sm font-bold transition-all cursor-pointer sm:self-auto ${
              isDark
                ? "border-[#3B506B] bg-[#1A2433] text-[#F8FAFC] hover:border-[#FF8200]"
                : "border-slate-300 bg-white text-[#090D12] shadow-sm hover:border-[#D96B00]"
            }`}
          >
            {isDark ? (
              <>
                <Sun className="h-4 w-4 text-[#FF8200]" />
                {lang === "sl" ? "Preklopi na dnevni način" : "Preview Daylight Mode"}
              </>
            ) : (
              <>
                <Moon className="h-4 w-4 text-[#D96B00]" />
                {lang === "sl" ? "Preklopi na nočni način" : "Preview Night Mode"}
              </>
            )}
          </button>
        </div>

        {/* Main showcase grid */}
        <div
          className={`grid items-center gap-8 rounded-3xl border p-6 sm:p-8 lg:grid-cols-12 lg:p-10 ${
            isDark
              ? "border-[#263447] bg-[#121923]/90"
              : "border-slate-300 bg-white shadow-sm"
          }`}
        >
          {/* Left: Screen selector list */}
          <div className="order-2 lg:order-1 lg:col-span-5">
            <div className="space-y-2">
              {SCREENS.map((screen, idx) => {
                const isActive = idx === activeIndex;
                return (
                  <button
                    key={screen.id}
                    type="button"
                    onClick={() => setActiveIndex(idx)}
                    className={`w-full rounded-xl border px-4 py-3 text-left transition-all cursor-pointer ${
                      isActive
                        ? isDark
                          ? "border-[#FF8200] bg-[#1A2433] shadow-md shadow-[#FF8200]/10"
                          : "border-[#D96B00] bg-[#FFF7ED] shadow-sm"
                        : isDark
                          ? "border-transparent bg-transparent hover:border-[#263447] hover:bg-[#1A2433]/50"
                          : "border-transparent bg-transparent hover:border-slate-200 hover:bg-slate-50"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`text-xs font-extrabold uppercase tracking-wider ${
                          isActive
                            ? isDark
                              ? "text-[#FF8200]"
                              : "text-[#C2410C]"
                            : isDark
                              ? "text-[#64748B]"
                              : "text-[#64748B]"
                        }`}
                      >
                        {screen.badge[lang]}
                      </span>
                      <span className="font-mono text-[11px] font-bold text-[#64748B]">
                        0{idx + 1}
                      </span>
                    </div>
                    <div
                      className={`mt-0.5 text-sm font-bold ${
                        isActive
                          ? isDark
                            ? "text-[#F8FAFC]"
                            : "text-[#090D12]"
                          : isDark
                            ? "text-[#CBD5E1]"
                            : "text-[#334155]"
                      }`}
                    >
                      {screen.title[lang]}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Center: Realistic Phone Mockup */}
          <div className="order-1 flex flex-col items-center lg:order-2 lg:col-span-4">
            <PhoneMockup
              src={currentImg}
              alt={activeScreen.title[lang]}
              theme={theme}
              size="lg"
              onClick={() => setLightboxOpen(true)}
              interactiveHint={lang === "sl" ? "Klik za povečavo" : "Click to enlarge"}
            />

            {/* Prev / Next + counter */}
            <div className="mt-5 flex items-center gap-3">
              <button
                type="button"
                onClick={prev}
                aria-label="Previous screen"
                className={`flex h-9 w-9 items-center justify-center rounded-full border transition cursor-pointer ${
                  isDark
                    ? "border-[#263447] bg-[#1A2433] text-[#CBD5E1] hover:border-[#FF8200] hover:text-white"
                    : "border-slate-300 bg-slate-50 text-[#334155] hover:border-[#D96B00] hover:text-[#090D12]"
                }`}
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <span className="font-mono text-xs font-bold text-[#94A3B8]">
                {activeIndex + 1} / {SCREENS.length}
              </span>
              <button
                type="button"
                onClick={next}
                aria-label="Next screen"
                className={`flex h-9 w-9 items-center justify-center rounded-full border transition cursor-pointer ${
                  isDark
                    ? "border-[#263447] bg-[#1A2433] text-[#CBD5E1] hover:border-[#FF8200] hover:text-white"
                    : "border-slate-300 bg-slate-50 text-[#334155] hover:border-[#D96B00] hover:text-[#090D12]"
                }`}
              >
                <ChevronRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setLightboxOpen(true)}
                aria-label="Zoom screenshot"
                className={`ml-1 inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-bold transition cursor-pointer ${
                  isDark
                    ? "border-[#263447] bg-[#1A2433] text-[#CBD5E1] hover:border-[#FF8200]"
                    : "border-slate-300 bg-slate-50 text-[#334155] hover:border-[#D96B00]"
                }`}
              >
                <ZoomIn className="h-3.5 w-3.5" />
                {lang === "sl" ? "Povečaj" : "Zoom"}
              </button>
            </div>
          </div>

          {/* Right: Active screen details */}
          <div className="order-3 lg:col-span-3">
            <span className="inline-block rounded-lg bg-[#FF8200]/15 px-2.5 py-1 text-xs font-extrabold uppercase tracking-wider text-[#FF8200]">
              {activeScreen.badge[lang]}
            </span>
            <h3
              className={`mt-3 text-xl font-extrabold leading-snug ${
                isDark ? "text-[#F8FAFC]" : "text-[#090D12]"
              }`}
            >
              {activeScreen.title[lang]}
            </h3>
            <p className={`mt-1.5 text-sm font-semibold ${isDark ? "text-[#FF8200]" : "text-[#C2410C]"}`}>
              {activeScreen.subtitle[lang]}
            </p>
            <p
              className={`mt-3 text-sm leading-relaxed ${
                isDark ? "text-[#CBD5E1]" : "text-[#334155]"
              }`}
            >
              {activeScreen.description[lang]}
            </p>

            <ul className="mt-5 space-y-2.5">
              {activeScreen.highlights[lang].map((hl) => (
                <li key={hl} className="flex items-start gap-2.5 text-sm">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#22C55E]" />
                  <span className={isDark ? "text-[#CBD5E1]" : "text-[#1E293B]"}>{hl}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>

      {/* Fullscreen Lightbox Modal */}
      {lightboxOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-4 backdrop-blur-md"
          onClick={() => setLightboxOpen(false)}
        >
          <div
            className="relative flex max-h-[94vh] max-w-4xl flex-col items-center"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex w-full items-center justify-between gap-4 text-white">
              <div>
                <div className="text-xs font-extrabold uppercase tracking-wider text-[#FF8200]">
                  {activeScreen.badge[lang]} ({isDark ? (lang === "sl" ? "Noč" : "Dark") : lang === "sl" ? "Dan" : "Light"})
                </div>
                <div className="text-base font-bold">{activeScreen.title[lang]}</div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onToggleTheme}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-bold text-white hover:bg-white/20 cursor-pointer"
                >
                  {isDark ? <Sun className="h-3.5 w-3.5 text-[#FF8200]" /> : <Moon className="h-3.5 w-3.5 text-[#FF8200]" />}
                  {isDark ? (lang === "sl" ? "Dan" : "Day") : lang === "sl" ? "Noč" : "Night"}
                </button>
                <button
                  type="button"
                  onClick={() => setLightboxOpen(false)}
                  aria-label="Close"
                  className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/20 bg-white/10 text-white hover:bg-white/20 cursor-pointer"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            <div className="relative flex items-center gap-3">
              <button
                type="button"
                onClick={prev}
                aria-label="Previous"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-white/20 bg-white/10 text-white hover:bg-white/20 cursor-pointer"
              >
                <ChevronLeft className="h-5 w-5" />
              </button>
              <img
                src={currentImg}
                alt={activeScreen.title[lang]}
                className="max-h-[82vh] w-auto rounded-2xl border border-white/15 shadow-2xl"
              />
              <button
                type="button"
                onClick={next}
                aria-label="Next"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-white/20 bg-white/10 text-white hover:bg-white/20 cursor-pointer"
              >
                <ChevronRight className="h-5 w-5" />
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
