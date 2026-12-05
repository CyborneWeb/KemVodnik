import {
  type CountryCode,
  DEFAULT_COUNTRY,
  isCountryCode,
} from "../data/referenceData";

export const COUNTRY_STORAGE_KEY = "kemvodnik:country_code";
export const ONBOARDING_STORAGE_KEY = "kemvodnik:onboarding_completed_v1";

export interface KeyValueStorage {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
}

export interface PersistedAppPreferences {
  country: CountryCode;
  onboardingCompleted: boolean;
}

export async function loadAppPreferences(
  storage: KeyValueStorage
): Promise<PersistedAppPreferences> {
  try {
    const [savedCountry, savedOnboarding] = await Promise.all([
      storage.getItem(COUNTRY_STORAGE_KEY),
      storage.getItem(ONBOARDING_STORAGE_KEY),
    ]);
    return {
      country: isCountryCode(savedCountry) ? savedCountry : DEFAULT_COUNTRY,
      onboardingCompleted: savedOnboarding === "true",
    };
  } catch {
    return {
      country: DEFAULT_COUNTRY,
      onboardingCompleted: false,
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

export async function completeOnboardingPreference(
  storage: KeyValueStorage,
  confirmedCountry: CountryCode
): Promise<PersistedAppPreferences> {
  const validCountry: CountryCode = isCountryCode(confirmedCountry)
    ? confirmedCountry
    : DEFAULT_COUNTRY;
  try {
    await Promise.all([
      storage.setItem(COUNTRY_STORAGE_KEY, validCountry),
      storage.setItem(ONBOARDING_STORAGE_KEY, "true"),
    ]);
  } catch {
    // Non-fatal: still let user enter the app
  }
  return {
    country: validCountry,
    onboardingCompleted: true,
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
