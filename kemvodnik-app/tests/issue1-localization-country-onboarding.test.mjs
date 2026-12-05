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
  getEmergencyContacts,
  getPrimaryEmergencyContact,
} from "../src/data/referenceData.ts";
import {
  COUNTRY_STORAGE_KEY,
  ONBOARDING_STORAGE_KEY,
  checkLocationPermissionStatus,
  completeOnboardingPreference,
  loadAppPreferences,
  requestOptionalLocationPermission,
  saveCountryPreference,
} from "../src/preferences/preferencesStorage.ts";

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
});

test("Country selection persists across onboarding and later changes, independent of SL / EN language", async () => {
  const storage = createMemoryStorage();

  // First launch defaults to Slovenia with onboarding incomplete
  const initial = await loadAppPreferences(storage);
  assert.equal(initial.country, "SI");
  assert.equal(initial.onboardingCompleted, false);

  // Completing onboarding explicitly saves confirmed country
  const completed = await completeOnboardingPreference(storage, "DE");
  assert.equal(completed.country, "DE");
  assert.equal(completed.onboardingCompleted, true);
  assert.equal(storage.dump()[COUNTRY_STORAGE_KEY], "DE");
  assert.equal(storage.dump()[ONBOARDING_STORAGE_KEY], "true");

  // Reloading restores Germany and completed onboarding
  const reloaded = await loadAppPreferences(storage);
  assert.equal(reloaded.country, "DE");
  assert.equal(reloaded.onboardingCompleted, true);

  // Toggling ERG content language to EN does NOT modify persisted country or emergency numbers
  const ergTextEn = pickLocalized("Vnetljivo", "Flammable", "en");
  assert.equal(ergTextEn, "Flammable");
  const afterLangToggle = await loadAppPreferences(storage);
  assert.equal(afterLangToggle.country, "DE");
  assert.equal(getEmergencyContacts(afterLangToggle.country)[1].number, "110");

  // Changing country after onboarding updates persisted country
  await saveCountryPreference(storage, "US");
  const afterChange = await loadAppPreferences(storage);
  assert.equal(afterChange.country, "US");
  assert.equal(getPrimaryEmergencyContact(afterChange.country).number, "911");

  // Corrupt stored value falls back safely to SI
  const corruptStorage = createMemoryStorage({
    [COUNTRY_STORAGE_KEY]: "INVALID",
  });
  const recovered = await loadAppPreferences(corruptStorage);
  assert.equal(recovered.country, "SI");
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
