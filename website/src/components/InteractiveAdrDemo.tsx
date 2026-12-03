import React, { useMemo, useState } from "react";
import { AlertTriangle, BookOpen, ShieldAlert, Sparkles, Wind } from "lucide-react";
import {
  DEMO_SUBSTANCES,
  KEMLER_DIGITS,
  type DemoSubstance,
  type Lang,
  type ThemeMode,
} from "../data/content";

interface InteractiveAdrDemoProps {
  lang: Lang;
  theme: ThemeMode;
}

export const InteractiveAdrDemo: React.FC<InteractiveAdrDemoProps> = ({ lang, theme }) => {
  const isDark = theme === "dark";
  const [selectedUn, setSelectedUn] = useState<string>("1836");
  const [customWaterX, setCustomWaterX] = useState<boolean | null>(null);

  const substance: DemoSubstance = useMemo(
    () => DEMO_SUBSTANCES.find((s) => s.un === selectedUn) ?? DEMO_SUBSTANCES[0],
    [selectedUn]
  );

  const effectiveKemler = useMemo(() => {
    const baseDigits = substance.kemler.replace(/^X/i, "");
    const hasX = customWaterX !== null ? customWaterX : substance.kemler.startsWith("X");
    return `${hasX ? "X" : ""}${baseDigits}`;
  }, [substance, customWaterX]);

  const isWaterReactive = effectiveKemler.startsWith("X");

  const digitBreakdown = useMemo(() => {
    const chars = effectiveKemler.split("");
    return chars
      .map((ch, idx) => {
        const desc = KEMLER_DIGITS[ch]?.[lang];
        if (!desc) return null;
        const prev = idx > 0 ? chars[idx - 1] : null;
        const isDoubled = prev === ch && ch !== "X" && ch !== "0";
        return {
          char: ch,
          desc,
          isDoubled,
          role:
            ch === "X"
              ? lang === "sl"
                ? "Prepoved vode"
                : "Water prohibition"
              : idx === (chars[0] === "X" ? 1 : 0)
                ? lang === "sl"
                  ? "Glavna nevarnost"
                  : "Primary hazard"
                : isDoubled
                  ? lang === "sl"
                    ? "Povečana stopnja nevarnosti"
                    : "Intensified hazard"
                  : lang === "sl"
                    ? "Dodatna nevarnost"
                    : "Secondary hazard",
        };
      })
      .filter(Boolean) as Array<{
      char: string;
      desc: string;
      isDoubled: boolean;
      role: string;
    }>;
  }, [effectiveKemler, lang]);

  return (
    <section
      id="demo"
      className={`scroll-mt-24 py-20 sm:py-24 ${
        isDark ? "border-y border-[#1E2A3A] bg-[#0C121A]/80" : "border-y border-slate-200 bg-white/80"
      }`}
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="mb-10 max-w-2xl">
          <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-[#FF8200]/40 bg-[#FF8200]/10 px-3 py-1 text-xs font-extrabold uppercase tracking-wider text-[#FF8200]">
            <Sparkles className="h-3.5 w-3.5" />
            {lang === "sl" ? "Interaktivni predogled" : "Interactive Preview"}
          </div>
          <h2
            className={`text-3xl font-extrabold tracking-tight sm:text-4xl ${
              isDark ? "text-[#F8FAFC]" : "text-[#090D12]"
            }`}
          >
            {lang === "sl"
              ? "Preizkusite ADR oranžno tablo v živo"
              : "Try the ADR Orange Plate Live"}
          </h2>
          <p className={`mt-3 text-base leading-relaxed ${isDark ? "text-[#94A3B8]" : "text-[#475569]"}`}>
            {lang === "sl"
              ? "Izberite eno izmed pogostih nevarnih snovi na terenu ali preklopite stikalo X na tabli in si oglejte, kako KemVodnik v hipu dekodira nevarnosti, nalepke in varnostne ukrepe."
              : "Pick a common field substance or toggle the X water-reactivity switch on the plate to see how KemVodnik decodes hazards, placards, and safety guidance instantly."}
          </p>
        </div>

        {/* Preset substance pills */}
        <div className="mb-8 flex flex-wrap gap-2.5">
          {DEMO_SUBSTANCES.map((item) => {
            const active = item.un === selectedUn;
            return (
              <button
                key={item.un}
                type="button"
                onClick={() => {
                  setSelectedUn(item.un);
                  setCustomWaterX(null);
                }}
                className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2.5 text-sm font-bold transition-all cursor-pointer ${
                  active
                    ? "border-[#FF8200] bg-[#FF8200] text-[#090909] shadow-lg shadow-[#FF8200]/20"
                    : isDark
                      ? "border-[#263447] bg-[#121923] text-[#CBD5E1] hover:border-[#FF8200]/60 hover:bg-[#1A2433]"
                      : "border-slate-300 bg-slate-50 text-[#1E293B] hover:border-[#D96B00] hover:bg-white"
                }`}
              >
                <span className="font-mono font-extrabold">{item.un}</span>
                <span className="opacity-60">·</span>
                <span>
                  {item.un === "1202"
                    ? lang === "sl"
                      ? "Dizel"
                      : "Diesel"
                    : item.un === "1203"
                      ? lang === "sl"
                        ? "Bencin"
                        : "Petrol"
                      : item.un === "1075"
                        ? lang === "sl"
                          ? "UNP / Plin"
                          : "LPG"
                        : item.un === "1005"
                          ? lang === "sl"
                            ? "Amoniak"
                            : "Ammonia"
                          : item.un === "1017"
                            ? lang === "sl"
                              ? "Klor"
                              : "Chlorine"
                            : lang === "sl"
                              ? "Tionil klorid (X88)"
                              : "Thionyl Chloride (X88)"}
                </span>
              </button>
            );
          })}
        </div>

        <div className="grid items-start gap-6 lg:grid-cols-12">
          {/* Left: Authentic European ADR Orange Plate */}
          <div className="lg:col-span-5">
            <div
              className={`rounded-2xl border p-5 ${
                isDark
                  ? "border-[#263447] bg-[#121923]"
                  : "border-slate-300 bg-slate-50 shadow-sm"
              }`}
            >
              <div className="mb-3 flex items-center justify-between">
                <span
                  className={`text-xs font-extrabold uppercase tracking-wider ${
                    isDark ? "text-[#94A3B8]" : "text-[#475569]"
                  }`}
                >
                  {lang === "sl" ? "ADR ORANŽNA TABLA" : "ADR ORANGE PLATE"}
                </span>
                <span
                  className={`text-xs font-semibold ${
                    isDark ? "text-[#64748B]" : "text-[#64748B]"
                  }`}
                >
                  {lang === "sl" ? "Kliknite X za preklop" : "Click X to toggle"}
                </span>
              </div>

              {/* Authentic Plate */}
              <div className="overflow-hidden rounded-xl border-[4px] border-[#0A0A0A] bg-[#FF8200] shadow-xl">
                {/* Top half: Kemler */}
                <div className="relative border-b-[4px] border-[#0A0A0A] px-4 py-4">
                  <div className="mb-1 text-[11px] font-extrabold uppercase tracking-wider text-[#431F00]">
                    KEMLER / HIN
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => setCustomWaterX(!isWaterReactive)}
                      title={
                        lang === "sl"
                          ? "Preklopi predpono X (nevarna reakcija z vodo)"
                          : "Toggle X prefix (violent water reaction)"
                      }
                      className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-lg border-[2.5px] font-mono text-2xl font-extrabold transition-all cursor-pointer ${
                        isWaterReactive
                          ? "border-[#090909] bg-[#DC2626] text-white shadow-md scale-105"
                          : "border-[#090909]/70 bg-[#FF8200] text-[#090909] hover:bg-black/10"
                      }`}
                    >
                      X
                    </button>
                    <div className="flex-1 text-center font-mono text-5xl font-extrabold tracking-[0.14em] text-[#090909] sm:text-6xl">
                      {effectiveKemler}
                    </div>
                    <div className="w-12 shrink-0" />
                  </div>
                </div>

                {/* Bottom half: UN Number */}
                <div className="px-4 py-4">
                  <div className="mb-1 text-[11px] font-extrabold uppercase tracking-wider text-[#431F00]">
                    {lang === "sl" ? "UN ŠTEVILO (4 ŠTEVKE)" : "UN NUMBER (4 DIGITS)"}
                  </div>
                  <div className="text-center font-mono text-5xl font-extrabold tracking-[0.18em] text-[#090909] sm:text-6xl">
                    {substance.un}
                  </div>
                </div>
              </div>

              {/* Placards + quick meta */}
              <div className="mt-5 grid grid-cols-3 gap-2.5 text-center">
                <div
                  className={`rounded-xl border px-2.5 py-2.5 ${
                    isDark
                      ? "border-[#263447] bg-[#1A2433]"
                      : "border-slate-300 bg-white"
                  }`}
                >
                  <div className="text-[10px] font-bold uppercase tracking-wider text-[#94A3B8]">
                    {lang === "sl" ? "ADR Razred" : "ADR Class"}
                  </div>
                  <div
                    className={`mt-0.5 font-mono text-sm font-extrabold ${
                      isDark ? "text-white" : "text-[#090D12]"
                    }`}
                  >
                    {substance.adrClass}
                  </div>
                </div>
                <div
                  className={`rounded-xl border px-2.5 py-2.5 ${
                    isDark
                      ? "border-[#263447] bg-[#1A2433]"
                      : "border-slate-300 bg-white"
                  }`}
                >
                  <div className="text-[10px] font-bold uppercase tracking-wider text-[#94A3B8]">
                    {lang === "sl" ? "Emb. sk." : "PG"}
                  </div>
                  <div
                    className={`mt-0.5 font-mono text-sm font-extrabold ${
                      isDark ? "text-white" : "text-[#090D12]"
                    }`}
                  >
                    {substance.pg}
                  </div>
                </div>
                <div
                  className={`rounded-xl border px-2.5 py-2.5 ${
                    isDark
                      ? "border-[#263447] bg-[#1A2433]"
                      : "border-slate-300 bg-white"
                  }`}
                >
                  <div className="text-[10px] font-bold uppercase tracking-wider text-[#94A3B8]">
                    {lang === "sl" ? "Predor" : "Tunnel"}
                  </div>
                  <div
                    className={`mt-0.5 font-mono text-sm font-extrabold ${
                      isDark ? "text-white" : "text-[#090D12]"
                    }`}
                  >
                    {substance.tunnel}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Right: Live Decoded Substance Card */}
          <div className="lg:col-span-7">
            <div
              className={`rounded-2xl border p-5 sm:p-6 ${
                isDark
                  ? "border-[#263447] bg-[#121923]"
                  : "border-slate-300 bg-white shadow-sm"
              }`}
            >
              {/* Header with title & placards */}
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="min-w-0 flex-1">
                  <div className="mb-1.5 inline-flex items-center gap-2 rounded-lg border border-[#FF8200]/50 bg-[#FF8200]/15 px-2.5 py-1 text-xs font-extrabold text-[#FF8200]">
                    <BookOpen className="h-3.5 w-3.5" />
                    ERG {lang === "sl" ? "Vodič" : "Guide"} {substance.ergGuide} ·{" "}
                    {lang === "sl" ? substance.ergTitleSl : substance.ergTitleEn}
                  </div>
                  <h3
                    className={`mt-1 text-xl font-extrabold leading-snug sm:text-2xl ${
                      isDark ? "text-[#F8FAFC]" : "text-[#090D12]"
                    }`}
                  >
                    {lang === "sl" ? substance.nameSl : substance.nameEn}
                  </h3>
                  <p className={`mt-1 text-sm ${isDark ? "text-[#94A3B8]" : "text-[#475569]"}`}>
                    {lang === "sl" ? substance.nameEn : substance.nameSl}
                  </p>
                </div>

                {/* Real ADR 2025 Placard PNGs */}
                <div className="flex items-center gap-2">
                  {substance.placards.map((p) => (
                    <img
                      key={p}
                      src={p}
                      alt="ADR Placard"
                      className="h-14 w-14 object-contain drop-shadow-md sm:h-16 sm:w-16"
                    />
                  ))}
                </div>
              </div>

              {/* Critical safety banners */}
              <div className="mt-4 space-y-2.5">
                {isWaterReactive && (
                  <div
                    className={`flex items-center gap-3 rounded-xl border-2 px-3.5 py-2.5 ${
                      isDark
                        ? "border-[#EF4444] bg-[#3B0D11] text-[#FCA5A5]"
                        : "border-[#B91C1C] bg-[#FEE2E2] text-[#7F1D1D]"
                    }`}
                  >
                    <AlertTriangle className="h-5 w-5 shrink-0" />
                    <div className="text-sm font-extrabold">
                      {lang === "sl"
                        ? "NEVARNA REAKCIJA Z VODO (X)! Vode ne uporabljajte brez odobritve."
                        : "VIOLENT REACTION WITH WATER (X)! Do not use water without approval."}
                    </div>
                  </div>
                )}

                {substance.tih && (
                  <div
                    className={`flex items-center gap-3 rounded-xl border-2 px-3.5 py-2.5 ${
                      isDark
                        ? "border-[#22C55E] bg-[#0B321B] text-[#86EFAC]"
                        : "border-[#15803D] bg-[#DCFCE7] text-[#14532D]"
                    }`}
                  >
                    <Wind className="h-5 w-5 shrink-0" />
                    <div className="text-sm font-bold">
                      <span className="font-extrabold">
                        {lang === "sl"
                          ? "STRUPENO PRI VDIHAVANJU (TIH): "
                          : "TOXIC INHALATION HAZARD (TIH): "}
                      </span>
                      {lang === "sl" ? substance.tihNoteSl : substance.tihNoteEn}
                    </div>
                  </div>
                )}
              </div>

              {/* Digit-by-digit Kemler Breakdown */}
              <div className="mt-5">
                <div className="mb-2.5 flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-[#FF8200]">
                  <ShieldAlert className="h-4 w-4" />
                  {lang === "sl"
                    ? `Razčlenitev Kemlerjeve kode (${effectiveKemler})`
                    : `Kemler Code Breakdown (${effectiveKemler})`}
                </div>
                <div className="space-y-2">
                  {digitBreakdown.map((item, i) => (
                    <div
                      key={`${item.char}-${i}`}
                      className={`flex items-start gap-3 rounded-xl border px-3.5 py-2.5 ${
                        isDark
                          ? "border-[#263447] bg-[#1A2433]/80"
                          : "border-slate-200 bg-slate-50"
                      }`}
                    >
                      <span
                        className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-md font-mono text-sm font-extrabold ${
                          item.char === "X"
                            ? "bg-[#DC2626] text-white"
                            : "bg-[#FF8200] text-[#090909]"
                        }`}
                      >
                        {item.char}
                      </span>
                      <div className="min-w-0">
                        <div className="text-[11px] font-bold uppercase tracking-wider text-[#94A3B8]">
                          {item.role}
                        </div>
                        <p
                          className={`text-sm font-semibold leading-snug ${
                            isDark ? "text-[#E2E8F0]" : "text-[#1E293B]"
                          }`}
                        >
                          {item.desc}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Isolation summary */}
              <div
                className={`mt-4 rounded-xl border px-3.5 py-2.5 text-xs font-semibold ${
                  isDark
                    ? "border-[#263447] bg-[#0F151E] text-[#CBD5E1]"
                    : "border-slate-200 bg-slate-100 text-[#334155]"
                }`}
              >
                <span className="font-extrabold text-[#FF8200]">
                  {lang === "sl" ? "Evakuacija & izolacija: " : "Evacuation & Isolation: "}
                </span>
                {lang === "sl" ? substance.isolationSl : substance.isolationEn}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
