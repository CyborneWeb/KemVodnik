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

export const DEFAULT_LANGUAGE: ContentLanguage = "sl";
export const DEFAULT_INCLUDE_PRERELEASES = false;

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
    ] = await Promise.all([
      storage.getItem(COUNTRY_STORAGE_KEY),
      storage.getItem(LANGUAGE_STORAGE_KEY),
      storage.getItem(ONBOARDING_STORAGE_KEY),
      storage.getItem(PRERELEASE_UPDATES_STORAGE_KEY),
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
    };
  } catch {
    return {
      country: DEFAULT_COUNTRY,
      language: DEFAULT_LANGUAGE,
      onboardingCompleted: false,
      includePrereleases: DEFAULT_INCLUDE_PRERELEASES,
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

export async function completeOnboardingPreference(
  storage: KeyValueStorage,
  confirmedCountry: CountryCode,
  confirmedLanguage: ContentLanguage = DEFAULT_LANGUAGE
): Promise<PersistedAppPreferences> {
  const validCountry: CountryCode = isCountryCode(confirmedCountry)
    ? confirmedCountry
    : DEFAULT_COUNTRY;
  const validLanguage: ContentLanguage = isContentLanguage(confirmedLanguage)
    ? confirmedLanguage
    : DEFAULT_LANGUAGE;
  let savedPrereleases = DEFAULT_INCLUDE_PRERELEASES;
  try {
    const existingPrereleases = await storage.getItem(
      PRERELEASE_UPDATES_STORAGE_KEY
    );
    savedPrereleases = existingPrereleases === "true";
    await Promise.all([
      storage.setItem(COUNTRY_STORAGE_KEY, validCountry),
      storage.setItem(LANGUAGE_STORAGE_KEY, validLanguage),
      storage.setItem(ONBOARDING_STORAGE_KEY, "true"),
    ]);
  } catch {
    // Non-fatal: still let user enter the app
  }
  return {
    country: validCountry,
    language: validLanguage,
    onboardingCompleted: true,
    includePrereleases: savedPrereleases,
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
