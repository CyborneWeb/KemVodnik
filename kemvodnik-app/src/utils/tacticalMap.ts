import type { ContentLanguage } from "../types/models";
import {
  buildWindArrowheadPoints,
  degToCardinal,
  normalizeAngleDeg,
} from "./windDirection";
import type { GeoPoint } from "./zoneCalculator";

export type TacticalMarkerKind = "command" | "decon" | "water";

export interface TacticalMarker {
  /** Unique identifier (`command`, `decon`, or `water-1`, `water-2`, ...). */
  id?: string;
  kind: TacticalMarkerKind;
  point: GeoPoint;
}

export interface TacticalMarkerMeta {
  kind: TacticalMarkerKind;
  /** Whether multiple pins of this kind may exist simultaneously on the map. */
  allowMultiple: boolean;
  shortSl: string;
  shortEn: string;
  nameSl: string;
  nameEn: string;
  fill: string;
  stroke: string;
  textColor: string;
}

export const TACTICAL_MARKER_ORDER: readonly TacticalMarkerKind[] = [
  "command",
  "decon",
  "water",
];

export const TACTICAL_MARKER_META: Record<TacticalMarkerKind, TacticalMarkerMeta> =
  {
    command: {
      kind: "command",
      allowMultiple: false,
      shortSl: "PM",
      shortEn: "CP",
      nameSl: "Poveljniško mesto (PM)",
      nameEn: "Command Post (CP)",
      fill: "#2563EB",
      stroke: "#FFFFFF",
      textColor: "#FFFFFF",
    },
    decon: {
      kind: "decon",
      allowMultiple: false,
      shortSl: "DEKON",
      shortEn: "DECON",
      nameSl: "Dekontaminacija (DEKON)",
      nameEn: "Decontamination (DECON)",
      fill: "#D97706",
      stroke: "#FEF3C7",
      textColor: "#FFFFFF",
    },
    water: {
      kind: "water",
      allowMultiple: true,
      shortSl: "VODA",
      shortEn: "WATER",
      nameSl: "Vodni vir",
      nameEn: "Water Source",
      fill: "#0891B2",
      stroke: "#E0F2FE",
      textColor: "#FFFFFF",
    },
  };

/**
 * Returns the geographic bearing of the safe upwind side (180° opposite the
 * downwind hazard plume), i.e., the sector from which units should approach.
 */
export function computeUpwindApproachBearing(downwindDeg: number): number {
  return Math.round(normalizeAngleDeg(downwindDeg + 180)) % 360;
}

/**
 * Formats a concise localized upwind approach summary
 * (e.g. `iz SZ (315°)` in SL or `from NW (315°)` in EN).
 */
export function formatUpwindApproachSummary(
  downwindDeg: number,
  lang: ContentLanguage = "sl"
): string {
  const upwindDeg = computeUpwindApproachBearing(downwindDeg);
  const cardinal = degToCardinal(upwindDeg, lang);
  return lang === "en"
    ? `from ${cardinal} (${upwindDeg}°)`
    : `iz ${cardinal} (${upwindDeg}°)`;
}

export interface UpwindApproachGeometry {
  /** Safe upwind bearing (opposite of downwind plume), [0..359]. */
  upwindSideDeg: number;
  /** Arrow tail on the outer safe upwind side. */
  startX: number;
  startY: number;
  /** Arrow tip pointing inward toward the incident from the safe upwind side. */
  tipX: number;
  tipY: number;
  /** SVG `<Polygon points="...">` string for the green inward arrowhead. */
  arrowheadPoints: string;
  /** Anchor for the upright `PRISTOP (PROTI VETRU)` pill label. */
  labelX: number;
  labelY: number;
}

/**
 * Computes screen-space geometry for the green `PRISTOP (PROTI VETRU)` arrow
 * placed on the safe upwind side (180° opposite the downwind plume) and pointing
 * inward toward the incident corridor.
 */
export function computeUpwindApproachGeometry(params: {
  spillX: number;
  spillY: number;
  downwindDeg: number;
  yellowPx: number;
  greenPx: number;
  windReachPx: number;
  canvasWidth: number;
  canvasHeight: number;
}): UpwindApproachGeometry {
  const {
    spillX,
    spillY,
    downwindDeg,
    yellowPx,
    greenPx,
    windReachPx,
    canvasWidth,
    canvasHeight,
  } = params;

  const upwindSideDeg = computeUpwindApproachBearing(downwindDeg);
  const upwindRad = ((upwindSideDeg - 90) * Math.PI) / 180;
  const ux = Math.cos(upwindRad);
  const uy = Math.sin(upwindRad);

  const maxVisibleRadius = Math.min(canvasWidth, canvasHeight) * 0.44;
  const desiredOuter = Math.max(
    greenPx + 46,
    Math.min(windReachPx * 0.72, maxVisibleRadius)
  );
  const outerDist = Math.min(Math.max(desiredOuter, 76), Math.max(82, maxVisibleRadius));
  const innerDist = Math.max(
    yellowPx + 8,
    Math.min(greenPx + 10, outerDist - 34)
  );
  const finalOuter = Math.max(outerDist, innerDist + 32);

  const startX = spillX + ux * finalOuter;
  const startY = spillY + uy * finalOuter;
  const tipX = spillX + ux * innerDist;
  const tipY = spillY + uy * innerDist;

  // Arrow points inward from the upwind side toward the spill (along downwindDeg)
  const arrowheadPoints = buildWindArrowheadPoints(tipX, tipY, downwindDeg, 16);

  // Place the upright pill label slightly outside the arrow start on the safe upwind side
  const labelDist = finalOuter + 18;
  const labelX = spillX + ux * labelDist;
  const labelY = spillY + uy * labelDist;

  return {
    upwindSideDeg,
    startX,
    startY,
    tipX,
    tipY,
    arrowheadPoints,
    labelX,
    labelY,
  };
}

/**
 * Adds or updates a tactical marker without mutating the input array.
 * - Singleton kinds (`command`, `decon`): replaces any existing marker of the same kind.
 * - Multi-pin kinds (`water`): appends a new uniquely-identified water source pin.
 */
export function upsertTacticalMarker(
  markers: readonly TacticalMarker[],
  kind: TacticalMarkerKind,
  point: GeoPoint
): TacticalMarker[] {
  const meta = TACTICAL_MARKER_META[kind];
  if (meta.allowMultiple) {
    let maxSeq = 0;
    for (const m of markers) {
      if (m.kind === kind && m.id) {
        const match = m.id.match(/-(\d+)$/);
        if (match) {
          maxSeq = Math.max(maxSeq, Number(match[1]));
        }
      }
    }
    const nextSeq = Math.max(
      maxSeq + 1,
      markers.filter((m) => m.kind === kind).length + 1
    );
    return [
      ...markers,
      {
        id: `${kind}-${nextSeq}`,
        kind,
        point: { lat: point.lat, lon: point.lon },
      },
    ];
  }

  const next = markers.filter((m) => m.kind !== kind);
  next.push({ id: kind, kind, point: { lat: point.lat, lon: point.lon } });
  return next;
}

/**
 * Removes all tactical markers of a given kind without mutating the input array.
 */
export function removeTacticalMarker(
  markers: readonly TacticalMarker[],
  kind: TacticalMarkerKind
): TacticalMarker[] {
  return markers.filter((m) => m.kind !== kind);
}

/**
 * Removes only the most recently added marker of a given kind (e.g. "Undo last" water source).
 */
export function removeLastTacticalMarker(
  markers: readonly TacticalMarker[],
  kind: TacticalMarkerKind
): TacticalMarker[] {
  let lastIdx = -1;
  for (let i = markers.length - 1; i >= 0; i--) {
    if (markers[i].kind === kind) {
      lastIdx = i;
      break;
    }
  }
  if (lastIdx === -1) return [...markers];
  return [...markers.slice(0, lastIdx), ...markers.slice(lastIdx + 1)];
}

/**
 * Formats the concise map pin badge text (e.g. `PM`, `DEKON`, `VODA` when 1 water source
 * or `VODA 1`, `VODA 2`, ... when multiple water sources are placed).
 */
export function formatTacticalPinBadge(
  kind: TacticalMarkerKind,
  indexWithinKind: number,
  totalOfKind: number,
  lang: ContentLanguage = "sl"
): string {
  const meta = TACTICAL_MARKER_META[kind];
  const base = lang === "en" ? meta.shortEn : meta.shortSl;
  if (meta.allowMultiple && totalOfKind > 1) {
    return `${base} ${indexWithinKind + 1}`;
  }
  return base;
}

/**
 * Formats the report display name for a tactical marker (e.g. `Vodni vir` when single,
 * or `Vodni vir 1`, `Vodni vir 2`, ... when multiple water sources are placed).
 */
export function formatTacticalMarkerReportName(
  kind: TacticalMarkerKind,
  indexWithinKind: number,
  totalOfKind: number,
  lang: ContentLanguage = "sl"
): string {
  const meta = TACTICAL_MARKER_META[kind];
  const base = lang === "en" ? meta.nameEn : meta.nameSl;
  if (meta.allowMultiple && totalOfKind > 1) {
    return `${base} ${indexWithinKind + 1}`;
  }
  return base;
}

export type MapTapAction =
  | { type: "ignored-locked" }
  | { type: "place-pin"; kind: TacticalMarkerKind }
  | { type: "move-spill" };

/**
 * Determines how a single tap on the satellite zone sketch should behave.
 * When `sketchLocked` is true, accidental taps (e.g. rain droplets or gloves)
 * are safely ignored and never shift the spill center or tactical markers.
 */
export function resolveMapTapAction(params: {
  sketchLocked: boolean;
  activePinPlacement: TacticalMarkerKind | null;
}): MapTapAction {
  if (params.sketchLocked) {
    return { type: "ignored-locked" };
  }
  if (params.activePinPlacement) {
    return { type: "place-pin", kind: params.activePinPlacement };
  }
  return { type: "move-spill" };
}
