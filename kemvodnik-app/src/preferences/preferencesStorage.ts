import {
  type CountryCode,
  DEFAULT_COUNTRY,
  isCountryCode,
} from "../data/referenceData";
import type { ContentLanguage } from "../types/models";

export const COUNTRY_STORAGE_KEY = "kemvodnik:country_code";
export const LANGUAGE_STORAGE_KEY = "kemvodnik:app_language";
export const ONBOARDING_STORAGE_KEY = "kemvodnik:onboarding_completed_v1";
export const PRERELEASE_UPDATES_STORAGE_KEY = "kemvodnik:include_prereleases";
export const KEEP_SCREEN_AWAKE_STORAGE_KEY = "kemvodnik:keep_screen_awake";
export const WALKTHROUGH_COMPLETED_STORAGE_KEY = "kemvodnik:walkthrough_completed_v1";
export const LAST_SEEN_TOUR_VERSION_STORAGE_KEY = "kemvodnik:last_seen_tour_version";

export const DEFAULT_LANGUAGE: ContentLanguage = "sl";
export const DEFAULT_INCLUDE_PRERELEASES = false;
export const DEFAULT_KEEP_SCREEN_AWAKE = true;
export const DEFAULT_WALKTHROUGH_COMPLETED = false;

export function isContentLanguage(value: unknown): value is ContentLanguage {
  return value === "sl" || value === "en";
}

export interface KeyValueStorage {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
}

export interface PersistedAppPreferences {
  country: CountryCode;
  language: ContentLanguage;
  onboardingCompleted: boolean;
  includePrereleases: boolean;
  keepScreenAwake: boolean;
  walkthroughCompleted: boolean;
  lastSeenTourVersion: string | null;
}

export async function loadAppPreferences(
  storage: KeyValueStorage
): Promise<PersistedAppPreferences> {
  try {
    const [
      savedCountry,
      savedLanguage,
      savedOnboarding,
      savedPrereleases,
      savedKeepScreenAwake,
      savedWalkthroughCompleted,
      savedLastSeenTourVersion,
    ] = await Promise.all([
      storage.getItem(COUNTRY_STORAGE_KEY),
      storage.getItem(LANGUAGE_STORAGE_KEY),
      storage.getItem(ONBOARDING_STORAGE_KEY),
      storage.getItem(PRERELEASE_UPDATES_STORAGE_KEY),
      storage.getItem(KEEP_SCREEN_AWAKE_STORAGE_KEY),
      storage.getItem(WALKTHROUGH_COMPLETED_STORAGE_KEY),
      storage.getItem(LAST_SEEN_TOUR_VERSION_STORAGE_KEY),
    ]);
    return {
      country: isCountryCode(savedCountry) ? savedCountry : DEFAULT_COUNTRY,
      language: isContentLanguage(savedLanguage)
        ? savedLanguage
        : DEFAULT_LANGUAGE,
      onboardingCompleted: savedOnboarding === "true",
      includePrereleases:
        savedPrereleases === "true"
          ? true
          : savedPrereleases === "false"
            ? false
            : DEFAULT_INCLUDE_PRERELEASES,
      keepScreenAwake:
        savedKeepScreenAwake === "true"
          ? true
          : savedKeepScreenAwake === "false"
            ? false
            : DEFAULT_KEEP_SCREEN_AWAKE,
      walkthroughCompleted: savedWalkthroughCompleted === "true",
      lastSeenTourVersion:
        typeof savedLastSeenTourVersion === "string" &&
        savedLastSeenTourVersion.trim().length > 0
          ? savedLastSeenTourVersion.trim()
          : null,
    };
  } catch {
    return {
      country: DEFAULT_COUNTRY,
      language: DEFAULT_LANGUAGE,
      onboardingCompleted: false,
      includePrereleases: DEFAULT_INCLUDE_PRERELEASES,
      keepScreenAwake: DEFAULT_KEEP_SCREEN_AWAKE,
      walkthroughCompleted: DEFAULT_WALKTHROUGH_COMPLETED,
      lastSeenTourVersion: null,
    };
  }
}

export async function saveCountryPreference(
  storage: KeyValueStorage,
  country: CountryCode
): Promise<CountryCode> {
  const validCountry: CountryCode = isCountryCode(country)
    ? country
    : DEFAULT_COUNTRY;
  try {
    await storage.setItem(COUNTRY_STORAGE_KEY, validCountry);
  } catch {
    // Non-fatal: keep in-memory selection
  }
  return validCountry;
}

export async function saveLanguagePreference(
  storage: KeyValueStorage,
  language: ContentLanguage
): Promise<ContentLanguage> {
  const validLanguage: ContentLanguage = isContentLanguage(language)
    ? language
    : DEFAULT_LANGUAGE;
  try {
    await storage.setItem(LANGUAGE_STORAGE_KEY, validLanguage);
  } catch {
    // Non-fatal: keep in-memory selection
  }
  return validLanguage;
}

export async function saveIncludePrereleasesPreference(
  storage: KeyValueStorage,
  includePrereleases: boolean
): Promise<boolean> {
  const value = Boolean(includePrereleases);
  try {
    await storage.setItem(PRERELEASE_UPDATES_STORAGE_KEY, value ? "true" : "false");
  } catch {
    // Non-fatal: keep in-memory selection
  }
  return value;
}

export async function saveKeepScreenAwakePreference(
  storage: KeyValueStorage,
  keepScreenAwake: boolean
): Promise<boolean> {
  const value = Boolean(keepScreenAwake);
  try {
    await storage.setItem(KEEP_SCREEN_AWAKE_STORAGE_KEY, value ? "true" : "false");
  } catch {
    // Non-fatal: keep in-memory selection
  }
  return value;
}

export async function saveWalkthroughStatePreference(
  storage: KeyValueStorage,
  walkthroughCompleted: boolean,
  lastSeenTourVersion: string | null
): Promise<{ walkthroughCompleted: boolean; lastSeenTourVersion: string | null }> {
  const completed = Boolean(walkthroughCompleted);
  const cleanedVersion =
    typeof lastSeenTourVersion === "string" && lastSeenTourVersion.trim().length > 0
      ? lastSeenTourVersion.trim()
      : null;
  try {
    const ops: Array<Promise<void>> = [
      storage.setItem(WALKTHROUGH_COMPLETED_STORAGE_KEY, completed ? "true" : "false"),
    ];
    if (cleanedVersion) {
      ops.push(storage.setItem(LAST_SEEN_TOUR_VERSION_STORAGE_KEY, cleanedVersion));
    }
    await Promise.all(ops);
  } catch {
    // Non-fatal: keep in-memory state
  }
  return {
    walkthroughCompleted: completed,
    lastSeenTourVersion: cleanedVersion,
  };
}

export async function completeOnboardingPreference(
  storage: KeyValueStorage,
  confirmedCountry: CountryCode,
  confirmedLanguage: ContentLanguage = DEFAULT_LANGUAGE,
  currentAppVersion?: string | null
): Promise<PersistedAppPreferences> {
  const validCountry: CountryCode = isCountryCode(confirmedCountry)
    ? confirmedCountry
    : DEFAULT_COUNTRY;
  const validLanguage: ContentLanguage = isContentLanguage(confirmedLanguage)
    ? confirmedLanguage
    : DEFAULT_LANGUAGE;
  let savedPrereleases = DEFAULT_INCLUDE_PRERELEASES;
  let savedKeepScreenAwake = DEFAULT_KEEP_SCREEN_AWAKE;
  let savedWalkthroughCompleted = DEFAULT_WALKTHROUGH_COMPLETED;
  const stampedVersion =
    typeof currentAppVersion === "string" && currentAppVersion.trim().length > 0
      ? currentAppVersion.trim()
      : null;
  try {
    const [existingPrereleases, existingKeepAwake, existingWalkthrough] =
      await Promise.all([
        storage.getItem(PRERELEASE_UPDATES_STORAGE_KEY),
        storage.getItem(KEEP_SCREEN_AWAKE_STORAGE_KEY),
        storage.getItem(WALKTHROUGH_COMPLETED_STORAGE_KEY),
      ]);
    savedPrereleases = existingPrereleases === "true";
    savedKeepScreenAwake =
      existingKeepAwake === "false" ? false : DEFAULT_KEEP_SCREEN_AWAKE;
    savedWalkthroughCompleted = existingWalkthrough === "true";
    const writes: Array<Promise<void>> = [
      storage.setItem(COUNTRY_STORAGE_KEY, validCountry),
      storage.setItem(LANGUAGE_STORAGE_KEY, validLanguage),
      storage.setItem(ONBOARDING_STORAGE_KEY, "true"),
    ];
    if (stampedVersion) {
      writes.push(
        storage.setItem(LAST_SEEN_TOUR_VERSION_STORAGE_KEY, stampedVersion)
      );
    }
    await Promise.all(writes);
  } catch {
    // Non-fatal: still let user enter the app
  }
  return {
    country: validCountry,
    language: validLanguage,
    onboardingCompleted: true,
    includePrereleases: savedPrereleases,
    keepScreenAwake: savedKeepScreenAwake,
    walkthroughCompleted: savedWalkthroughCompleted,
    lastSeenTourVersion: stampedVersion,
  };
}

export type LocationPermissionState = "undetermined" | "granted" | "denied";

export interface LocationPermissionResult {
  status: LocationPermissionState;
  canAskAgain: boolean;
}

export interface LocationPermissionApi {
  getForegroundPermissionsAsync(): Promise<{
    status: string;
    canAskAgain?: boolean;
  }>;
  requestForegroundPermissionsAsync(): Promise<{
    status: string;
    canAskAgain?: boolean;
  }>;
}

function normalizePermissionStatus(raw: string): LocationPermissionState {
  if (raw === "granted") return "granted";
  if (raw === "denied") return "denied";
  return "undetermined";
}

/**
 * Checks current foreground location permission without prompting the user.
 */
export async function checkLocationPermissionStatus(
  api: LocationPermissionApi
): Promise<LocationPermissionResult> {
  try {
    const res = await api.getForegroundPermissionsAsync();
    return {
      status: normalizePermissionStatus(res.status),
      canAskAgain: res.canAskAgain ?? true,
    };
  } catch {
    return { status: "denied", canAskAgain: false };
  }
}

/**
 * Requests optional foreground location permission via standard platform APIs.
 * Never throws when denied or unavailable so core offline features remain usable.
 */
export async function requestOptionalLocationPermission(
  api: LocationPermissionApi
): Promise<LocationPermissionResult> {
  try {
    const current = await api.getForegroundPermissionsAsync();
    if (current.status === "granted") {
      return { status: "granted", canAskAgain: true };
    }
    if (current.status === "denied" && current.canAskAgain === false) {
      return { status: "denied", canAskAgain: false };
    }

    const requested = await api.requestForegroundPermissionsAsync();
    return {
      status: normalizePermissionStatus(requested.status),
      canAskAgain: requested.canAskAgain ?? true,
    };
  } catch {
    return { status: "denied", canAskAgain: false };
  }
}
