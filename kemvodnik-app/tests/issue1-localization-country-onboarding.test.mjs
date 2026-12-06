import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

import { pickLocalized } from "../src/types/models.ts";
import {
  COUNTRIES,
  DEFAULT_COUNTRY,
  SLOVENIAN_EMERGENCY_CONTACTS,
  decodeKemlerDigits,
  describeTunnelCode,
  getEmergencyContacts,
  getPrimaryEmergencyContact,
} from "../src/data/referenceData.ts";
import {
  COUNTRY_STORAGE_KEY,
  DEFAULT_INCLUDE_PRERELEASES,
  DEFAULT_LANGUAGE,
  LANGUAGE_STORAGE_KEY,
  ONBOARDING_STORAGE_KEY,
  PRERELEASE_UPDATES_STORAGE_KEY,
  checkLocationPermissionStatus,
  completeOnboardingPreference,
  loadAppPreferences,
  requestOptionalLocationPermission,
  saveCountryPreference,
  saveIncludePrereleasesPreference,
  saveLanguagePreference,
} from "../src/preferences/preferencesStorage.ts";
import {
  computeSafetyZones,
  distanceAndBearing,
} from "../src/utils/zoneCalculator.ts";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const APP_ROOT = path.resolve(__dirname, "..");

function createMemoryStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    async getItem(key) {
      return map.has(key) ? map.get(key) : null;
    },
    async setItem(key, value) {
      map.set(key, value);
    },
    dump() {
      return Object.fromEntries(map.entries());
    },
  };
}

test("SL / EN switching defaults to Slovenian and reads local *_en data without re-querying", () => {
  // Default is Slovenian
  assert.equal(
    pickLocalized("Vnetljive tekočine", "Flammable Liquids"),
    "Vnetljive tekočine"
  );
  assert.equal(
    pickLocalized("Vnetljive tekočine", "Flammable Liquids", "sl"),
    "Vnetljive tekočine"
  );
  // Switching to EN returns original *_en text directly
  assert.equal(
    pickLocalized("Vnetljive tekočine", "Flammable Liquids", "en"),
    "Flammable Liquids"
  );
  // Graceful fallback when one language field is empty
  assert.equal(pickLocalized("", "Flammable Liquids", "sl"), "Flammable Liquids");
  assert.equal(pickLocalized("Žveplova kislina", "", "en"), "Žveplova kislina");
  assert.equal(pickLocalized(null, undefined, "en"), "");
});

test("Kemler breakdown supports both Slovenian (default) and English text", () => {
  const slParts = decodeKemlerDigits("X88");
  assert.equal(slParts[0].symbol, "X");
  assert.match(slParts[0].meaningSl, /NEVARNO reagira z vodo/);
  assert.equal(slParts[1].role, "Glavna nevarnost");
  assert.equal(slParts[2].symbol, "88");

  const enParts = decodeKemlerDigits("X88", "en");
  assert.equal(enParts[0].symbol, "X");
  assert.match(enParts[0].meaningSl, /reacts DANGEROUSLY with water/i);
  assert.equal(enParts[1].role, "Primary hazard");
  assert.equal(enParts[2].role, "Doubled digit");
  assert.match(enParts[2].meaningSl, /Corrosivity/i);

  const class1En = decodeKemlerDigits("1.5D", "en");
  assert.equal(class1En.length, 1);
  assert.match(class1En[0].role, /Class 1/);

  // Triple identical digits (e.g. pyrophoric 333 / X333) must NOT repeat the doubled-digit note
  const tripleSl = decodeKemlerDigits("333", "sl");
  assert.deepEqual(
    tripleSl.map((p) => p.symbol),
    ["3", "33"]
  );
  const xTripleEn = decodeKemlerDigits("X333", "en");
  assert.deepEqual(
    xTripleEn.map((p) => p.symbol),
    ["X", "3", "33"]
  );
  // Non-adjacent repeated digit also appears only once
  const repeated = decodeKemlerDigits("363", "sl");
  assert.deepEqual(
    repeated.map((p) => p.symbol),
    ["3", "6"]
  );
});

test("Country emergency contacts preserve Slovenia and provide verified US and Germany numbers", () => {
  assert.equal(DEFAULT_COUNTRY, "SI");
  assert.deepEqual(
    COUNTRIES.map((c) => c.code),
    ["SI", "DE", "US"]
  );

  // Slovenia preserves all 6 existing contacts untouched
  const si = getEmergencyContacts("SI");
  assert.deepEqual(si, SLOVENIAN_EMERGENCY_CONTACTS);
  assert.deepEqual(
    si.map((c) => c.number),
    ["112", "113", "01 522 52 83", "01 471 33 22", "01 472 11 00", "1970"]
  );
  assert.equal(getPrimaryEmergencyContact("SI").dialNumber, "112");

  // United States official ERG/federal contacts
  const us = getEmergencyContacts("US");
  assert.deepEqual(
    us.map((c) => c.number),
    ["911", "1-800-222-1222", "1-800-424-8802", "1-800-424-9300"]
  );
  assert.equal(getPrimaryEmergencyContact("US").dialNumber, "911");

  // Germany official emergency contacts (112 Fire/EMS vs 110 Police + Giftnotruf + 116 117 + BfS)
  const de = getEmergencyContacts("DE");
  assert.deepEqual(
    de.map((c) => c.number),
    ["112", "110", "030 19240", "116 117", "+49 30 18333-0"]
  );
  assert.equal(getPrimaryEmergencyContact("DE").dialNumber, "112");

  // Every country & contact provides both Slovenian and English text
  for (const country of COUNTRIES) {
    assert.ok(country.nameSl.length > 0);
    assert.ok(country.nameEn.length > 0);
    assert.ok(country.summarySl.length > 0);
    assert.ok(country.summaryEn.length > 0);
    for (const contact of getEmergencyContacts(country.code)) {
      assert.ok(contact.nameSl.length > 0);
      assert.ok(contact.nameEn.length > 0);
      assert.ok(contact.descriptionSl.length > 0);
      assert.ok(contact.descriptionEn.length > 0);
    }
  }
});

test("App-wide language and country persist independently across onboarding and later changes", async () => {
  const storage = createMemoryStorage();

  // First launch defaults to Slovenia + Slovenian with onboarding incomplete
  assert.equal(DEFAULT_LANGUAGE, "sl");
  const initial = await loadAppPreferences(storage);
  assert.equal(initial.country, "SI");
  assert.equal(initial.language, "sl");
  assert.equal(initial.onboardingCompleted, false);

  // Completing onboarding explicitly saves both confirmed country and confirmed language
  const completed = await completeOnboardingPreference(storage, "DE", "en");
  assert.equal(completed.country, "DE");
  assert.equal(completed.language, "en");
  assert.equal(completed.onboardingCompleted, true);
  assert.equal(storage.dump()[COUNTRY_STORAGE_KEY], "DE");
  assert.equal(storage.dump()[LANGUAGE_STORAGE_KEY], "en");
  assert.equal(storage.dump()[ONBOARDING_STORAGE_KEY], "true");

  // Reloading restores Germany, English, and completed onboarding
  const reloaded = await loadAppPreferences(storage);
  assert.equal(reloaded.country, "DE");
  assert.equal(reloaded.language, "en");
  assert.equal(reloaded.onboardingCompleted, true);

  // Switching app-wide language back to SL or EN does NOT modify persisted country or emergency numbers
  await saveLanguagePreference(storage, "sl");
  const afterSl = await loadAppPreferences(storage);
  assert.equal(afterSl.language, "sl");
  assert.equal(afterSl.country, "DE");
  assert.equal(getEmergencyContacts(afterSl.country)[1].number, "110");

  await saveLanguagePreference(storage, "en");
  const afterEn = await loadAppPreferences(storage);
  assert.equal(afterEn.language, "en");
  assert.equal(afterEn.country, "DE");
  assert.equal(getPrimaryEmergencyContact(afterEn.country).number, "112");

  // Changing country after onboarding updates persisted country without altering app language
  await saveCountryPreference(storage, "US");
  const afterCountryChange = await loadAppPreferences(storage);
  assert.equal(afterCountryChange.country, "US");
  assert.equal(afterCountryChange.language, "en");
  assert.equal(getPrimaryEmergencyContact(afterCountryChange.country).number, "911");

  // Corrupt stored values fall back safely to SI, sl, and false
  const corruptStorage = createMemoryStorage({
    [COUNTRY_STORAGE_KEY]: "INVALID",
    [LANGUAGE_STORAGE_KEY]: "fr",
    [PRERELEASE_UPDATES_STORAGE_KEY]: "maybe",
  });
  const recovered = await loadAppPreferences(corruptStorage);
  assert.equal(recovered.country, "SI");
  assert.equal(recovered.language, "sl");
  assert.equal(recovered.includePrereleases, DEFAULT_INCLUDE_PRERELEASES);

  // Pre-release update channel toggle persists independently
  assert.equal(initial.includePrereleases, false);
  await saveIncludePrereleasesPreference(storage, true);
  assert.equal((await loadAppPreferences(storage)).includePrereleases, true);
  await saveIncludePrereleasesPreference(storage, false);
  assert.equal((await loadAppPreferences(storage)).includePrereleases, false);
});

test("Tunnel codes and safety zone helpers support both SL and EN localization", () => {
  assert.match(describeTunnelCode("(D/E)", "sl") ?? "", /Prevoz v cisternah.*D in E/i);
  assert.match(describeTunnelCode("(D/E)", "en") ?? "", /Carriage in tanks.*D and E/i);
  assert.match(describeTunnelCode("(-)", "sl") ?? "", /Ni posebnih predorskih omejitev/i);
  assert.match(describeTunnelCode("(-)", "en") ?? "", /No ADR tunnel restriction/i);

  const defaultTih = { spillSize: "small", timeOfDay: "day", inWater: false };
  const zonesSl = computeSafetyZones(null, [], "spill", defaultTih, "sl");
  const zonesEn = computeSafetyZones(null, [], "spill", defaultTih, "en");
  assert.equal(zonesSl.sourceLabel, "Splošna izolacija");
  assert.equal(zonesEn.sourceLabel, "General Isolation");

  const bearing = distanceAndBearing(
    { lat: 46.0569, lon: 14.5058 },
    { lat: 46.0669, lon: 14.5058 }
  );
  assert.equal(bearing.cardinalSl, "S");
  assert.equal(bearing.cardinalEn, "N");
});

test("Location permission handling supports granted, denied, permanently denied, and errors safely", async () => {
  // 1. Granted on request
  let requestCalls = 0;
  const grantedApi = {
    async getForegroundPermissionsAsync() {
      return { status: "undetermined", canAskAgain: true };
    },
    async requestForegroundPermissionsAsync() {
      requestCalls += 1;
      return { status: "granted", canAskAgain: true };
    },
  };
  const r1 = await requestOptionalLocationPermission(grantedApi);
  assert.equal(r1.status, "granted");
  assert.equal(requestCalls, 1);

  // 2. Denied by user -> never throws, app remains usable
  const deniedApi = {
    async getForegroundPermissionsAsync() {
      return { status: "undetermined", canAskAgain: true };
    },
    async requestForegroundPermissionsAsync() {
      return { status: "denied", canAskAgain: true };
    },
  };
  const r2 = await requestOptionalLocationPermission(deniedApi);
  assert.equal(r2.status, "denied");

  // 3. Permanently denied (canAskAgain: false) -> skips redundant OS prompt
  let redundantPromptCount = 0;
  const permDeniedApi = {
    async getForegroundPermissionsAsync() {
      return { status: "denied", canAskAgain: false };
    },
    async requestForegroundPermissionsAsync() {
      redundantPromptCount += 1;
      return { status: "denied", canAskAgain: false };
    },
  };
  const r3 = await requestOptionalLocationPermission(permDeniedApi);
  assert.equal(r3.status, "denied");
  assert.equal(r3.canAskAgain, false);
  assert.equal(redundantPromptCount, 0);

  // 4. Platform API throws -> degrades gracefully to denied without crashing
  const throwingApi = {
    async getForegroundPermissionsAsync() {
      throw new Error("Location services disabled");
    },
    async requestForegroundPermissionsAsync() {
      throw new Error("Location services disabled");
    },
  };
  const checkErr = await checkLocationPermissionStatus(throwingApi);
  assert.equal(checkErr.status, "denied");
  const reqErr = await requestOptionalLocationPermission(throwingApi);
  assert.equal(reqErr.status, "denied");

  // 5. Onboarding still completes cleanly even when location is denied
  const storage = createMemoryStorage();
  const onboardedWithoutGps = await completeOnboardingPreference(storage, "SI");
  assert.equal(onboardedWithoutGps.onboardingCompleted, true);
  assert.equal(onboardedWithoutGps.country, "SI");
});

test("app.json declares only minimal permissions required by supported features", () => {
  const appJson = JSON.parse(
    fs.readFileSync(path.join(APP_ROOT, "app.json"), "utf8")
  );
  const perms = appJson.expo.android.permissions ?? [];

  // Required by in-app APK updater and GPS safety zone sketch
  assert.ok(perms.includes("REQUEST_INSTALL_PACKAGES"));
  assert.ok(perms.includes("ACCESS_FINE_LOCATION"));
  assert.ok(perms.includes("ACCESS_COARSE_LOCATION"));

  // Must NOT request unnecessary sensitive permissions
  for (const forbidden of [
    "CALL_PHONE",
    "READ_CONTACTS",
    "WRITE_CONTACTS",
    "READ_PHONE_STATE",
    "CAMERA",
    "ACCESS_BACKGROUND_LOCATION",
  ]) {
    assert.equal(
      perms.includes(forbidden),
      false,
      `Unexpected sensitive permission declared: ${forbidden}`
    );
  }
});
