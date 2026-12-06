import assert from "node:assert/strict";
import test from "node:test";

import {
  buildMapLocationUrl,
  buildSituationReport,
  formatGeoCoordinates,
  isValidGeoPoint,
} from "../src/utils/situationReport.ts";
import {
  copySituationReport,
  shareSituationReport,
} from "../src/utils/situationShare.ts";
import {
  WIND_OPTIONS,
  computeSafetyZones,
} from "../src/utils/zoneCalculator.ts";

const SAMPLE_GUIDE = {
  guide_number: 128,
  title_sl: "Vnetljive tekočine (vodotopne in vodonetopne)",
  title_en: "Flammable Liquids (Water-Immiscible)",
  hazards_fire_sl: "",
  hazards_fire_en: "",
  hazards_health_sl: "",
  hazards_health_en: "",
  public_safety_sl: "",
  public_safety_en: "",
  protective_clothing_sl: "",
  protective_clothing_en: "",
  evacuation_sl:
    "Takojšen previdnostni ukrep\nIzolirajte območje razlitja najmanj 50 m v vseh smereh.\nVečje razlitje\nEvakuirajte najmanj 300 m v smeri vetra.\nPožar\nČe gori cisterna, izolirajte 800 m v vseh smereh.",
  evacuation_en: "",
  response_fire_sl: "",
  response_fire_en: "",
  response_spill_sl: "",
  response_spill_en: "",
  first_aid_sl: "",
  first_aid_en: "",
};

const DEFAULT_TIH_SEL = {
  spillSize: "small",
  timeOfDay: "day",
  inWater: false,
};

test("buildSituationReport formats a complete Slovenian report matching active ZoneMapCard state", () => {
  const zones = computeSafetyZones(SAMPLE_GUIDE, [], "spill", DEFAULT_TIH_SEL, "sl");
  const windNE = WIND_OPTIONS.find((w) => w.id === "NE");

  const report = buildSituationReport({
    unNumber: "1202",
    substanceName: "PLINSKO OLJE ali DIZELSKO GORIVO",
    kemlerHin: "30",
    ergGuideNumber: 128,
    ergGuideTitle: SAMPLE_GUIDE.title_sl,
    coordinates: { lat: 46.0961, lon: 14.10734 },
    zones,
    wind: windNE,
    scenario: "spill",
    language: "sl",
  });

  assert.equal(report.hasCoordinates, true);
  assert.equal(report.formattedCoordinates, "46.09610, 14.10734");
  assert.equal(
    report.mapUrl,
    "https://www.google.com/maps/search/?api=1&query=46.09610,14.10734"
  );
  assert.equal(report.title, "KemVodnik – Poročilo o izlivu (UN 1202)");

  assert.match(report.message, /\*Snov:\* UN 1202 – PLINSKO OLJE ali DIZELSKO GORIVO/);
  assert.match(report.message, /Kemler \/ HIN: \*30\*/);
  assert.match(
    report.message,
    /ERG vodnik: \*128\* – Vnetljive tekočine \(vodotopne in vodonetopne\)/
  );
  assert.match(report.message, /\*Koordinate izliva:\* \*46\.09610, 14\.10734\*/);
  assert.match(
    report.message,
    /Zemljevid: https:\/\/www\.google\.com\/maps\/search\/\?api=1&query=46\.09610,14\.10734/
  );
  assert.match(report.message, /• Rdeča cona \(izolacija\): \*50 m\*/);
  assert.match(report.message, /• Rumena cona \(dekontaminacija\): \*75 m\*/);
  assert.match(report.message, /• Zelena cona \(varna\): \*>75 m\*/);
  assert.match(report.message, /• Evakuacija: \*300 m\* \(v smeri vetra\)/);
  assert.match(report.message, /\*Smer vetra \(v smeri vetra\):\* \*SV \(45°\)\*/);
});

test("buildSituationReport supports English formatting and metric km formatting for large zones", () => {
  const zones = computeSafetyZones(SAMPLE_GUIDE, [], "fire", DEFAULT_TIH_SEL, "en");
  const report = buildSituationReport({
    unNumber: "1202",
    substanceName: "GAS OIL or DIESEL FUEL",
    ergGuideNumber: 128,
    ergGuideTitle: SAMPLE_GUIDE.title_en,
    coordinates: { lat: 46.05694, lon: 14.50575 },
    zones: {
      ...zones,
      evacuationRadiusM: 1600,
    },
    wind: WIND_OPTIONS.find((w) => w.id === "W"),
    scenario: "fire",
    language: "en",
  });

  assert.match(report.message, /\*Substance:\* UN 1202 – GAS OIL or DIESEL FUEL/);
  assert.match(report.message, /ERG Guide: \*128\* – Flammable Liquids/);
  assert.match(report.message, /Scenario: Tank Fire/);
  assert.match(report.message, /\*Spill coordinates:\* \*46\.05694, 14\.50575\*/);
  assert.match(report.message, /• Red zone \(isolation\): \*100 m\*/);
  assert.match(report.message, /• Yellow zone \(decontamination\): \*150 m\*/);
  assert.match(report.message, /• Green zone \(safe\): \*>150 m\*/);
  assert.match(report.message, /• Evacuation: \*1\.6 km\*/);
  assert.match(report.message, /\*Wind direction \(downwind\):\* \*W \(270°\)\*/);
});

test("buildSituationReport handles missing/invalid coordinates, no wind, and missing optional fields honestly", () => {
  // Reject non-geographic / screen pixel coordinates and NaN
  assert.equal(isValidGeoPoint({ lat: 420, lon: 310 }), false);
  assert.equal(isValidGeoPoint({ lat: Number.NaN, lon: 14.5 }), false);
  assert.equal(formatGeoCoordinates(null), null);
  assert.equal(buildMapLocationUrl({ lat: 120, lon: 250 }), null);

  const zonesWithoutEvac = {
    redRadiusM: 50,
    yellowRadiusM: 75,
    greenOuterM: 115,
    evacuationRadiusM: null,
    evacuationDownwind: false,
    sourceLabel: "Splošna izolacija",
    isTable3LargeSpill: false,
    hasFireScenario: false,
    parsedErg: {
      immediateIsolateM: 50,
      largeSpillEvacM: null,
      largeSpillDownwind: false,
      fireEvacM: null,
    },
  };

  const report = buildSituationReport({
    unNumber: "1005",
    substanceName: "AMONIAK",
    coordinates: null,
    zones: zonesWithoutEvac,
    wind: WIND_OPTIONS[0], // "360°" (downwindDeg: null)
    language: "sl",
  });

  assert.equal(report.hasCoordinates, false);
  assert.equal(report.formattedCoordinates, null);
  assert.equal(report.mapUrl, null);
  assert.match(report.message, /\*Koordinate izliva:\* Ni določeno/);
  assert.doesNotMatch(report.message, /Zemljevid:/);
  assert.doesNotMatch(report.message, /Kemler \/ HIN:/);
  assert.doesNotMatch(report.message, /ERG vodnik:/);
  assert.doesNotMatch(report.message, /Evakuacija:/);
  assert.doesNotMatch(report.message, /Smer vetra/);

  // Screen-pixel-like coordinates must also never appear as GPS
  const pixelReport = buildSituationReport({
    unNumber: "1005",
    coordinates: { lat: 340, lon: 220 },
    language: "en",
  });
  assert.equal(pixelReport.hasCoordinates, false);
  assert.match(pixelReport.message, /\*Spill coordinates:\* Not set/);
  assert.doesNotMatch(pixelReport.message, /340/);
});

test("shareSituationReport attaches captured zone sketch image on Android native and iOS", async () => {
  const report = buildSituationReport({
    unNumber: "1203",
    substanceName: "BENCIN",
    coordinates: { lat: 46.0569, lon: 14.5058 },
  });

  // 1. Android native combined image + text share
  let androidPayload = null;
  const androidOutcome = await shareSituationReport(
    { report, imageUri: "file:///cache/zone-sketch.png", language: "sl" },
    {
      platformOs: "android",
      async shareNativeImageAndText(payload) {
        androidPayload = payload;
        return "shared";
      },
    }
  );
  assert.deepEqual(androidOutcome, { status: "shared", includesImage: true });
  assert.equal(androidPayload.imageUri, "file:///cache/zone-sketch.png");
  assert.equal(androidPayload.message, report.message);
  assert.equal(androidPayload.title, report.title);

  // 2. iOS Share.share with both message + local image URL
  let iosContent = null;
  const iosOutcome = await shareSituationReport(
    { report, imageUri: "file:///tmp/zone-sketch.png", language: "sl" },
    {
      platformOs: "ios",
      async shareSystem(content) {
        iosContent = content;
        return { action: "sharedAction" };
      },
    }
  );
  assert.deepEqual(iosOutcome, { status: "shared", includesImage: true });
  assert.equal(iosContent.message, report.message);
  assert.equal(iosContent.url, "file:///tmp/zone-sketch.png");

  // 3. Android Expo Go fallback: copies text report & shares PNG sketch via expo-sharing
  let copiedText = "";
  let sharedFileUri = "";
  const expoGoOutcome = await shareSituationReport(
    { report, imageUri: "file:///cache/zone-sketch.png", language: "sl" },
    {
      platformOs: "android",
      async isFileSharingAvailable() {
        return true;
      },
      async shareImageFile(uri) {
        sharedFileUri = uri;
      },
      async copyToClipboard(text) {
        copiedText = text;
      },
    }
  );
  assert.deepEqual(expoGoOutcome, { status: "shared-image-copied-text" });
  assert.equal(sharedFileUri, "file:///cache/zone-sketch.png");
  assert.equal(copiedText, report.message);
});

test("shareSituationReport respects user dismissal without reporting success", async () => {
  const report = buildSituationReport({
    unNumber: "1017",
    substanceName: "KLOR",
  });

  const iosDismissed = await shareSituationReport(
    { report, imageUri: null, language: "sl" },
    {
      platformOs: "ios",
      async shareSystem() {
        return { action: "dismissedAction" };
      },
    }
  );
  assert.deepEqual(iosDismissed, { status: "dismissed" });

  const androidDismissed = await shareSituationReport(
    { report, imageUri: "file:///cache/sketch.png", language: "sl" },
    {
      platformOs: "android",
      async shareNativeImageAndText() {
        return "dismissed";
      },
    }
  );
  assert.deepEqual(androidDismissed, { status: "dismissed" });
});

test("shareSituationReport falls back to clipboard when system sharing fails or is unavailable", async () => {
  const report = buildSituationReport({
    unNumber: "1830",
    substanceName: "ŽVEPLOVA KISLINA",
    coordinates: { lat: 46.55465, lon: 15.64588 },
  });

  // 1. System share throws -> falls back to clipboard copy
  let clipboardContent = "";
  const fallbackOnError = await shareSituationReport(
    { report, imageUri: null, language: "sl" },
    {
      platformOs: "android",
      async shareSystem() {
        throw new Error("Share sheet unavailable");
      },
      async copyToClipboard(text) {
        clipboardContent = text;
      },
    }
  );
  assert.equal(fallbackOnError.status, "copied-fallback");
  assert.equal(clipboardContent, report.message);

  // 2. System share absent (e.g., Web) -> falls back to clipboard copy
  clipboardContent = "";
  const fallbackUnavailable = await shareSituationReport(
    { report, imageUri: null, language: "en" },
    {
      platformOs: "web",
      async copyToClipboard(text) {
        clipboardContent = text;
      },
    }
  );
  assert.equal(fallbackUnavailable.status, "copied-fallback");
  assert.equal(clipboardContent, report.message);

  // 3. Both share and clipboard fail -> returns clear error
  const doubleFailure = await shareSituationReport(
    { report, imageUri: null, language: "sl" },
    {
      platformOs: "android",
      async shareSystem() {
        throw new Error("Activity not found");
      },
      async copyToClipboard() {
        throw new Error("Clipboard denied");
      },
    }
  );
  assert.equal(doubleFailure.status, "error");
  assert.match(doubleFailure.message, /Activity not found/);
});

test("copySituationReport copies SMS template offline and handles clipboard errors", async () => {
  const report = buildSituationReport({
    unNumber: "1075",
    substanceName: "UTOKOČINJENI NAFTNI PLINI",
    coordinates: { lat: 46.0569, lon: 14.5058 },
  });

  let copied = "";
  const ok = await copySituationReport(
    report,
    {
      async copyToClipboard(text) {
        copied = text;
      },
    },
    "sl"
  );
  assert.deepEqual(ok, { status: "copied" });
  assert.equal(copied, report.message);

  const errOutcome = await copySituationReport(
    report,
    {
      async copyToClipboard() {
        throw new Error("Clipboard unavailable");
      },
    },
    "en"
  );
  assert.equal(errOutcome.status, "error");
  assert.match(errOutcome.message, /Clipboard unavailable/);
});
