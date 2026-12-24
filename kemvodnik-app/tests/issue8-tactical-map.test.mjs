import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

import { buildSituationReport } from "../src/utils/situationReport.ts";
import {
  TACTICAL_MARKER_META,
  TACTICAL_MARKER_ORDER,
  computeUpwindApproachBearing,
  computeUpwindApproachGeometry,
  formatTacticalMarkerReportName,
  formatTacticalPinBadge,
  formatUpwindApproachSummary,
  removeLastTacticalMarker,
  removeTacticalMarker,
  resolveMapTapAction,
  upsertTacticalMarker,
} from "../src/utils/tacticalMap.ts";
import { buildCustomWindOption } from "../src/utils/windDirection.ts";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const APP_ROOT = path.resolve(__dirname, "..");

test("Upwind approach bearing and geometry place green PRISTOP arrow on the safe upwind side opposite downwind plume", () => {
  assert.equal(computeUpwindApproachBearing(180), 0);
  assert.equal(formatUpwindApproachSummary(180, "sl"), "iz S (0°)");
  assert.equal(formatUpwindApproachSummary(180, "en"), "from N (0°)");

  assert.equal(computeUpwindApproachBearing(135), 315);
  assert.equal(formatUpwindApproachSummary(135, "sl"), "iz SZ (315°)");
  assert.equal(formatUpwindApproachSummary(135, "en"), "from NW (315°)");

  const geom = computeUpwindApproachGeometry({
    spillX: 200,
    spillY: 200,
    downwindDeg: 180,
    yellowPx: 35,
    greenPx: 50,
    windReachPx: 140,
    canvasWidth: 400,
    canvasHeight: 400,
  });
  assert.equal(geom.upwindSideDeg, 0);
  assert.ok(geom.startY < 200, "arrow tail should be on the North (upwind) side");
  assert.ok(geom.tipY < 200, "arrow tip should stop on the upwind side outside hazard core");
  assert.ok(geom.tipY > geom.startY, "arrow should point inward toward the spill");
  assert.ok(geom.labelY < geom.startY, "pill label should sit cleanly outside arrow start");
  assert.equal(geom.arrowheadPoints.split(" ").length, 4);
});

test("Sketch lock prevents accidental spill movement and tactical pin placement on map taps", () => {
  assert.deepEqual(
    resolveMapTapAction({ sketchLocked: true, activePinPlacement: null }),
    { type: "ignored-locked" }
  );
  assert.deepEqual(
    resolveMapTapAction({ sketchLocked: true, activePinPlacement: "water" }),
    { type: "ignored-locked" }
  );
  assert.deepEqual(
    resolveMapTapAction({ sketchLocked: false, activePinPlacement: "decon" }),
    { type: "place-pin", kind: "decon" }
  );
  assert.deepEqual(
    resolveMapTapAction({ sketchLocked: false, activePinPlacement: null }),
    { type: "move-spill" }
  );
});

test("Tactical markers keep PM/DEKON singletons and support unlimited numbered Water Sources with undo", () => {
  assert.deepEqual(TACTICAL_MARKER_ORDER, ["command", "decon", "water"]);
  assert.equal(TACTICAL_MARKER_META.command.allowMultiple, false);
  assert.equal(TACTICAL_MARKER_META.decon.allowMultiple, false);
  assert.equal(TACTICAL_MARKER_META.water.allowMultiple, true);
  assert.equal(TACTICAL_MARKER_META.water.nameSl, "Vodni vir");
  assert.equal(TACTICAL_MARKER_META.water.nameEn, "Water Source");

  let markers = [];
  markers = upsertTacticalMarker(markers, "command", { lat: 46.0575, lon: 14.5042 });
  markers = upsertTacticalMarker(markers, "decon", { lat: 46.0571, lon: 14.5049 });
  markers = upsertTacticalMarker(markers, "water", { lat: 46.0562, lon: 14.5064 });
  markers = upsertTacticalMarker(markers, "water", { lat: 46.0558, lon: 14.5072 });
  markers = upsertTacticalMarker(markers, "water", { lat: 46.0551, lon: 14.508 });
  assert.equal(markers.length, 5);
  assert.equal(markers.filter((m) => m.kind === "water").length, 3);

  // Singleton command post repositions without duplicating
  markers = upsertTacticalMarker(markers, "command", { lat: 46.058, lon: 14.504 });
  assert.equal(markers.filter((m) => m.kind === "command").length, 1);

  // Badge & report numbering adapts cleanly for single vs multiple water sources
  assert.equal(formatTacticalPinBadge("water", 0, 1, "sl"), "VODA");
  assert.equal(formatTacticalPinBadge("water", 0, 3, "sl"), "VODA 1");
  assert.equal(formatTacticalPinBadge("water", 2, 3, "en"), "WATER 3");
  assert.equal(formatTacticalMarkerReportName("water", 0, 1, "sl"), "Vodni vir");
  assert.equal(formatTacticalMarkerReportName("water", 1, 3, "sl"), "Vodni vir 2");
  assert.equal(formatTacticalMarkerReportName("water", 1, 3, "en"), "Water Source 2");

  // Undo last removes only the most recent water source
  markers = removeLastTacticalMarker(markers, "water");
  assert.equal(markers.filter((m) => m.kind === "water").length, 2);

  // Removing all water sources leaves PM and DEKON intact
  markers = removeTacticalMarker(markers, "water");
  assert.equal(markers.length, 2);
  assert.equal(markers.some((m) => m.kind === "water"), false);
});

test("buildSituationReport includes upwind approach direction and multiple numbered water sources in SL and EN", () => {
  const windSE = buildCustomWindOption(135);
  const tacticalMarkers = [
    { id: "command", kind: "command", point: { lat: 46.0575, lon: 14.5042 } },
    { id: "decon", kind: "decon", point: { lat: 46.0571, lon: 14.5049 } },
    { id: "water-1", kind: "water", point: { lat: 46.0562, lon: 14.5064 } },
    { id: "water-2", kind: "water", point: { lat: 46.0558, lon: 14.5072 } },
  ];

  const slReport = buildSituationReport({
    unNumber: "1017",
    substanceName: "KLOR",
    coordinates: { lat: 46.0569, lon: 14.5058 },
    wind: windSE,
    tacticalMarkers,
    language: "sl",
  });

  assert.match(slReport.message, /PRISTOP \(PROTI VETRU\): iz SZ \(315°\)/);
  assert.match(slReport.message, /TAKTIČNE TOČKE:/);
  assert.match(slReport.message, /Poveljniško mesto \(PM\): 46\.05750, 14\.50420/);
  assert.match(slReport.message, /Dekontaminacija \(DEKON\): 46\.05710, 14\.50490/);
  assert.match(slReport.message, /Vodni vir 1: 46\.05620, 14\.50640/);
  assert.match(slReport.message, /Vodni vir 2: 46\.05580, 14\.50720/);

  const enReport = buildSituationReport({
    unNumber: "1017",
    substanceName: "CHLORINE",
    coordinates: { lat: 46.0569, lon: 14.5058 },
    wind: windSE,
    tacticalMarkers,
    language: "en",
  });

  assert.match(enReport.message, /APPROACH \(UPWIND\): from NW \(315°\)/);
  assert.match(enReport.message, /TACTICAL MARKERS:/);
  assert.match(enReport.message, /Command Post \(CP\): 46\.05750, 14\.50420/);
  assert.match(enReport.message, /Decontamination \(DECON\): 46\.05710, 14\.50490/);
  assert.match(enReport.message, /Water Source 1: 46\.05620, 14\.50640/);
  assert.match(enReport.message, /Water Source 2: 46\.05580, 14\.50720/);
});

test("ZoneMapCard integrates fullscreen map mode, sketch lock, upwind arrow, and multi-water-source controls", () => {
  const zoneMapSrc = fs.readFileSync(
    path.join(APP_ROOT, "src", "components", "ZoneMapCard.tsx"),
    "utf8"
  );

  assert.match(zoneMapSrc, /PRISTOP \(PROTI VETRU\)/);
  assert.match(zoneMapSrc, /APPROACH \(UPWIND\)/);
  assert.match(zoneMapSrc, /sketchLocked/);
  assert.match(zoneMapSrc, /mapFullscreen/);
  assert.match(zoneMapSrc, /mapButtonsCollapsed/);
  assert.match(zoneMapSrc, /fullscreenPinsOpen/);
  assert.match(zoneMapSrc, /Skrij gumbe na karti/);
  assert.match(zoneMapSrc, /Hide map buttons/);
  assert.match(zoneMapSrc, /Vodni vir/);
  assert.match(zoneMapSrc, /Water Source/);
  assert.match(zoneMapSrc, /handleUndoLastWaterPin/);
});
