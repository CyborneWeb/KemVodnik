import type { ContentLanguage, ErgGreenDistance, ErgGuide } from "../types/models";

export interface GeoPoint {
  lat: number;
  lon: number;
}

export type IncidentScenario = "spill" | "fire";

export interface TihSelection {
  spillSize: "small" | "large";
  timeOfDay: "day" | "night";
  inWater: boolean;
}

export interface ParsedErgEvacuation {
  immediateIsolateM: number | null;
  largeSpillEvacM: number | null;
  largeSpillDownwind: boolean;
  fireEvacM: number | null;
}

export interface ComputedZones {
  /** Hot / Danger zone radius (Initial Isolation Distance) in meters */
  redRadiusM: number;
  /** Warm / Decontamination buffer outer radius in meters */
  yellowRadiusM: number;
  /** Suggested visual outer ring of the Cold / Green safe zone in meters */
  greenOuterM: number;
  /** Recommended evacuation / protective action distance in meters (if defined) */
  evacuationRadiusM: number | null;
  /** True when evacuation distance applies primarily downwind (v smeri vetra) */
  evacuationDownwind: boolean;
  /** Source label shown to the responder */
  sourceLabel: string;
  /** True when TIH Table 3 warning applies (large spill of major TIH gas) */
  isTable3LargeSpill: boolean;
  /** True when ERG guide specifies a fire tank evacuation radius */
  hasFireScenario: boolean;
  /** Raw parsed ERG values for scenario switching */
  parsedErg: ParsedErgEvacuation;
}

/** Default fallback coordinates (Ljubljana, Slovenia) when no GPS fix is available */
export const DEFAULT_SLOVENIA_CENTER: GeoPoint = {
  lat: 46.0569,
  lon: 14.5058,
};

const EARTH_RADIUS_M = 6378137;
const TILE_SIZE = 256;

function roundToStep(value: number, step: number): number {
  return Math.round(value / step) * step;
}

function parseFirstMeters(text: string): number | null {
  const regex = /(\d+(?:[.,]\d+)?)\s*(km|kilometr\w*|metr\w*|m\b)/gi;
  const matches: number[] = [];
  let m: RegExpExecArray | null;
  while ((m = regex.exec(text)) !== null) {
    const num = parseFloat(m[1].replace(",", "."));
    if (!Number.isFinite(num) || num <= 0) continue;
    const unit = m[2].toLowerCase();
    const meters = unit.startsWith("k") ? num * 1000 : num;
    matches.push(Math.round(meters));
  }
  if (matches.length === 0) return null;
  // When both liquid (50 m) and solid (25 m) are listed in the same sentence,
  // pick the more conservative (larger) value for firefighter safety.
  return Math.max(...matches);
}

/**
 * Extracts structured metric distances from an ERG guide's evacuation text.
 */
export function parseErgEvacuation(guide: ErgGuide | null): ParsedErgEvacuation {
  const text = (guide?.evacuation_sl?.trim() || guide?.evacuation_en?.trim() || "").replace(
    /\r\n/g,
    "\n"
  );

  if (!text) {
    return {
      immediateIsolateM: null,
      largeSpillEvacM: null,
      largeSpillDownwind: false,
      fireEvacM: null,
    };
  }

  // Split by ERG section headings (Slovenian & English)
  const lines = text.split("\n");
  let currentSection: "immediate" | "spill" | "fire" = "immediate";
  const sections: Record<"immediate" | "spill" | "fire", string[]> = {
    immediate: [],
    spill: [],
    fire: [],
  };

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;
    const lower = line.toLowerCase();

    if (
      lower.startsWith("takojšen previdnostni") ||
      lower.startsWith("immediate precautionary")
    ) {
      currentSection = "immediate";
      continue;
    }
    if (
      lower.startsWith("večje razlitje") ||
      lower.startsWith("razlitje/razsutje") ||
      lower.startsWith("large spill") ||
      lower.startsWith("spill")
    ) {
      currentSection = "spill";
      continue;
    }
    if (lower === "požar" || lower.startsWith("požar") || lower === "fire") {
      currentSection = "fire";
      continue;
    }

    sections[currentSection].push(line);
  }

  const immediateText = sections.immediate.join(" ");
  const spillText = sections.spill.join(" ");
  const fireText = sections.fire.join(" ");

  const immediateIsolateM = parseFirstMeters(immediateText);
  const largeSpillEvacM = parseFirstMeters(spillText);
  const largeSpillDownwind = /v smeri vetra|v zavetrju|downwind/i.test(spillText);
  const fireEvacM = parseFirstMeters(fireText);

  return {
    immediateIsolateM,
    largeSpillEvacM,
    largeSpillDownwind,
    fireEvacM,
  };
}

/**
 * Computes Red (Hot/Isolation), Yellow (Warm/Decon), Green (Cold/Safe),
 * and Recommended Evacuation zone radii for a substance.
 */
export function computeSafetyZones(
  guide: ErgGuide | null,
  greenDistances: ErgGreenDistance[],
  scenario: IncidentScenario,
  tihSelection: TihSelection,
  lang: ContentLanguage = "sl"
): ComputedZones {
  const isEn = lang === "en";
  const parsedErg = parseErgEvacuation(guide);

  // Filter matching TIH entry if available
  let matchedTih: ErgGreenDistance | null = null;
  if (greenDistances.length > 0) {
    const hasLand = greenDistances.some((d) => d.when_spilled_in_water === 0);
    const hasWater = greenDistances.some((d) => d.when_spilled_in_water === 1);
    const pool =
      hasLand && hasWater
        ? greenDistances.filter((d) =>
            tihSelection.inWater
              ? d.when_spilled_in_water === 1
              : d.when_spilled_in_water === 0
          )
        : greenDistances;

    // Pick the most conservative (largest isolation/protective) entry in pool
    matchedTih = pool.reduce<ErgGreenDistance | null>((best, curr) => {
      if (!best) return curr;
      const bestIso =
        tihSelection.spillSize === "small"
          ? best.small_isolate_m ?? 0
          : best.large_isolate_m ?? best.small_isolate_m ?? 0;
      const currIso =
        tihSelection.spillSize === "small"
          ? curr.small_isolate_m ?? 0
          : curr.large_isolate_m ?? curr.small_isolate_m ?? 0;
      return currIso > bestIso ? curr : best;
    }, null);
  }

  let redRadiusM = parsedErg.immediateIsolateM ?? 50;
  let evacuationRadiusM: number | null = null;
  let evacuationDownwind = false;
  let isTable3LargeSpill = false;
  let sourceLabel = guide
    ? isEn
      ? `ERG Guide ${guide.guide_number}`
      : `ERG Vodič ${guide.guide_number}`
    : isEn
      ? "Default"
      : "Privzeto";

  if (scenario === "fire" && parsedErg.fireEvacM) {
    // Tank / vehicle fire scenario from ERG Orange Guide
    redRadiusM = Math.max(parsedErg.immediateIsolateM ?? 100, 100);
    evacuationRadiusM = parsedErg.fireEvacM;
    evacuationDownwind = false;
    sourceLabel = guide
      ? isEn
        ? `ERG Guide ${guide.guide_number} · Fire`
        : `ERG Vodič ${guide.guide_number} · Požar`
      : isEn
        ? "Tank Fire"
        : "Požar cisterne";
  } else if (matchedTih) {
    const isLarge = tihSelection.spillSize === "large";
    const isNight = tihSelection.timeOfDay === "night";

    isTable3LargeSpill =
      isLarge &&
      matchedTih.large_isolate_m === null &&
      matchedTih.large_day_km === null &&
      matchedTih.large_night_km === null;

    if (isTable3LargeSpill) {
      redRadiusM = Math.max(
        matchedTih.small_isolate_m ?? 100,
        parsedErg.immediateIsolateM ?? 100,
        150
      );
      evacuationRadiusM = Math.max(
        (matchedTih.small_night_km ?? 1.5) * 1000,
        parsedErg.fireEvacM ?? 1000
      );
      evacuationDownwind = true;
      sourceLabel = isEn
        ? `TIH Table 3 · Large (${isNight ? "Night" : "Day"})`
        : `TIH Tabela 3 · Veliko (${isNight ? "Noč" : "Dan"})`;
    } else {
      const isoM = isLarge
        ? matchedTih.large_isolate_m
        : matchedTih.small_isolate_m;
      const protectKm = isLarge
        ? isNight
          ? matchedTih.large_night_km
          : matchedTih.large_day_km
        : isNight
          ? matchedTih.small_night_km
          : matchedTih.small_day_km;

      if (isoM && isoM > 0) {
        redRadiusM = isoM;
      }
      if (protectKm && protectKm > 0) {
        evacuationRadiusM = Math.round(protectKm * 1000);
        evacuationDownwind = true;
      }
      sourceLabel = isEn
        ? `TIH Green Table · ${isLarge ? "Large" : "Small"} · ${
            isNight ? "Night" : "Day"
          }${tihSelection.inWater ? " · In Water" : ""}`
        : `TIH Zelena tabela · ${isLarge ? "Veliko" : "Majhno"} · ${
            isNight ? "Noč" : "Dan"
          }${tihSelection.inWater ? " · V vodi" : ""}`;
    }
  } else {
    // Standard ERG spill scenario
    if (parsedErg.largeSpillEvacM && parsedErg.largeSpillEvacM > redRadiusM) {
      evacuationRadiusM = parsedErg.largeSpillEvacM;
      evacuationDownwind = parsedErg.largeSpillDownwind;
    } else if (parsedErg.fireEvacM && parsedErg.fireEvacM > redRadiusM) {
      evacuationRadiusM = parsedErg.fireEvacM;
      evacuationDownwind = false;
    }
    sourceLabel = guide
      ? isEn
        ? `ERG Guide ${guide.guide_number} · Spill`
        : `ERG Vodič ${guide.guide_number} · Razlitje`
      : isEn
        ? "General Isolation"
        : "Splošna izolacija";
  }

  // Warm / Yellow decontamination corridor outside Red Zone (GZS hazmat practice)
  const rawYellow = Math.max(redRadiusM * 1.5, redRadiusM + 25);
  let yellowRadiusM = roundToStep(rawYellow, 5);

  // Keep yellow visibly nested inside evacuation when evacuation is close
  if (
    evacuationRadiusM !== null &&
    evacuationRadiusM > redRadiusM + 20 &&
    yellowRadiusM >= evacuationRadiusM
  ) {
    yellowRadiusM = roundToStep(
      redRadiusM + (evacuationRadiusM - redRadiusM) * 0.5,
      5
    );
  }

  // Visual outer boundary of the Green / Cold safe ring
  const greenOuterM = roundToStep(
    Math.max(yellowRadiusM * 1.4, yellowRadiusM + 40),
    10
  );

  return {
    redRadiusM,
    yellowRadiusM,
    greenOuterM,
    evacuationRadiusM,
    evacuationDownwind,
    sourceLabel,
    isTable3LargeSpill,
    hasFireScenario: parsedErg.fireEvacM !== null,
    parsedErg,
  };
}

export function formatDistanceMetric(
  meters: number | null,
  lang: ContentLanguage = "sl"
): string {
  if (meters === null || !Number.isFinite(meters)) return "—";
  if (meters >= 1000) {
    const km = meters / 1000;
    const raw = Number.isInteger(km) ? km.toString() : km.toFixed(1);
    const formatted = lang === "en" ? raw : raw.replace(".", ",");
    return `${formatted} km`;
  }
  return `${Math.round(meters)} m`;
}

/**
 * Web Mercator ground resolution (meters per pixel) at a given latitude and zoom.
 */
export function metersPerPixel(lat: number, zoom: number): number {
  const clampedLat = Math.max(-85, Math.min(85, lat));
  return (
    (156543.03392 * Math.cos((clampedLat * Math.PI) / 180)) /
    Math.pow(2, zoom)
  );
}

/**
 * Projects lat/lon to global Web Mercator pixel coordinates at a given zoom.
 */
export function latLonToWorldPx(
  lat: number,
  lon: number,
  zoom: number
): { x: number; y: number } {
  const clampedLat = Math.max(-85.05112878, Math.min(85.05112878, lat));
  const scale = TILE_SIZE * Math.pow(2, zoom);
  const x = ((lon + 180) / 360) * scale;
  const sinLat = Math.sin((clampedLat * Math.PI) / 180);
  const y =
    (0.5 - Math.log((1 + sinLat) / (1 - sinLat)) / (4 * Math.PI)) * scale;
  return { x, y };
}

/**
 * Converts global Web Mercator pixel coordinates back to lat/lon.
 */
export function worldPxToLatLon(
  x: number,
  y: number,
  zoom: number
): GeoPoint {
  const scale = TILE_SIZE * Math.pow(2, zoom);
  const lon = (x / scale) * 360 - 180;
  const n = Math.PI - (2 * Math.PI * y) / scale;
  const lat = (180 / Math.PI) * Math.atan(0.5 * (Math.exp(n) - Math.exp(-n)));
  return { lat, lon };
}

/**
 * Offsets a geographic point by East/North meters.
 */
export function offsetGeoPoint(
  origin: GeoPoint,
  eastM: number,
  northM: number
): GeoPoint {
  const dLat = (northM / EARTH_RADIUS_M) * (180 / Math.PI);
  const cosLat = Math.max(0.05, Math.cos((origin.lat * Math.PI) / 180));
  const dLon = (eastM / (EARTH_RADIUS_M * cosLat)) * (180 / Math.PI);
  return {
    lat: Math.max(-85, Math.min(85, origin.lat + dLat)),
    lon: ((origin.lon + dLon + 540) % 360) - 180,
  };
}

/**
 * Computes exact Haversine distance (meters) and compass bearing (0-360° from North)
 * from point A to point B.
 */
export function distanceAndBearing(
  from: GeoPoint,
  to: GeoPoint
): { distanceM: number; bearingDeg: number; cardinalSl: string; cardinalEn: string } {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const lat1 = toRad(from.lat);
  const lat2 = toRad(to.lat);
  const dLat = toRad(to.lat - from.lat);
  const dLon = toRad(to.lon - from.lon);

  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  const distanceM = EARTH_RADIUS_M * c;

  const y = Math.sin(dLon) * Math.cos(lat2);
  const x =
    Math.cos(lat1) * Math.sin(lat2) -
    Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLon);
  const bearingDeg = ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;

  const cardinalsSl = ["S", "SV", "V", "JV", "J", "JZ", "Z", "SZ"];
  const cardinalsEn = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];
  const idx = Math.round(bearingDeg / 45) % 8;
  return {
    distanceM,
    bearingDeg,
    cardinalSl: cardinalsSl[idx],
    cardinalEn: cardinalsEn[idx],
  };
}

/**
 * Picks an integer OSM tile zoom level (11..18) so `maxRadiusM` fits nicely inside `viewportPx`.
 */
export function pickInitialZoom(
  maxRadiusM: number,
  lat: number,
  viewportPx: number
): number {
  const desiredMetersPerPx = (maxRadiusM * 2.35) / Math.max(220, viewportPx);
  for (let z = 18; z >= 10; z--) {
    if (metersPerPixel(lat, z) >= desiredMetersPerPx) {
      return z;
    }
  }
  return 10;
}

/**
 * Picks a clean rounded metric scale bar length (e.g. 25 m, 50 m, 100 m, 500 m, 1 km).
 */
export function pickScaleBar(
  mpp: number,
  maxBarPx = 92,
  lang: ContentLanguage = "sl"
): {
  meters: number;
  widthPx: number;
  label: string;
} {
  const niceSteps = [
    10, 20, 25, 50, 100, 200, 250, 500, 1000, 2000, 5000, 10000,
  ];
  const maxMeters = mpp * maxBarPx;
  let chosen = niceSteps[0];
  for (const s of niceSteps) {
    if (s <= maxMeters) {
      chosen = s;
    } else {
      break;
    }
  }
  return {
    meters: chosen,
    widthPx: Math.max(28, Math.round(chosen / mpp)),
    label: formatDistanceMetric(chosen, lang),
  };
}

export interface WindDirectionOption {
  id: string;
  label: string;
  labelEn: string;
  /** Direction the wind blows TOWARDS (downwind azimuth in degrees clockwise from North) */
  downwindDeg: number | null;
}

export const WIND_OPTIONS: WindDirectionOption[] = [
  { id: "none", label: "360°", labelEn: "360°", downwindDeg: null },
  { id: "N", label: "S", labelEn: "N", downwindDeg: 0 },
  { id: "NE", label: "SV", labelEn: "NE", downwindDeg: 45 },
  { id: "E", label: "V", labelEn: "E", downwindDeg: 90 },
  { id: "SE", label: "JV", labelEn: "SE", downwindDeg: 135 },
  { id: "S", label: "J", labelEn: "S", downwindDeg: 180 },
  { id: "SW", label: "JZ", labelEn: "SW", downwindDeg: 225 },
  { id: "W", label: "Z", labelEn: "W", downwindDeg: 270 },
  { id: "NW", label: "SZ", labelEn: "NW", downwindDeg: 315 },
];
