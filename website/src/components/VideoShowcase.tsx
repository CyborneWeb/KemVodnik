import React, { useRef, useState } from "react";
import { Download, Film, Play, RotateCcw } from "lucide-react";
import type { Lang, ThemeMode } from "../data/content";

interface VideoShowcaseProps {
  lang: Lang;
  theme: ThemeMode;
}

interface Chapter {
  timeSec: number;
  timeLabel: string;
  label: Record<Lang, string>;
}

const CHAPTERS: Chapter[] = [
  { timeSec: 0, timeLabel: "0:00", label: { sl: "Uvod", en: "Intro" } },
  { timeSec: 5.5, timeLabel: "0:06", label: { sl: "ADR tabla & iskanje", en: "ADR Plate & Search" } },
  { timeSec: 13.5, timeLabel: "0:14", label: { sl: "Nevarnosti & Kemler", en: "Hazards & Kemler" } },
  { timeSec: 20.5, timeLabel: "0:21", label: { sl: "OVO & ukrepi", en: "PPE & Actions" } },
  { timeSec: 28.5, timeLabel: "0:29", label: { sl: "Satelitska skica con", en: "Zone Map & Wind" } },
  { timeSec: 37.0, timeLabel: "0:37", label: { sl: "Terenska orodja", en: "Field Tools" } },
  { timeSec: 45.5, timeLabel: "0:46", label: { sl: "Nočni & dnevni način", en: "Night & Day Mode" } },
  { timeSec: 53.0, timeLabel: "0:53", label: { sl: "Prenos", en: "Download" } },
];

export const VideoShowcase: React.FC<VideoShowcaseProps> = ({ lang, theme }) => {
  const isDark = theme === "dark";
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [hasStarted, setHasStarted] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);

  const handlePlay = () => {
    setHasStarted(true);
    const el = videoRef.current;
    if (el) {
      el.play().catch(() => {});
    }
  };

  const jumpTo = (sec: number) => {
    setHasStarted(true);
    const el = videoRef.current;
    if (el) {
      el.currentTime = sec;
      el.play().catch(() => {});
    }
  };

  const activeChapterIdx = CHAPTERS.reduce((acc, ch, idx) => {
    return currentTime >= ch.timeSec - 0.15 ? idx : acc;
  }, 0);

  return (
    <section
      id="video"
      className={`scroll-mt-24 py-16 sm:py-20 ${
        isDark ? "bg-[#090D12]" : "bg-[#F1F5F9]"
      }`}
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        {/* Section header */}
        <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div className="max-w-2xl">
            <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-[#FF8200]/40 bg-[#FF8200]/10 px-3 py-1 text-xs font-extrabold uppercase tracking-wider text-[#FF8200]">
              <Film className="h-3.5 w-3.5" />
              {lang === "sl" ? "Video predstavitev · 1 min" : "1-Minute Video Tour"}
            </div>
            <h2
              className={`text-3xl font-extrabold tracking-tight sm:text-4xl ${
                isDark ? "text-[#F8FAFC]" : "text-[#090D12]"
              }`}
            >
              {lang === "sl"
                ? "Spoznajte KemVodnik v eni minuti"
                : "See KemVodnik in Action (1 Minute)"}
            </h2>
            <p
              className={`mt-3 text-base ${
                isDark ? "text-[#94A3B8]" : "text-[#475569]"
              }`}
            >
              {lang === "sl"
                ? "Hiter vizualni pregled vseh ključnih zaslonov — od interaktivne ADR oranžne table in satelitske skice varnostnih con do terenskih orodij ter nočnega in dnevnega načina."
                : "A concise visual walkthrough of all key screens — from the interactive ADR orange plate and satellite zone sketch to glove-friendly tools and Night/Day modes."}
            </p>
          </div>

          <a
            href="./video/kemvodnik-predstavitev-sl.mp4"
            download="kemvodnik-predstavitev-sl.mp4"
            className={`inline-flex shrink-0 items-center gap-2 self-start rounded-xl border px-4 py-2.5 text-sm font-bold transition sm:self-auto ${
              isDark
                ? "border-[#3B506B] bg-[#121923] text-[#F8FAFC] hover:border-[#FF8200] hover:bg-[#1A2433]"
                : "border-slate-300 bg-white text-[#090D12] shadow-sm hover:border-[#D96B00]"
            }`}
          >
            <Download className="h-4 w-4 text-[#FF8200]" />
            {lang === "sl" ? "Prenesi video (MP4)" : "Download Video (MP4)"}
          </a>
        </div>

        {/* Video Frame Container */}
        <div
          className={`overflow-hidden rounded-3xl border p-3 sm:p-4 ${
            isDark
              ? "border-[#263447] bg-[#121923]/95 shadow-2xl shadow-black/50"
              : "border-slate-300 bg-white shadow-lg"
          }`}
        >
          <div className="relative aspect-video w-full overflow-hidden rounded-2xl bg-[#090D12] ring-1 ring-white/10">
            <video
              ref={videoRef}
              className="h-full w-full object-cover"
              src="./video/kemvodnik-predstavitev-sl.mp4"
              poster="./video/kemvodnik-predstavitev-poster.jpg"
              controls={hasStarted}
              playsInline
              preload="metadata"
              onPlay={() => setHasStarted(true)}
              onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
            />

            {/* Custom high-contrast Play Overlay before playback starts */}
            {!hasStarted && (
              <button
                type="button"
                onClick={handlePlay}
                aria-label={
                  lang === "sl"
                    ? "Predvajaj predstavitveni video"
                    : "Play presentation video"
                }
                className="group absolute inset-0 flex flex-col items-center justify-center bg-black/30 transition hover:bg-black/20 cursor-pointer"
              >
                <span className="flex h-20 w-20 items-center justify-center rounded-full bg-[#FF8200] text-[#090D12] shadow-2xl shadow-[#FF8200]/50 ring-8 ring-[#FF8200]/25 transition duration-200 group-hover:scale-110 group-hover:bg-[#FF9526] sm:h-24 sm:w-24">
                  <Play className="ml-1 h-9 w-9 fill-current sm:h-10 sm:w-10" />
                </span>
                <span className="mt-4 inline-flex items-center gap-2 rounded-full border border-white/20 bg-[#090D12]/80 px-4 py-1.5 text-xs font-extrabold uppercase tracking-wider text-white backdrop-blur-md">
                  {lang === "sl"
                    ? "Predvajaj predstavitev · 0:59 · Full HD"
                    : "Play Walkthrough · 0:59 · Full HD"}
                </span>
              </button>
            )}
          </div>

          {/* Interactive Chapter Jump Bar */}
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 px-1">
            <div className="flex flex-wrap items-center gap-1.5">
              {CHAPTERS.map((ch, idx) => {
                const isActive = hasStarted && idx === activeChapterIdx;
                return (
                  <button
                    key={ch.timeLabel}
                    type="button"
                    onClick={() => jumpTo(ch.timeSec)}
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-bold transition cursor-pointer ${
                      isActive
                        ? "border-[#FF8200] bg-[#FF8200]/15 text-[#FF8200]"
                        : isDark
                          ? "border-[#263447] bg-[#1A2433]/70 text-[#CBD5E1] hover:border-[#FF8200]/60 hover:text-white"
                          : "border-slate-200 bg-slate-50 text-[#334155] hover:border-[#D96B00]/60 hover:text-[#090D12]"
                    }`}
                  >
                    <span className="font-mono text-[11px] font-extrabold text-[#FF8200]">
                      {ch.timeLabel}
                    </span>
                    <span>{ch.label[lang]}</span>
                  </button>
                );
              })}
            </div>

            {hasStarted && (
              <button
                type="button"
                onClick={() => jumpTo(0)}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-bold transition cursor-pointer ${
                  isDark
                    ? "border-[#263447] bg-[#1A2433]/70 text-[#94A3B8] hover:border-[#FF8200] hover:text-white"
                    : "border-slate-200 bg-slate-50 text-[#475569] hover:border-[#D96B00] hover:text-[#090D12]"
                }`}
              >
                <RotateCcw className="h-3.5 w-3.5" />
                {lang === "sl" ? "Od začetka" : "Replay"}
              </button>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};
