import type { ContentLanguage } from "../types/models";
import {
  TACTICAL_MARKER_ORDER,
  formatTacticalMarkerReportName,
  formatUpwindApproachSummary,
  type TacticalMarker,
} from "./tacticalMap";
import { formatWindSpeed } from "./windDirection";
import {
  type ComputedZones,
  type GeoPoint,
  type IncidentScenario,
  type WindDirectionOption,
  distanceAndBearing,
  formatDistanceMetric,
} from "./zoneCalculator";

export interface SituationReportInput {
  unNumber?: string | null;
  substanceName?: string | null;
  kemlerHin?: string | null;
  ergGuideNumber?: number | null;
  ergGuideTitle?: string | null;
  /**
   * Confirmed geographic WGS84 coordinates of the spill center.
   * Pass `null` or `undefined` when coordinates have not been acquired by GPS
   * or explicitly placed/entered by the user (never pass placeholder defaults).
   */
  coordinates?: GeoPoint | null;
  /** Computed safety zones matching the active ZoneMapCard display */
  zones?: ComputedZones | null;
  /** Active wind direction option; ignored if `downwindDeg` is null (360° / no wind) */
  wind?: WindDirectionOption | null;
  /** Optional live wind speed in m/s (from weather fetch), included in wind line when present */
  windSpeedMs?: number | null;
  /** Optional tactical markers placed on the satellite sketch (Command Post, Decon, Hydrant/Water) */
  tacticalMarkers?: readonly TacticalMarker[] | null;
  /** Active scenario displayed on the zone sketch */
  scenario?: IncidentScenario;
  /** Active app language ("sl" default, "en" supported) */
  language?: ContentLanguage;
}

export interface FormattedSituationReport {
  title: string;
  message: string;
  mapUrl: string | null;
  formattedCoordinates: string | null;
  hasCoordinates: boolean;
}

const COORD_DECIMALS = 5;

/**
 * Verifies that a point represents valid geographic WGS84 coordinates
 * (latitude in [-90, 90], longitude in [-180, 180]), not screen/pixel coordinates.
 */
export function isValidGeoPoint(
  point: GeoPoint | null | undefined
): point is GeoPoint {
  if (!point) return false;
  const { lat, lon } = point;
  if (typeof lat !== "number" || typeof lon !== "number") return false;
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return false;
  return lat >= -90 && lat <= 90 && lon >= -180 && lon <= 180;
}

/**
 * Formats valid WGS84 coordinates consistently to 5 decimal places (~1.1 m precision)
 * as `lat, lon`, or returns `null` when coordinates are absent or invalid.
 */
export function formatGeoCoordinates(
  point: GeoPoint | null | undefined
): string | null {
  if (!isValidGeoPoint(point)) return null;
  return `${point.lat.toFixed(COORD_DECIMALS)}, ${point.lon.toFixed(COORD_DECIMALS)}`;
}

/**
 * Builds a universal map link from confirmed WGS84 coordinates (no network call or API key required).
 * Returns `null` if coordinates are missing or invalid.
 */
export function buildMapLocationUrl(
  point: GeoPoint | null | undefined
): string | null {
  if (!isValidGeoPoint(point)) return null;
  const lat = point.lat.toFixed(COORD_DECIMALS);
  const lon = point.lon.toFixed(COORD_DECIMALS);
  return `https://www.google.com/maps/search/?api=1&query=${lat},${lon}`;
}

function cleanText(value: string | null | undefined): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

/**
 * Builds a clear, structured, offline-ready incident report for ReCO 112 and field units
 * using only verified data from the active ZoneMapCard view.
 * Missing or unconfirmed fields are omitted or explicitly marked as undetermined — never fabricated.
 */
export function buildSituationReport(
  input: SituationReportInput
): FormattedSituationReport {
  const lang: ContentLanguage = input.language === "en" ? "en" : "sl";
  const isEn = lang === "en";

  const unNumber = cleanText(input.unNumber);
  const substanceName = cleanText(input.substanceName);
  const kemlerHin = cleanText(input.kemlerHin);
  const ergGuideNumber =
    typeof input.ergGuideNumber === "number" && Number.isFinite(input.ergGuideNumber)
      ? input.ergGuideNumber
      : null;
  const ergGuideTitle = cleanText(input.ergGuideTitle);

  const formattedCoordinates = formatGeoCoordinates(input.coordinates);
  const hasCoordinates = formattedCoordinates !== null;
  const mapUrl = buildMapLocationUrl(input.coordinates);

  const title = unNumber
    ? isEn
      ? `KemVodnik – Spill Report (UN ${unNumber})`
      : `KemVodnik – Poročilo o izlivu (UN ${unNumber})`
    : isEn
      ? "KemVodnik – Spill Report"
      : "KemVodnik – Poročilo o izlivu";

  const lines: string[] = [];
  lines.push(
    isEn
      ? "KEMVODNIK – SPILL SITUATION REPORT"
      : "KEMVODNIK – POROČILO O IZLIVU"
  );

  // Substance identity section (UN + name + Kemler + ERG + scenario)
  const substanceLines: string[] = [];
  if (unNumber && substanceName) {
    substanceLines.push(
      `${isEn ? "SUBSTANCE" : "SNOV"}: UN ${unNumber} – ${substanceName}`
    );
  } else if (unNumber) {
    substanceLines.push(`${isEn ? "SUBSTANCE" : "SNOV"}: UN ${unNumber}`);
  } else if (substanceName) {
    substanceLines.push(`${isEn ? "SUBSTANCE" : "SNOV"}: ${substanceName}`);
  }

  if (kemlerHin) {
    substanceLines.push(`Kemler / HIN: ${kemlerHin}`);
  }

  if (ergGuideNumber !== null) {
    const guideLine = ergGuideTitle
      ? `${ergGuideNumber} – ${ergGuideTitle}`
      : `${ergGuideNumber}`;
    substanceLines.push(`${isEn ? "ERG Guide" : "ERG vodnik"}: ${guideLine}`);
  }

  if (input.scenario) {
    const scenarioText =
      input.scenario === "fire"
        ? isEn
          ? "Tank Fire"
          : "Požar cisterne"
        : isEn
          ? "Spill / Leak"
          : "Razlitje / Uhajanje";
    const sourceSuffix = cleanText(input.zones?.sourceLabel);
    substanceLines.push(
      `${isEn ? "Scenario" : "Scenarij"}: ${scenarioText}${
        sourceSuffix ? ` (${sourceSuffix})` : ""
      }`
    );
  }

  if (substanceLines.length > 0) {
    lines.push("");
    lines.push(...substanceLines);
  }

  // Spill center coordinates & map link (only include real confirmed coordinates)
  lines.push("");
  if (hasCoordinates && formattedCoordinates) {
    lines.push(
      `${isEn ? "SPILL COORDINATES" : "KOORDINATE IZLIVA"}: ${formattedCoordinates}`
    );
    if (mapUrl) {
      lines.push(`${isEn ? "Map" : "Zemljevid"}: ${mapUrl}`);
    }
  } else {
    lines.push(
      `${isEn ? "SPILL COORDINATES" : "KOORDINATE IZLIVA"}: ${
        isEn ? "Not set" : "Ni določeno"
      }`
    );
  }

  // Safety zones matching the active ZoneMapCard display
  if (input.zones) {
    const { redRadiusM, yellowRadiusM, evacuationRadiusM, evacuationDownwind } =
      input.zones;

    lines.push("");
    lines.push(isEn ? "SAFETY ZONES:" : "VARNOSTNE CONE:");
    lines.push(
      `• ${isEn ? "Red zone (isolation)" : "Rdeča cona (izolacija)"}: ${formatDistanceMetric(
        redRadiusM,
        lang
      )}`
    );
    lines.push(
      `• ${isEn ? "Yellow zone (decontamination)" : "Rumena cona (dekontaminacija)"}: ${formatDistanceMetric(
        yellowRadiusM,
        lang
      )}`
    );
    lines.push(
      `• ${isEn ? "Green zone (safe)" : "Zelena cona (varna)"}: >${formatDistanceMetric(
        yellowRadiusM,
        lang
      )}`
    );

    if (
      typeof evacuationRadiusM === "number" &&
      Number.isFinite(evacuationRadiusM) &&
      evacuationRadiusM > 0
    ) {
      const downwindNote = evacuationDownwind
        ? isEn
          ? " (downwind)"
          : " (v smeri vetra)"
        : "";
      lines.push(
        `• ${isEn ? "Evacuation" : "Evakuacija"}: ${formatDistanceMetric(
          evacuationRadiusM,
          lang
        )}${downwindNote}`
      );
    }
  }

  // Wind direction (only when explicitly chosen, i.e., downwindDeg !== null)
  if (
    input.wind &&
    typeof input.wind.downwindDeg === "number" &&
    Number.isFinite(input.wind.downwindDeg)
  ) {
    const windLabel = isEn ? input.wind.labelEn : input.wind.label;
    const speedSuffix =
      typeof input.windSpeedMs === "number" &&
      Number.isFinite(input.windSpeedMs) &&
      input.windSpeedMs >= 0
        ? ` · ${formatWindSpeed(input.windSpeedMs, lang)}`
        : "";
    lines.push("");
    lines.push(
      `${isEn ? "WIND DIRECTION (downwind)" : "SMER VETRA (v smeri vetra)"}: ${windLabel} (${Math.round(
        input.wind.downwindDeg
      )}°)${speedSuffix}`
    );
    lines.push(
      `${isEn ? "APPROACH (UPWIND)" : "PRISTOP (PROTI VETRU)"}: ${formatUpwindApproachSummary(
        input.wind.downwindDeg,
        lang
      )}`
    );
  }

  // Placed tactical markers (Command Post, Decon, one or more Water Sources)
  if (input.tacticalMarkers && input.tacticalMarkers.length > 0) {
    const orderedValid: Array<{
      marker: TacticalMarker;
      idxInKind: number;
      totalInKind: number;
    }> = [];

    for (const kind of TACTICAL_MARKER_ORDER) {
      const group = input.tacticalMarkers.filter(
        (m) => m.kind === kind && isValidGeoPoint(m.point)
      );
      group.forEach((marker, idxInKind) => {
        orderedValid.push({
          marker,
          idxInKind,
          totalInKind: group.length,
        });
      });
    }

    if (orderedValid.length > 0) {
      lines.push("");
      lines.push(isEn ? "TACTICAL MARKERS:" : "TAKTIČNE TOČKE:");
      for (const { marker, idxInKind, totalInKind } of orderedValid) {
        const coords = formatGeoCoordinates(marker.point);
        if (!coords) continue;
        let relSuffix = "";
        if (hasCoordinates && input.coordinates) {
          const rel = distanceAndBearing(input.coordinates, marker.point);
          const dir = isEn ? rel.cardinalEn : rel.cardinalSl;
          relSuffix = ` (${formatDistanceMetric(rel.distanceM, lang)} ${dir})`;
        }
        const label = formatTacticalMarkerReportName(
          marker.kind,
          idxInKind,
          totalInKind,
          lang
        );
        lines.push(`• ${label}: ${coords}${relSuffix}`);
      }
    }
  }

  return {
    title,
    message: lines.join("\n"),
    mapUrl,
    formattedCoordinates,
    hasCoordinates,
  };
}
