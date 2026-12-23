import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

import {
  buildOpenMeteoWindUrl,
  fetchCurrentWind,
} from "../src/services/windWeatherService.ts";
import { buildSituationReport } from "../src/utils/situationReport.ts";
import {
  buildCustomWindOption,
  buildUserHeadingConePath,
  buildUserLocationArrowPoints,
  buildWindArrowheadPoints,
  commitMapGestureTransform,
  degToCardinal,
  degToWindOptionId,
  formatWindSpeed,
  formatWindSpeedShort,
  meteoFromToDownwindDeg,
  normalizeAngleDeg,
  resolveHeadingDegrees,
  screenDeltaToWorldDelta,
  shortestAngleDeltaDeg,
  smoothHeadingDeg,
} from "../src/utils/windDirection.ts";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const APP_ROOT = path.resolve(__dirname, "..");

test("meteoFromToDownwindDeg accurately flips meteorological FROM-wind to downwind plume direction", () => {
  // North wind (0°, blowing FROM North) pushes cloud South (180°, J/S)
  assert.equal(meteoFromToDownwindDeg(0), 180);
  assert.equal(degToCardinal(180, "sl"), "J");
  assert.equal(degToCardinal(180, "en"), "S");

  // East wind (90°, blowing FROM East) pushes cloud West (270°, Z/W)
  assert.equal(meteoFromToDownwindDeg(90), 270);
  assert.equal(degToCardinal(270, "sl"), "Z");
  assert.equal(degToCardinal(270, "en"), "W");

  // South wind (180°) pushes cloud North (0°, S/N)
  assert.equal(meteoFromToDownwindDeg(180), 0);
  assert.equal(degToCardinal(0, "sl"), "S");
  assert.equal(degToCardinal(0, "en"), "N");

  // West wind (270°) pushes cloud East (90°, V/E)
  assert.equal(meteoFromToDownwindDeg(270), 90);
  assert.equal(degToCardinal(90, "sl"), "V");
  assert.equal(degToCardinal(90, "en"), "E");

  // NW wind (315°) pushes cloud SE (135°, JV/SE)
  assert.equal(meteoFromToDownwindDeg(315), 135);
  assert.equal(degToCardinal(135, "sl"), "JV");
  assert.equal(degToCardinal(135, "en"), "SE");

  // Angle normalization handles negative, >=360, and non-finite inputs
  assert.equal(normalizeAngleDeg(-45), 315);
  assert.equal(normalizeAngleDeg(720), 0);
  assert.equal(normalizeAngleDeg(Number.NaN), 0);
});

test("buildCustomWindOption and formatWindSpeed support exact degrees and SL/EN units", () => {
  const custom = buildCustomWindOption(132.4);
  assert.equal(custom.id, "SE");
  assert.equal(custom.label, "JV");
  assert.equal(custom.labelEn, "SE");
  assert.equal(custom.downwindDeg, 132);
  assert.equal(degToWindOptionId(359), "N");

  assert.equal(formatWindSpeed(4.2, "sl"), "4,2 m/s (15 km/h)");
  assert.equal(formatWindSpeed(4.2, "en"), "4.2 m/s (15 km/h)");
  assert.equal(formatWindSpeed(0, "sl"), "0,0 m/s (0 km/h)");
});

test("resolveHeadingDegrees prefers trueHeading and falls back to magHeading offline without GPS permission", () => {
  // True north available
  const trueH = resolveHeadingDegrees({ trueHeading: 142.6, magHeading: 138.2 });
  assert.deepEqual(trueH, {
    degrees: 143,
    isTrueNorth: true,
    cardinalSl: "JV",
    cardinalEn: "SE",
  });

  // trueHeading === -1 (Expo Location behavior when location permission is denied) -> magHeading fallback
  const magFallback = resolveHeadingDegrees({ trueHeading: -1, magHeading: 268.4 });
  assert.deepEqual(magFallback, {
    degrees: 268,
    isTrueNorth: false,
    cardinalSl: "Z",
    cardinalEn: "W",
  });

  // 359.7° wraps cleanly to 0° (N / S)
  const northWrap = resolveHeadingDegrees({ trueHeading: 359.7, magHeading: 359.7 });
  assert.equal(northWrap?.degrees, 0);
  assert.equal(northWrap?.cardinalSl, "S");
  assert.equal(northWrap?.cardinalEn, "N");

  // Missing or invalid readings return null
  assert.equal(resolveHeadingDegrees(null), null);
  assert.equal(resolveHeadingDegrees({ trueHeading: -1, magHeading: -1 }), null);
});

test("fetchCurrentWind queries Open-Meteo and converts meteorological wind direction to downwind plume", async () => {
  let requestedUrl = "";
  const mockFetch = async (url) => {
    requestedUrl = String(url);
    return {
      ok: true,
      status: 200,
      async json() {
        return {
          current: {
            time: "2026-12-14T08:30",
            wind_speed_10m: 4.2,
            wind_direction_10m: 312, // Blowing FROM NW -> plume travels SE (132°)
            wind_gusts_10m: 7.5,
          },
        };
      },
    };
  };

  const center = { lat: 46.0569, lon: 14.5058 };
  const expectedUrl = buildOpenMeteoWindUrl(center);
  assert.match(expectedUrl, /^https:\/\/api\.open-meteo\.com\/v1\/forecast\?/);
  assert.match(expectedUrl, /latitude=46\.05690&longitude=14\.50580/);
  assert.match(expectedUrl, /wind_speed_unit=ms/);

  const res = await fetchCurrentWind(center, {
    language: "sl",
    fetchFn: mockFetch,
  });

  assert.equal(requestedUrl, expectedUrl);
  assert.equal(res.status, "ok");
  assert.equal(res.reading.windFromDeg, 312);
  assert.equal(res.reading.downwindDeg, 132);
  assert.equal(res.reading.speedMs, 4.2);
  assert.equal(res.reading.speedKmh, 15.1);
  assert.equal(res.reading.gustsMs, 7.5);
  assert.equal(res.reading.source, "Open-Meteo");
});

test("fetchCurrentWind reports offline status cleanly and guides responder to offline Compass", async () => {
  const offlineFetch = async () => {
    throw new TypeError("Network request failed");
  };

  const slRes = await fetchCurrentWind(
    { lat: 46.0569, lon: 14.5058 },
    { language: "sl", fetchFn: offlineFetch }
  );
  assert.equal(slRes.status, "offline");
  assert.match(slRes.message, /internet/i);
  assert.match(slRes.message, /Kompas/i);

  const enRes = await fetchCurrentWind(
    { lat: 46.0569, lon: 14.5058 },
    { language: "en", fetchFn: offlineFetch }
  );
  assert.equal(enRes.status, "offline");
  assert.match(enRes.message, /internet/i);
  assert.match(enRes.message, /Compass/i);

  // HTTP 503 error
  const httpErr = await fetchCurrentWind(
    { lat: 46.0569, lon: 14.5058 },
    {
      language: "sl",
      fetchFn: async () => ({ ok: false, status: 503, async json() { return {}; } }),
    }
  );
  assert.equal(httpErr.status, "error");
  assert.match(httpErr.message, /HTTP 503/);

  // Invalid coordinates rejected before network call
  let called = false;
  const invalidRes = await fetchCurrentWind(
    { lat: 999, lon: 14.5 },
    {
      language: "en",
      fetchFn: async () => {
        called = true;
        throw new Error("should not be called");
      },
    }
  );
  assert.equal(called, false);
  assert.equal(invalidRes.status, "error");
});

test("buildSituationReport includes exact downwind degrees and optional wind speed", () => {
  const wind = buildCustomWindOption(132);

  const reportSl = buildSituationReport({
    unNumber: "1017",
    substanceName: "KLOR",
    coordinates: { lat: 46.0569, lon: 14.5058 },
    wind,
    windSpeedMs: 4.2,
    language: "sl",
  });
  assert.match(
    reportSl.message,
    /SMER VETRA \(v smeri vetra\): JV \(132°\) · 4,2 m\/s \(15 km\/h\)/
  );

  const reportEn = buildSituationReport({
    unNumber: "1017",
    substanceName: "CHLORINE",
    coordinates: { lat: 46.0569, lon: 14.5058 },
    wind,
    windSpeedMs: 4.2,
    language: "en",
  });
  assert.match(
    reportEn.message,
    /WIND DIRECTION \(downwind\): SE \(132°\) · 4\.2 m\/s \(15 km\/h\)/
  );
});

test("ZoneMapCard integrates Fetch Wind, internet requirement note, offline Compass lock, and manual chips", () => {
  const zoneMapSrc = fs.readFileSync(
    path.join(APP_ROOT, "src", "components", "ZoneMapCard.tsx"),
    "utf8"
  );

  assert.match(zoneMapSrc, /Pridobi veter/);
  assert.match(zoneMapSrc, /Fetch Wind/);
  assert.match(zoneMapSrc, /Veter s kompasom/);
  assert.match(zoneMapSrc, /Wind via Compass/);
  assert.match(zoneMapSrc, /Zakleni smer/);
  assert.match(zoneMapSrc, /Lock Direction/);
  assert.match(zoneMapSrc, /zahteva internet/);
  assert.match(zoneMapSrc, /requires an internet connection/);
  assert.match(zoneMapSrc, /Location\.watchHeadingAsync/);
  // Must NOT call getHeadingAsync() concurrently: on Android expo-location stores a single mHeadingId
  // and getHeadingAsync() overwrites it and destroys the live compass watcher after 1 reading.
  assert.doesNotMatch(zoneMapSrc, /Location\.getHeadingAsync\s*\(/);
  assert.match(zoneMapSrc, /WIND_OPTIONS\.map/);
  assert.match(zoneMapSrc, /WindDirectionBadge/);
  assert.match(zoneMapSrc, /buildWindArrowheadPoints/);
});

test("Wind HUD formatting and static arrowhead geometry work accurately", () => {
  // Compact speed formatting
  assert.equal(formatWindSpeedShort(4.2, "sl"), "4,2 m/s");
  assert.equal(formatWindSpeedShort(4.2, "en"), "4.2 m/s");

  // Northward arrowhead (0°): tip at (100, 50), barbs below (y > 50)
  const northPts = buildWindArrowheadPoints(100, 50, 0, 16)
    .split(" ")
    .map((pair) => pair.split(",").map(Number));
  assert.equal(northPts.length, 4);
  assert.deepEqual(northPts[0], [100, 50]);
  assert.ok(northPts[1][1] > 50 && northPts[3][1] > 50);
  assert.ok(northPts[1][0] !== northPts[3][0]);

  // Eastward arrowhead (90°): tip at (100, 50), barbs to the left (x < 100)
  const eastPts = buildWindArrowheadPoints(100, 50, 90, 16)
    .split(" ")
    .map((pair) => pair.split(",").map(Number));
  assert.deepEqual(eastPts[0], [100, 50]);
  assert.ok(eastPts[1][0] < 100 && eastPts[3][0] < 100);
});

test("Compass user arrow, heading smoothing, and heading-up rotated gesture projection work cleanly", () => {
  // Shortest-arc angle delta wraps cleanly across North (359° <-> 1°)
  assert.equal(shortestAngleDeltaDeg(355, 5), 10);
  assert.equal(shortestAngleDeltaDeg(5, 355), -10);
  assert.equal(shortestAngleDeltaDeg(90, 270), 180);

  // Circular smoothing moves across 0° without spinning backwards and ignores micro-jitter
  assert.equal(smoothHeadingDeg(null, 123), 123);
  assert.equal(smoothHeadingDeg(100, 100.4, 0.28, 0.8), 100);
  const smoothedAcrossNorth = smoothHeadingDeg(358, 8, 0.5, 0.5);
  assert.equal(smoothedAcrossNorth, 3);

  // Heading-up rotated touch projection:
  // When facing East (90°), map is rotated -90° (East is UP on screen).
  // Tapping straight UP on screen (dx=0, dy=-100) maps to geographic East (dx=+100, dy=0).
  const eastUpTap = screenDeltaToWorldDelta(0, -100, 90);
  assert.ok(Math.abs(eastUpTap.dx - 100) < 0.001);
  assert.ok(Math.abs(eastUpTap.dy) < 0.001);

  // When facing South (180°), tapping UP (dx=0, dy=-100) maps to geographic South (dx=0, dy=+100).
  const southUpTap = screenDeltaToWorldDelta(0, -100, 180);
  assert.ok(Math.abs(southUpTap.dx) < 0.001);
  assert.ok(Math.abs(southUpTap.dy - 100) < 0.001);

  // North-up (0°) leaves deltas unchanged
  assert.deepEqual(screenDeltaToWorldDelta(25, -40, 0), { dx: 25, dy: -40 });

  // User location arrow points forward along headingDeg and FOV cone builds valid SVG arc path
  const arrowPts = buildUserLocationArrowPoints(100, 100, 0, 20)
    .split(" ")
    .map((p) => p.split(",").map(Number));
  assert.equal(arrowPts.length, 4);
  assert.ok(arrowPts[0][1] < 100); // nose points North (-Y)
  assert.ok(arrowPts[1][1] > 100 && arrowPts[3][1] > 100); // wings behind center

  const conePath = buildUserHeadingConePath(100, 100, 38, 90, 28);
  assert.match(conePath, /^M 100 100 L .+ A 38 38 0 0 1 .+ Z$/);

  const zoneMapSrc = fs.readFileSync(
    path.join(APP_ROOT, "src", "components", "ZoneMapCard.tsx"),
    "utf8"
  );
  assert.match(zoneMapSrc, /buildUserLocationArrowPoints/);
  assert.match(zoneMapSrc, /buildUserHeadingConePath/);
  assert.match(zoneMapSrc, /screenDeltaToWorldDelta/);
  assert.match(zoneMapSrc, /rotateMapWithCompass/);
  assert.match(zoneMapSrc, /commitMapGestureTransform/);

  // GPU gesture commit math: pure pan (+100px right) moves center left by 100 world px
  const panCommit = commitMapGestureTransform({
    startWorldX: 1000,
    startWorldY: 2000,
    startZoom: 15,
    tx: 100,
    ty: -50,
    scale: 1,
    mapRotationDeg: 0,
    minZoom: 10,
    maxZoom: 18.5,
  });
  assert.equal(panCommit.worldX, 900);
  assert.equal(panCommit.worldY, 2050);
  assert.equal(panCommit.nextZoom, 15);

  // Focal pinch zoom (2x around +100px right -> tx = -100) advances zoom by +1 and shifts center +50px right
  const pinchCommit = commitMapGestureTransform({
    startWorldX: 1000,
    startWorldY: 2000,
    startZoom: 15,
    tx: -100,
    ty: 0,
    scale: 2,
    mapRotationDeg: 0,
    minZoom: 10,
    maxZoom: 18.5,
  });
  assert.equal(pinchCommit.nextZoom, 16);
  assert.equal(pinchCommit.worldX, 1050);
  assert.equal(pinchCommit.worldY, 2000);
});
