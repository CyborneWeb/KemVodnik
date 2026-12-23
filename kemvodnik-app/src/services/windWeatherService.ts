import type { ContentLanguage } from "../types/models";
import { isValidGeoPoint } from "../utils/situationReport";
import {
  meteoFromToDownwindDeg,
  msToKmh,
  normalizeAngleDeg,
} from "../utils/windDirection";
import type { GeoPoint } from "../utils/zoneCalculator";

export const OPEN_METEO_FORECAST_API = "https://api.open-meteo.com/v1/forecast";
const DEFAULT_WIND_TIMEOUT_MS = 8000;

export interface WeatherWindReading {
  /** Meteorological direction wind blows FROM (0-359°, 0 = North). */
  windFromDeg: number;
  /** Downwind plume direction wind blows TOWARDS (0-359°, 0 = North). */
  downwindDeg: number;
  /** Instantaneous wind speed at 10 m above ground in m/s. */
  speedMs: number;
  /** Instantaneous wind speed at 10 m above ground in km/h. */
  speedKmh: number;
  /** Wind gusts at 10 m above ground in m/s, when provided. */
  gustsMs: number | null;
  /** Observation/model timestamp string returned by Open-Meteo. */
  observedAt: string | null;
  /** Coordinates for which wind was queried. */
  coordinates: GeoPoint;
  /** Weather provider name. */
  source: "Open-Meteo";
}

export type WindFetchResult =
  | { status: "ok"; reading: WeatherWindReading }
  | { status: "offline"; message: string }
  | { status: "error"; message: string };

interface OpenMeteoCurrentWindResponse {
  current?: {
    time?: string;
    wind_speed_10m?: number;
    wind_direction_10m?: number;
    wind_gusts_10m?: number;
  };
  error?: boolean;
  reason?: string;
}

export interface FetchCurrentWindOptions {
  language?: ContentLanguage;
  fetchFn?: typeof fetch;
  timeoutMs?: number;
}

/**
 * Builds the Open-Meteo current 10m wind request URL for WGS84 coordinates.
 * Uses m/s as base unit so both m/s and km/h can be displayed cleanly.
 */
export function buildOpenMeteoWindUrl(point: GeoPoint): string {
  const lat = point.lat.toFixed(5);
  const lon = point.lon.toFixed(5);
  return `${OPEN_METEO_FORECAST_API}?latitude=${lat}&longitude=${lon}&current=wind_speed_10m,wind_direction_10m,wind_gusts_10m&wind_speed_unit=ms`;
}

/**
 * Fetches live 10m wind speed & direction for the spill center coordinates from Open-Meteo.
 *
 * Requires an active internet connection. When offline or unreachable, returns
 * `{ status: "offline", message }` so the UI can guide the responder to the
 * 100% offline Compass or manual wind direction buttons.
 */
export async function fetchCurrentWind(
  point: GeoPoint | null | undefined,
  options?: FetchCurrentWindOptions
): Promise<WindFetchResult> {
  const lang: ContentLanguage = options?.language === "en" ? "en" : "sl";
  const isEn = lang === "en";

  if (!isValidGeoPoint(point)) {
    return {
      status: "error",
      message: isEn
        ? "Invalid spill coordinates for weather lookup."
        : "Neveljavne koordinate izliva za pridobitev vremena.",
    };
  }

  const fetchImpl = options?.fetchFn ?? fetch;
  const timeoutMs = options?.timeoutMs ?? DEFAULT_WIND_TIMEOUT_MS;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetchImpl(buildOpenMeteoWindUrl(point), {
      method: "GET",
      signal: controller.signal,
      headers: {
        Accept: "application/json",
      },
    });
    clearTimeout(timeout);

    if (!response.ok) {
      return {
        status: "error",
        message: isEn
          ? `Weather service unavailable (HTTP ${response.status}). Use Compass or manual direction.`
          : `Vremenska storitev ni dosegljiva (HTTP ${response.status}). Uporabite Kompas ali ročno izbiro.`,
      };
    }

    const payload = (await response.json()) as OpenMeteoCurrentWindResponse;
    const current = payload?.current;
    const rawSpeed = current?.wind_speed_10m;
    const rawDirFrom = current?.wind_direction_10m;
    const rawGusts = current?.wind_gusts_10m;

    if (
      typeof rawSpeed !== "number" ||
      !Number.isFinite(rawSpeed) ||
      rawSpeed < 0 ||
      typeof rawDirFrom !== "number" ||
      !Number.isFinite(rawDirFrom)
    ) {
      return {
        status: "error",
        message: isEn
          ? "Weather service returned incomplete wind data. Use Compass or manual direction."
          : "Vremenska storitev je vrnila nepopolne podatke o vetru. Uporabite Kompas ali ročno izbiro.",
      };
    }

    const windFromDeg = Math.round(normalizeAngleDeg(rawDirFrom)) % 360;
    const downwindDeg = Math.round(meteoFromToDownwindDeg(rawDirFrom)) % 360;
    const speedMs = Math.round(rawSpeed * 10) / 10;
    const speedKmh = Math.round(msToKmh(rawSpeed) * 10) / 10;
    const gustsMs =
      typeof rawGusts === "number" && Number.isFinite(rawGusts) && rawGusts >= 0
        ? Math.round(rawGusts * 10) / 10
        : null;

    return {
      status: "ok",
      reading: {
        windFromDeg,
        downwindDeg,
        speedMs,
        speedKmh,
        gustsMs,
        observedAt: typeof current?.time === "string" ? current.time : null,
        coordinates: { lat: point.lat, lon: point.lon },
        source: "Open-Meteo",
      },
    };
  } catch (err) {
    clearTimeout(timeout);
    const msg = err instanceof Error ? err.message : String(err);
    const isNetworkOrTimeout =
      (err instanceof Error && err.name === "AbortError") ||
      /network request failed|failed to fetch|offline|timed out|internet|enotfound|econnrefused|fetch failed/i.test(
        msg
      );

    if (isNetworkOrTimeout) {
      return {
        status: "offline",
        message: isEn
          ? "No internet connection — automatic weather wind fetch requires internet. Use Compass (works 100% offline) or manual buttons."
          : "Ni internetne povezave — samodejna pridobitev vetra (vreme) zahteva internet. Uporabite Kompas (deluje 100 % offline) ali ročno izbiro.",
      };
    }

    return {
      status: "error",
      message: isEn
        ? "Could not fetch wind data. Use Compass (offline) or manual selection."
        : "Pridobitev podatkov o vetru ni uspela. Uporabite Kompas (offline) ali ročno izbiro.",
    };
  }
}
