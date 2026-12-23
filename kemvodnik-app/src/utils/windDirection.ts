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

/**
 * Signed shortest angular difference from `fromDeg` to `toDeg` in `(-180, 180]`.
 * Prevents 359° -> 1° wraparound jumps when smoothing live compass headings.
 */
export function shortestAngleDeltaDeg(fromDeg: number, toDeg: number): number {
  const diff = ((normalizeAngleDeg(toDeg) - normalizeAngleDeg(fromDeg) + 540) % 360) - 180;
  return diff === -180 ? 180 : diff;
}

/**
 * Circular exponential smoothing filter for live magnetometer headings.
 * Reduces sensor jitter while preserving shortest-arc continuity across North (0°/360°).
 */
export function smoothHeadingDeg(
  prevDeg: number | null,
  nextDeg: number,
  alpha = 0.28,
  deadbandDeg = 0.8
): number {
  const normalizedNext = normalizeAngleDeg(nextDeg);
  if (prevDeg === null || !Number.isFinite(prevDeg)) {
    return normalizedNext;
  }
  const delta = shortestAngleDeltaDeg(prevDeg, normalizedNext);
  if (Math.abs(delta) < deadbandDeg) {
    return normalizeAngleDeg(prevDeg);
  }
  return normalizeAngleDeg(prevDeg + delta * alpha);
}

/**
 * Converts a screen-space drag or tap offset `(dx, dy)` into geographic North-Up
 * world pixel delta when the map canvas is rotated counter-clockwise by `mapRotationDeg`
 * (heading-up mode).
 */
export function screenDeltaToWorldDelta(
  dx: number,
  dy: number,
  mapRotationDeg: number
): { dx: number; dy: number } {
  const norm = normalizeAngleDeg(mapRotationDeg);
  if (norm === 0) return { dx, dy };
  const rad = (norm * Math.PI) / 180;
  const c = Math.cos(rad);
  const s = Math.sin(rad);
  return {
    dx: dx * c - dy * s,
    dy: dx * s + dy * c,
  };
}

/**
 * Commits an active GPU gesture transform `(tx, ty, scale)` back into geographic
 * world coordinates (in `startZoom` pixels) and clamped `nextZoom` with zero
 * visual jump when the transform resets to `(0, 0, 1)`.
 */
export function commitMapGestureTransform(params: {
  startWorldX: number;
  startWorldY: number;
  startZoom: number;
  tx: number;
  ty: number;
  scale: number;
  mapRotationDeg: number;
  minZoom: number;
  maxZoom: number;
}): { worldX: number; worldY: number; nextZoom: number } {
  const safeScale =
    Number.isFinite(params.scale) && params.scale > 0.05 ? params.scale : 1;
  const nextZoom = Math.max(
    params.minZoom,
    Math.min(params.maxZoom, params.startZoom + Math.log2(safeScale))
  );
  const effectiveScale = Math.pow(2, nextZoom - params.startZoom);
  const screenOffsetX = -params.tx / effectiveScale;
  const screenOffsetY = -params.ty / effectiveScale;
  const worldOffset = screenDeltaToWorldDelta(
    screenOffsetX,
    screenOffsetY,
    params.mapRotationDeg
  );
  return {
    worldX: params.startWorldX + worldOffset.dx,
    worldY: params.startWorldY + worldOffset.dy,
    nextZoom,
  };
}

/**
 * Generates an SVG wedge path for the user's forward field-of-view compass beam.
 */
export function buildUserHeadingConePath(
  cx: number,
  cy: number,
  radiusPx: number,
  headingDeg: number,
  halfAngleDeg = 28
): string {
  const startRad = ((normalizeAngleDeg(headingDeg) - halfAngleDeg - 90) * Math.PI) / 180;
  const endRad = ((normalizeAngleDeg(headingDeg) + halfAngleDeg - 90) * Math.PI) / 180;
  const x1 = cx + radiusPx * Math.cos(startRad);
  const y1 = cy + radiusPx * Math.sin(startRad);
  const x2 = cx + radiusPx * Math.cos(endRad);
  const y2 = cy + radiusPx * Math.sin(endRad);
  const fmt = (n: number) => Number(n.toFixed(2));
  return `M ${fmt(cx)} ${fmt(cy)} L ${fmt(x1)} ${fmt(y1)} A ${fmt(radiusPx)} ${fmt(radiusPx)} 0 0 1 ${fmt(x2)} ${fmt(y2)} Z`;
}

/**
 * Generates SVG `<Polygon points="...">` for a crisp navigation arrow centered on `(cx, cy)`
 * pointing along `headingDeg` (0° = North / up, 90° = East / right).
 */
export function buildUserLocationArrowPoints(
  cx: number,
  cy: number,
  headingDeg: number,
  sizePx = 19
): string {
  const rad = ((normalizeAngleDeg(headingDeg) - 90) * Math.PI) / 180;
  const ux = Math.cos(rad);
  const uy = Math.sin(rad);
  const px = -uy;
  const py = ux;

  const tipX = cx + ux * (sizePx * 0.62);
  const tipY = cy + uy * (sizePx * 0.62);
  const leftX = cx - ux * (sizePx * 0.44) + px * (sizePx * 0.48);
  const leftY = cy - uy * (sizePx * 0.44) + py * (sizePx * 0.48);
  const notchX = cx - ux * (sizePx * 0.2);
  const notchY = cy - uy * (sizePx * 0.2);
  const rightX = cx - ux * (sizePx * 0.44) - px * (sizePx * 0.48);
  const rightY = cy - uy * (sizePx * 0.44) - py * (sizePx * 0.48);

  const fmt = (n: number) => Number(n.toFixed(2));
  return `${fmt(tipX)},${fmt(tipY)} ${fmt(leftX)},${fmt(leftY)} ${fmt(notchX)},${fmt(notchY)} ${fmt(rightX)},${fmt(rightY)}`;
}
