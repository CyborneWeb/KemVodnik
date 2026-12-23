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
  buildWindArrowheadPoints,
  computeWindAnimationDurationMs,
  degToCardinal,
  degToWindOptionId,
  formatWindSpeed,
  formatWindSpeedShort,
  meteoFromToDownwindDeg,
  normalizeAngleDeg,
  resolveHeadingDegrees,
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
  assert.match(zoneMapSrc, /Kompas/);
  assert.match(zoneMapSrc, /Zakleni smer/);
  assert.match(zoneMapSrc, /Lock Direction/);
  assert.match(zoneMapSrc, /zahteva internet/);
  assert.match(zoneMapSrc, /requires an internet connection/);
  assert.match(zoneMapSrc, /Location\.watchHeadingAsync/);
  assert.match(zoneMapSrc, /Location\.getHeadingAsync/);
  assert.match(zoneMapSrc, /WIND_OPTIONS\.map/);
  assert.match(zoneMapSrc, /WindFlowOverlay/);
  assert.match(zoneMapSrc, /WindDirectionBadge/);
  assert.match(zoneMapSrc, /buildWindArrowheadPoints/);
});

test("Wind flow animation helpers scale cadence with wind speed and compute valid arrowhead geometry", () => {
  // Manual / compass fallback cadence
  assert.equal(computeWindAnimationDurationMs(null), 1850);
  assert.equal(computeWindAnimationDurationMs(undefined), 1850);

  // Live weather speed scales monotonically from calm (2700 ms) to strong wind (900 ms)
  assert.equal(computeWindAnimationDurationMs(0), 2700);
  assert.ok(computeWindAnimationDurationMs(5) < computeWindAnimationDurationMs(1));
  assert.ok(computeWindAnimationDurationMs(12) < computeWindAnimationDurationMs(5));
  assert.equal(computeWindAnimationDurationMs(15), 900);
  assert.equal(computeWindAnimationDurationMs(30), 900);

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
