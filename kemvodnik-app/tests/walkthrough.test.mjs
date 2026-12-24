import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

import {
  completeOnboardingPreference,
  loadAppPreferences,
  saveWalkthroughStatePreference,
} from "../src/preferences/preferencesStorage.ts";
import {
  determinePendingTourPrompt,
  FULL_WALKTHROUGH_STEPS,
  getLatestWhatsNewTour,
  WHATS_NEW_TOURS,
} from "../src/walkthrough/walkthroughLogic.ts";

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
  };
}

test("determinePendingTourPrompt distinguishes first-run users, upgrading users, bugfix updates, and opt-outs", () => {
  // Before onboarding finishes: never prompt
  assert.deepEqual(
    determinePendingTourPrompt({
      currentVersion: "1.4.0",
      onboardingCompleted: false,
      walkthroughCompleted: false,
      lastSeenTourVersion: null,
    }),
    { kind: "none" }
  );

  // Brand-new user just completed onboarding on 1.4.0 -> offer full interactive tour (with opt-out)
  assert.deepEqual(
    determinePendingTourPrompt({
      currentVersion: "1.4.0",
      onboardingCompleted: true,
      walkthroughCompleted: false,
      lastSeenTourVersion: "1.4.0",
    }),
    { kind: "full-onboarding" }
  );

  // User completed or skipped the tour on 1.4.0 -> no prompt on next launch
  assert.deepEqual(
    determinePendingTourPrompt({
      currentVersion: "1.4.0",
      onboardingCompleted: true,
      walkthroughCompleted: true,
      lastSeenTourVersion: "1.4.0",
    }),
    { kind: "none" }
  );

  // Existing user upgrading from v1.3.1 (no lastSeenTourVersion saved yet) -> offer What's New for 1.4.0
  const upgradeFromLegacy = determinePendingTourPrompt({
    currentVersion: "1.4.0",
    onboardingCompleted: true,
    walkthroughCompleted: false,
    lastSeenTourVersion: null,
  });
  assert.equal(upgradeFromLegacy.kind, "whats-new");
  assert.equal(upgradeFromLegacy.tour.version, "1.4.0");

  // Bugfix update 1.4.0 -> 1.4.1 with no new major tour registered -> no prompt
  assert.deepEqual(
    determinePendingTourPrompt({
      currentVersion: "1.4.1",
      onboardingCompleted: true,
      walkthroughCompleted: true,
      lastSeenTourVersion: "1.4.0",
    }),
    { kind: "none" }
  );

  // Future major update 1.5.0 with a newly registered 1.5.0 tour -> offer What's New for 1.5.0
  const futureTours = [
    ...WHATS_NEW_TOURS,
    {
      version: "1.5.0",
      titleSl: "Novosti v 1.5.0",
      titleEn: "What's New in 1.5.0",
      summarySl: "Nove funkcije",
      summaryEn: "New features",
      highlightsSl: ["Novo"],
      highlightsEn: ["New"],
      steps: [FULL_WALKTHROUGH_STEPS[0]],
    },
  ];
  const upgradeTo15 = determinePendingTourPrompt({
    currentVersion: "1.5.0",
    onboardingCompleted: true,
    walkthroughCompleted: true,
    lastSeenTourVersion: "1.4.0",
    tours: futureTours,
  });
  assert.equal(upgradeTo15.kind, "whats-new");
  assert.equal(upgradeTo15.tour.version, "1.5.0");
});

test("Walkthrough completion and lastSeenTourVersion persist cleanly across onboarding and tour finish", async () => {
  const storage = createMemoryStorage();

  // Brand-new onboarding stamps current app version without marking walkthrough done yet
  const afterOnboarding = await completeOnboardingPreference(
    storage,
    "SI",
    "sl",
    "1.4.0"
  );
  assert.equal(afterOnboarding.onboardingCompleted, true);
  assert.equal(afterOnboarding.walkthroughCompleted, false);
  assert.equal(afterOnboarding.lastSeenTourVersion, "1.4.0");

  // Completing or skipping walkthrough marks both seen
  await saveWalkthroughStatePreference(storage, true, "1.4.0");
  const reloaded = await loadAppPreferences(storage);
  assert.equal(reloaded.walkthroughCompleted, true);
  assert.equal(reloaded.lastSeenTourVersion, "1.4.0");
});

test("Full walkthrough and What's New v1.4.0 steps cover all core screens with bilingual SL/EN copy", () => {
  const routesCovered = new Set(FULL_WALKTHROUGH_STEPS.map((s) => s.route));
  assert.ok(routesCovered.has("home"));
  assert.ok(routesCovered.has("substance"));
  assert.ok(routesCovered.has("tools"));
  assert.ok(routesCovered.has("settings"));

  // Interactive steps exist across the tour
  const interactiveSteps = FULL_WALKTHROUGH_STEPS.filter((s) => s.expectedAction);
  assert.ok(interactiveSteps.length >= 4);

  const latest = getLatestWhatsNewTour("1.4.0");
  assert.ok(latest);
  assert.equal(latest.version, "1.4.0");
  assert.ok(latest.steps.length >= 3);

  for (const step of [...FULL_WALKTHROUGH_STEPS, ...latest.steps]) {
    assert.ok(step.titleSl.trim().length > 0);
    assert.ok(step.titleEn.trim().length > 0);
    assert.ok(step.bodySl.trim().length > 0);
    assert.ok(step.bodyEn.trim().length > 0);
    if (step.demoCommand) {
      assert.ok(step.demoButtonSl && step.demoButtonEn);
    }
  }
});

test("Walkthrough overlay, root layout, Settings, and About support opt-out and on-demand relaunch", () => {
  const layoutSrc = fs.readFileSync(path.join(APP_ROOT, "app", "_layout.tsx"), "utf8");
  const settingsSrc = fs.readFileSync(path.join(APP_ROOT, "app", "settings.tsx"), "utf8");
  const aboutSrc = fs.readFileSync(path.join(APP_ROOT, "app", "about.tsx"), "utf8");
  const overlaySrc = fs.readFileSync(
    path.join(APP_ROOT, "src", "components", "WalkthroughOverlay.tsx"),
    "utf8"
  );

  assert.match(layoutSrc, /WalkthroughProvider/);
  assert.match(layoutSrc, /WalkthroughOverlay/);
  assert.match(settingsSrc, /startFullTour/);
  assert.match(settingsSrc, /startWhatsNewTour/);
  assert.match(aboutSrc, /startFullTour/);
  assert.match(aboutSrc, /startWhatsNewTour/);
  // Opt-out available both before starting and at any step during the tour
  assert.match(overlaySrc, /dismissPendingPrompt/);
  assert.match(overlaySrc, /skipTour/);
  assert.match(overlaySrc, /pointerEvents="box-none"/);
  assert.match(overlaySrc, /export function WalkthroughCoachCard/);
  assert.match(overlaySrc, /zoneMapModalOpen/);
});

test("Zone map walkthrough steps auto-open the satellite sketch modal and render the coach card inside it", () => {
  const fullZoneSteps = FULL_WALKTHROUGH_STEPS.filter((s) => s.openZoneMap);
  assert.ok(fullZoneSteps.length >= 2);
  for (const step of fullZoneSteps) {
    assert.equal(step.route, "substance");
    assert.equal(step.substanceTab, "ppe");
  }

  const latest = getLatestWhatsNewTour("1.4.0");
  assert.ok(latest);
  const whatsNewZoneSteps = latest.steps.filter((s) => s.openZoneMap);
  assert.ok(whatsNewZoneSteps.length >= 2);
  for (const step of whatsNewZoneSteps) {
    assert.equal(step.route, "substance");
    assert.equal(step.substanceTab, "ppe");
  }

  const zoneMapSrc = fs.readFileSync(
    path.join(APP_ROOT, "src", "components", "ZoneMapCard.tsx"),
    "utf8"
  );
  assert.match(zoneMapSrc, /WalkthroughCoachCard/);
  assert.match(zoneMapSrc, /setZoneMapModalOpen/);
  assert.match(zoneMapSrc, /openZoneMap/);
  assert.match(zoneMapSrc, /set-demo-wind-se/);
  assert.match(zoneMapSrc, /zone-wind-set/);
  assert.match(zoneMapSrc, /zone-tactical-used/);
});

test("Walkthrough spotlights target components and auto-scrolls them into view across screens", () => {
  const targetedFullSteps = FULL_WALKTHROUGH_STEPS.filter((s) => Boolean(s.targetId));
  assert.ok(targetedFullSteps.length >= 10);

  const latest = getLatestWhatsNewTour("1.4.0");
  assert.ok(latest);
  for (const step of latest.steps) {
    assert.ok(step.targetId, `What's New step ${step.id} should specify a targetId`);
  }

  const spotlightSrc = fs.readFileSync(
    path.join(APP_ROOT, "src", "components", "WalkthroughSpotlight.tsx"),
    "utf8"
  );
  assert.match(spotlightSrc, /Animated\.loop/);
  assert.match(spotlightSrc, /pointerEvents="none"/);
  assert.match(spotlightSrc, /scrollToY/);

  const filesWithSpotlights = [
    ["app", "(tabs)", "index.tsx"],
    ["app", "substance", "[id].tsx"],
    ["app", "(tabs)", "tools.tsx"],
    ["app", "settings.tsx"],
    ["src", "components", "ZoneMapCard.tsx"],
  ];
  for (const rel of filesWithSpotlights) {
    const src = fs.readFileSync(path.join(APP_ROOT, ...rel), "utf8");
    assert.match(src, /WalkthroughSpotlight/);
  }

  // Regression guard: leaving an open ZoneMapCard <Modal> must defer tab/route navigation
  // until the native Android Modal dialog dismisses cleanly (prevents Fabric crash).
  const contextSrc = fs.readFileSync(
    path.join(APP_ROOT, "src", "walkthrough", "WalkthroughContext.tsx"),
    "utf8"
  );
  assert.match(contextSrc, /zoneMapModalOpenRef/);
  assert.match(contextSrc, /deferredNavTimerRef/);

  // Regression guard: React Native Fabric throws TypeError in processTransform when
  // `transform` transitions from an array to `undefined`. Always keep an array.
  const zoneMapSrc = fs.readFileSync(
    path.join(APP_ROOT, "src", "components", "ZoneMapCard.tsx"),
    "utf8"
  );
  assert.doesNotMatch(zoneMapSrc, /transform:\s*[^,\n]+:\s*undefined/);
});
