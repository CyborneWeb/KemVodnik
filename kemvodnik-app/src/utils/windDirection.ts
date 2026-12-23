import type { ContentLanguage } from "../types/models";
import type { WindDirectionOption } from "./zoneCalculator";

export type WindSource = "manual" | "weather" | "compass";

export const CARDINALS_SL = ["S", "SV", "V", "JV", "J", "JZ", "Z", "SZ"] as const;
export const CARDINALS_EN = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"] as const;
export const WIND_OPTION_IDS = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"] as const;

/**
 * Normalizes any finite angle in degrees into the half-open interval [0, 360).
 */
export function normalizeAngleDeg(deg: number): number {
  if (!Number.isFinite(deg)) return 0;
  const wrapped = ((deg % 360) + 360) % 360;
  return wrapped === 0 ? 0 : wrapped;
}

/**
 * Converts meteorological wind direction (degrees FROM which the wind blows,
 * e.g. Open-Meteo `wind_direction_10m`) into the downwind plume azimuth
 * (degrees TOWARDS which gas/smoke drifts).
 *
 * Example: North wind (0°, from N) pushes plume South (180°, J/S).
 */
export function meteoFromToDownwindDeg(windFromDeg: number): number {
  return normalizeAngleDeg(windFromDeg + 180);
}

/**
 * Maps any azimuth in degrees (0° = North, 90° = East) to an 8-point compass cardinal.
 */
export function degToCardinal(
  deg: number,
  lang: ContentLanguage = "sl"
): string {
  const normalized = normalizeAngleDeg(deg);
  const idx = Math.round(normalized / 45) % 8;
  return lang === "en" ? CARDINALS_EN[idx] : CARDINALS_SL[idx];
}

/**
 * Maps any azimuth in degrees to the nearest 8-point `WIND_OPTIONS` preset ID ("N".."NW").
 */
export function degToWindOptionId(deg: number): string {
  const normalized = normalizeAngleDeg(deg);
  const idx = Math.round(normalized / 45) % 8;
  return WIND_OPTION_IDS[idx];
}

/**
 * Builds a `WindDirectionOption` preserving exact downwind degrees (from live weather or compass)
 * alongside localized Slovenian/English cardinal labels.
 */
export function buildCustomWindOption(downwindDeg: number): WindDirectionOption {
  const roundedDeg = Math.round(normalizeAngleDeg(downwindDeg)) % 360;
  return {
    id: degToWindOptionId(roundedDeg),
    label: degToCardinal(roundedDeg, "sl"),
    labelEn: degToCardinal(roundedDeg, "en"),
    downwindDeg: roundedDeg,
  };
}

export interface RawHeadingReading {
  trueHeading?: number | null;
  magHeading?: number | null;
  accuracy?: number | null;
}

export interface ResolvedCompassHeading {
  /** Normalized heading in integer degrees [0, 359], clockwise from North. */
  degrees: number;
  /** True when true north was available; false when using magnetic north fallback. */
  isTrueNorth: boolean;
  /** Cardinal label in Slovenian ("S".."SZ"). */
  cardinalSl: string;
  /** Cardinal label in English ("N".."NW"). */
  cardinalEn: string;
}

/**
 * Resolves the best available heading from `expo-location`'s `LocationHeadingObject`.
 *
 * Prefers `trueHeading` when valid (`>= 0`), and automatically falls back to `magHeading`
 * when `trueHeading` is `-1` (e.g. when GPS/location permission is not granted),
 * allowing 100% offline compass aiming without requiring location permissions.
 */
export function resolveHeadingDegrees(
  reading: RawHeadingReading | null | undefined
): ResolvedCompassHeading | null {
  if (!reading) return null;

  const hasTrue =
    typeof reading.trueHeading === "number" &&
    Number.isFinite(reading.trueHeading) &&
    reading.trueHeading >= 0;
  const hasMag =
    typeof reading.magHeading === "number" &&
    Number.isFinite(reading.magHeading) &&
    reading.magHeading >= 0;

  if (!hasTrue && !hasMag) return null;

  const rawDeg = hasTrue
    ? (reading.trueHeading as number)
    : (reading.magHeading as number);
  const degrees = Math.round(normalizeAngleDeg(rawDeg)) % 360;

  return {
    degrees,
    isTrueNorth: hasTrue,
    cardinalSl: degToCardinal(degrees, "sl"),
    cardinalEn: degToCardinal(degrees, "en"),
  };
}

/**
 * Converts meters per second to kilometers per hour.
 */
export function msToKmh(speedMs: number): number {
  if (!Number.isFinite(speedMs) || speedMs < 0) return 0;
  return speedMs * 3.6;
}

/**
 * Formats wind speed with both m/s and km/h for fast field interpretation
 * (e.g. `4,2 m/s (15 km/h)` in SL, `4.2 m/s (15 km/h)` in EN).
 */
export function formatWindSpeed(
  speedMs: number,
  lang: ContentLanguage = "sl"
): string {
  const safeMs = Number.isFinite(speedMs) && speedMs >= 0 ? speedMs : 0;
  const msRaw = safeMs.toFixed(1);
  const msFormatted = lang === "en" ? msRaw : msRaw.replace(".", ",");
  const kmhRounded = Math.round(msToKmh(safeMs));
  return `${msFormatted} m/s (${kmhRounded} km/h)`;
}

/**
 * Formats compact wind speed in m/s for tight map overlays (e.g. `4,2 m/s` or `4.2 m/s`).
 */
export function formatWindSpeedShort(
  speedMs: number,
  lang: ContentLanguage = "sl"
): string {
  const safeMs = Number.isFinite(speedMs) && speedMs >= 0 ? speedMs : 0;
  const msRaw = safeMs.toFixed(1);
  const msFormatted = lang === "en" ? msRaw : msRaw.replace(".", ",");
  return `${msFormatted} m/s`;
}

/**
 * Computes the animation loop duration (ms) for downwind plume flow particles.
 *
 * - Manual / compass mode (`speedMs` null/undefined): calm, clearly readable 1850 ms cycle.
 * - Live weather auto-wind: scales smoothly from 2700 ms (0 m/s calm) down to 900 ms (≥15 m/s strong wind).
 */
export function computeWindAnimationDurationMs(
  speedMs: number | null | undefined
): number {
  if (typeof speedMs !== "number" || !Number.isFinite(speedMs) || speedMs < 0) {
    return 1850;
  }
  const clamped = Math.max(0, Math.min(15, speedMs));
  return Math.round(2700 - (clamped / 15) * 1800);
}

/**
 * Builds SVG `<Polygon points="...">` string for a bold downwind chevron arrowhead
 * centered at `(tipX, tipY)` pointing along `downwindDeg` (0° = North / up, 90° = East / right).
 */
export function buildWindArrowheadPoints(
  tipX: number,
  tipY: number,
  downwindDeg: number,
  sizePx = 15
): string {
  const rad = ((normalizeAngleDeg(downwindDeg) - 90) * Math.PI) / 180;
  const ux = Math.cos(rad);
  const uy = Math.sin(rad);
  const px = -uy;
  const py = ux;

  const length = Math.max(6, sizePx);
  const halfWidth = length * 0.56;
  const notchDepth = length * 0.68;

  const leftX = tipX - ux * length + px * halfWidth;
  const leftY = tipY - uy * length + py * halfWidth;
  const notchX = tipX - ux * notchDepth;
  const notchY = tipY - uy * notchDepth;
  const rightX = tipX - ux * length - px * halfWidth;
  const rightY = tipY - uy * length - py * halfWidth;

  const fmt = (n: number) => Number(n.toFixed(2));
  return `${fmt(tipX)},${fmt(tipY)} ${fmt(leftX)},${fmt(leftY)} ${fmt(notchX)},${fmt(notchY)} ${fmt(rightX)},${fmt(rightY)}`;
}
