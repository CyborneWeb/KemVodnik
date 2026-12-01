/**
 * High-contrast color palettes designed for firefighting & hazmat field use.
 *
 * - `dark`: Default night/low-visibility theme (reduces glare, OLED-friendly).
 * - `light`: High-contrast daylight theme (maximum legibility in direct sunlight).
 */

export type ThemeMode = "dark" | "light";

export interface ThemePalette {
  mode: ThemeMode;
  // Core surfaces
  background: string;
  surface: string;
  surfaceElevated: string;
  surfacePressed: string;
  border: string;
  borderStrong: string;
  // Typography
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  // Brand & ADR Orange Plate (standardized European Kemler/UN plate)
  adrOrange: string;
  adrOrangeDark: string;
  adrPlateBorder: string;
  adrPlateText: string;
  adrPlatePlaceholder: string;
  // High-visibility safety semantics
  dangerBg: string;
  dangerBorder: string;
  dangerText: string;
  dangerSolid: string;

  warningBg: string;
  warningBorder: string;
  warningText: string;
  warningSolid: string;

  tihGreenBg: string;
  tihGreenBorder: string;
  tihGreenText: string;
  tihGreenSolid: string;

  infoBg: string;
  infoBorder: string;
  infoText: string;

  // Interactive controls
  accent: string;
  accentText: string;
  tabBarBg: string;
  tabBarBorder: string;
  tabActive: string;
  tabInactive: string;
}

export const DARK_PALETTE: ThemePalette = {
  mode: "dark",
  background: "#090D12",
  surface: "#121923",
  surfaceElevated: "#1A2433",
  surfacePressed: "#223044",
  border: "#263447",
  borderStrong: "#3B506B",

  textPrimary: "#F8FAFC",
  textSecondary: "#CBD5E1",
  textMuted: "#94A3B8",

  adrOrange: "#FF8200",
  adrOrangeDark: "#E06D00",
  adrPlateBorder: "#0A0A0A",
  adrPlateText: "#090909",
  adrPlatePlaceholder: "#5C2E00",

  dangerBg: "#3B0D11",
  dangerBorder: "#EF4444",
  dangerText: "#FCA5A5",
  dangerSolid: "#DC2626",

  warningBg: "#3B2506",
  warningBorder: "#F59E0B",
  warningText: "#FDE68A",
  warningSolid: "#D97706",

  tihGreenBg: "#0B321B",
  tihGreenBorder: "#22C55E",
  tihGreenText: "#86EFAC",
  tihGreenSolid: "#16A34A",

  infoBg: "#0E2540",
  infoBorder: "#38BDF8",
  infoText: "#BAE6FD",

  accent: "#FF8200",
  accentText: "#090909",
  tabBarBg: "#0F151E",
  tabBarBorder: "#243245",
  tabActive: "#FF8200",
  tabInactive: "#94A3B8",
};

export const LIGHT_PALETTE: ThemePalette = {
  mode: "light",
  background: "#F1F5F9",
  surface: "#FFFFFF",
  surfaceElevated: "#E2E8F0",
  surfacePressed: "#CBD5E1",
  border: "#94A3B8",
  borderStrong: "#334155",

  textPrimary: "#090D12",
  textSecondary: "#1E293B",
  textMuted: "#475569",

  adrOrange: "#FF8200",
  adrOrangeDark: "#D96B00",
  adrPlateBorder: "#000000",
  adrPlateText: "#000000",
  adrPlatePlaceholder: "#5C2E00",

  dangerBg: "#FEE2E2",
  dangerBorder: "#B91C1C",
  dangerText: "#7F1D1D",
  dangerSolid: "#B91C1C",

  warningBg: "#FEF3C7",
  warningBorder: "#B45309",
  warningText: "#78350F",
  warningSolid: "#B45309",

  tihGreenBg: "#DCFCE7",
  tihGreenBorder: "#15803D",
  tihGreenText: "#14532D",
  tihGreenSolid: "#15803D",

  infoBg: "#E0F2FE",
  infoBorder: "#0369A1",
  infoText: "#0C4A6E",

  accent: "#D96B00",
  accentText: "#FFFFFF",
  tabBarBg: "#FFFFFF",
  tabBarBorder: "#94A3B8",
  tabActive: "#C2410C",
  tabInactive: "#475569",
};

export const PALETTES: Record<ThemeMode, ThemePalette> = {
  dark: DARK_PALETTE,
  light: LIGHT_PALETTE,
};
