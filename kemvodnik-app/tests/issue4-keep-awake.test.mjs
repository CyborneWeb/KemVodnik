import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

import {
  DEFAULT_KEEP_SCREEN_AWAKE,
  KEEP_SCREEN_AWAKE_STORAGE_KEY,
  completeOnboardingPreference,
  loadAppPreferences,
  saveKeepScreenAwakePreference,
} from "../src/preferences/preferencesStorage.ts";
import {
  KEEP_AWAKE_SUBSTANCE_TAG,
  KEEP_AWAKE_ZONE_MAP_TAG,
  acquireKeepAwakeTag,
} from "../src/utils/keepAwakeController.ts";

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

test("keepScreenAwake defaults to true and persists toggle changes cleanly", async () => {
  const storage = createMemoryStorage();

  assert.equal(DEFAULT_KEEP_SCREEN_AWAKE, true);
  const initial = await loadAppPreferences(storage);
  assert.equal(initial.keepScreenAwake, true);

  // User turns Keep Screen Awake off to save battery
  const savedOff = await saveKeepScreenAwakePreference(storage, false);
  assert.equal(savedOff, false);
  assert.equal(storage.dump()[KEEP_SCREEN_AWAKE_STORAGE_KEY], "false");
  assert.equal((await loadAppPreferences(storage)).keepScreenAwake, false);

  // Completing onboarding preserves an explicitly saved false value
  const afterOnboarding = await completeOnboardingPreference(storage, "SI", "sl");
  assert.equal(afterOnboarding.keepScreenAwake, false);

  // User turns it back on
  const savedOn = await saveKeepScreenAwakePreference(storage, true);
  assert.equal(savedOn, true);
  assert.equal((await loadAppPreferences(storage)).keepScreenAwake, true);

  // Corrupt values safely fall back to DEFAULT_KEEP_SCREEN_AWAKE (true)
  const corruptStorage = createMemoryStorage({
    [KEEP_SCREEN_AWAKE_STORAGE_KEY]: "invalid",
  });
  assert.equal((await loadAppPreferences(corruptStorage)).keepScreenAwake, true);
});

test("acquireKeepAwakeTag activates and releases distinct tags idempotently without leaking locks", async () => {
  const activeTags = new Set();
  const events = [];
  const adapter = {
    async activateKeepAwakeAsync(tag) {
      activeTags.add(tag);
      events.push(`activate:${tag}`);
    },
    async deactivateKeepAwake(tag) {
      activeTags.delete(tag);
      events.push(`deactivate:${tag}`);
    },
  };

  assert.notEqual(KEEP_AWAKE_SUBSTANCE_TAG, KEEP_AWAKE_ZONE_MAP_TAG);

  // Opening substance screen acquires substance tag
  const substanceLock = acquireKeepAwakeTag(adapter, KEEP_AWAKE_SUBSTANCE_TAG);
  assert.equal(await substanceLock.activated, true);
  assert.equal(activeTags.has(KEEP_AWAKE_SUBSTANCE_TAG), true);

  // Opening fullscreen zone sketch acquires its own independent tag
  const mapLock = acquireKeepAwakeTag(adapter, KEEP_AWAKE_ZONE_MAP_TAG);
  assert.equal(await mapLock.activated, true);
  assert.equal(activeTags.size, 2);

  // Closing zone sketch releases only the map tag; substance screen stays awake
  await mapLock.release();
  await mapLock.release(); // idempotent second call
  assert.equal(activeTags.has(KEEP_AWAKE_ZONE_MAP_TAG), false);
  assert.equal(activeTags.has(KEEP_AWAKE_SUBSTANCE_TAG), true);

  // Leaving substance screen releases the remaining lock so normal sleep resumes
  await substanceLock.release();
  assert.equal(activeTags.size, 0);
  assert.deepEqual(events, [
    `activate:${KEEP_AWAKE_SUBSTANCE_TAG}`,
    `activate:${KEEP_AWAKE_ZONE_MAP_TAG}`,
    `deactivate:${KEEP_AWAKE_ZONE_MAP_TAG}`,
    `deactivate:${KEEP_AWAKE_SUBSTANCE_TAG}`,
  ]);
});

test("acquireKeepAwakeTag releases cleanly if unmounted before activation settles and swallows platform errors", async () => {
  // 1. Race condition: release() called before activateKeepAwakeAsync resolves
  let resolveActivate;
  const calls = [];
  const slowAdapter = {
    activateKeepAwakeAsync(tag) {
      calls.push(`activate:${tag}`);
      return new Promise((resolve) => {
        resolveActivate = resolve;
      });
    },
    async deactivateKeepAwake(tag) {
      calls.push(`deactivate:${tag}`);
    },
  };

  const handle = acquireKeepAwakeTag(slowAdapter, KEEP_AWAKE_SUBSTANCE_TAG);
  const releasePromise = handle.release();
  resolveActivate();
  assert.equal(await handle.activated, false);
  await releasePromise;
  assert.deepEqual(calls, [
    `activate:${KEEP_AWAKE_SUBSTANCE_TAG}`,
    `deactivate:${KEEP_AWAKE_SUBSTANCE_TAG}`,
  ]);

  // 2. Platform rejection (e.g., dead Android Activity or unsupported web browser)
  const failingAdapter = {
    async activateKeepAwakeAsync() {
      throw new Error("Unable to activate keep awake");
    },
    async deactivateKeepAwake() {
      throw new Error("Unable to deactivate keep awake");
    },
  };

  const failed = acquireKeepAwakeTag(failingAdapter, KEEP_AWAKE_ZONE_MAP_TAG);
  assert.equal(await failed.activated, false);
  await assert.doesNotReject(() => failed.release());
});

test("Keep Screen Awake is wired on substance and zone map screens only (released on home screen)", () => {
  const substanceSrc = fs.readFileSync(
    path.join(APP_ROOT, "app", "substance", "[id].tsx"),
    "utf8"
  );
  const zoneMapSrc = fs.readFileSync(
    path.join(APP_ROOT, "src", "components", "ZoneMapCard.tsx"),
    "utf8"
  );
  const settingsSrc = fs.readFileSync(
    path.join(APP_ROOT, "app", "settings.tsx"),
    "utf8"
  );
  const homeSrc = fs.readFileSync(
    path.join(APP_ROOT, "app", "(tabs)", "index.tsx"),
    "utf8"
  );

  // Substance detail screen uses focus-aware keep-awake controlled from Settings (no corner header toggle)
  assert.match(
    substanceSrc,
    /useFocusedKeepAwake\(keepScreenAwake,\s*KEEP_AWAKE_SUBSTANCE_TAG\)/
  );
  assert.doesNotMatch(substanceSrc, /setKeepScreenAwake/);

  // Full-screen ZoneMapCard modal uses conditional keep-awake tied to modalOpen (no corner header toggle)
  assert.match(
    zoneMapSrc,
    /useConditionalKeepAwake\(modalOpen && keepScreenAwake,\s*KEEP_AWAKE_ZONE_MAP_TAG\)/
  );
  assert.doesNotMatch(zoneMapSrc, /setKeepScreenAwake/);

  // Settings screen exposes the persistent Keep Screen Awake toggle
  assert.match(settingsSrc, /KEEP SCREEN AWAKE/);
  assert.match(settingsSrc, /setKeepScreenAwake\(true\)/);
  assert.match(settingsSrc, /setKeepScreenAwake\(false\)/);

  // Home screen must NOT keep the screen awake (battery savings)
  assert.doesNotMatch(homeSrc, /KeepAwake|keepScreenAwake|expo-keep-awake/);
});
