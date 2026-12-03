import React from "react";
import type { ThemeMode } from "../data/content";

interface PhoneMockupProps {
  src: string;
  alt: string;
  theme: ThemeMode;
  size?: "xs" | "sm" | "hero" | "md" | "lg";
  className?: string;
  onClick?: () => void;
  interactiveHint?: string;
}

const SIZE_CLASSES: Record<"xs" | "sm" | "hero" | "md" | "lg", string> = {
  xs: "w-[152px] xl:w-[172px]",
  sm: "w-[196px] sm:w-[212px]",
  hero: "w-[224px] sm:w-[236px] xl:w-[248px]",
  md: "w-[258px] sm:w-[276px]",
  lg: "w-[275px] sm:w-[304px]",
};

export const PhoneMockup: React.FC<PhoneMockupProps> = ({
  src,
  alt,
  theme,
  size = "md",
  className = "",
  onClick,
  interactiveHint,
}) => {
  const isDark = theme === "dark";
  const isCompact = size === "xs";

  return (
    <div
      className={`relative select-none ${SIZE_CLASSES[size]} ${className}`}
      onClick={onClick}
      role={onClick ? "button" : undefined}
      tabIndex={onClick ? 0 : undefined}
      onKeyDown={
        onClick
          ? (e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                onClick();
              }
            }
          : undefined
      }
    >
      {/* Hardware side buttons */}
      <div
        className={`pointer-events-none absolute -right-[3px] top-[22%] h-12 w-[3px] rounded-r-sm ${
          isDark ? "bg-slate-600" : "bg-slate-500"
        }`}
      />
      <div
        className={`pointer-events-none absolute -right-[3px] top-[34%] h-16 w-[3px] rounded-r-sm ${
          isDark ? "bg-slate-600" : "bg-slate-500"
        }`}
      />

      {/* Outer metallic frame */}
      <div
        className={`relative overflow-hidden transition-all duration-300 ${
          isCompact ? "rounded-[2.05rem] p-[7px]" : "rounded-[2.5rem] p-[9px]"
        } ${
          onClick ? "cursor-zoom-in group" : ""
        } ${
          isDark
            ? "bg-gradient-to-b from-[#2A3647] via-[#17202D] to-[#0E141D] ring-1 ring-white/15 shadow-[0_28px_70px_-18px_rgba(0,0,0,0.88),0_0_40px_-14px_rgba(255,130,0,0.22)]"
            : "bg-gradient-to-b from-[#334155] via-[#1E293B] to-[#0F172A] ring-1 ring-slate-900/25 shadow-[0_28px_60px_-16px_rgba(15,23,42,0.38),0_0_32px_-12px_rgba(255,130,0,0.18)]"
        }`}
      >
        {/* Inner black glass bezel */}
        <div
          className={`relative overflow-hidden bg-[#070A0F] ring-1 ring-black/80 ${
            isCompact ? "rounded-[1.65rem]" : "rounded-[2rem]"
          }`}
        >
          {/* Subtle top punch-hole camera */}
          <div className="pointer-events-none absolute left-1/2 top-2.5 z-20 flex -translate-x-1/2 items-center justify-center">
            <div className="h-2.5 w-2.5 rounded-full bg-[#090D12] ring-1 ring-slate-700/80 shadow-inner" />
          </div>

          {/* App screenshot (9:20 ratio) */}
          <div className="relative aspect-[9/20] w-full overflow-hidden bg-[#090D12]">
            <img
              src={src}
              alt={alt}
              loading="lazy"
              className="h-full w-full object-cover object-top transition-transform duration-500 group-hover:scale-[1.015]"
            />

            {/* Subtle top glass sheen */}
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-tr from-transparent via-white/[0.02] to-white/[0.07]" />

            {onClick && interactiveHint && (
              <div className="pointer-events-none absolute inset-x-0 bottom-4 flex justify-center opacity-0 transition-opacity duration-200 group-hover:opacity-100">
                <span className="rounded-full bg-black/80 px-3 py-1 text-[11px] font-bold tracking-wide text-white backdrop-blur-md ring-1 ring-white/15">
                  {interactiveHint}
                </span>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
