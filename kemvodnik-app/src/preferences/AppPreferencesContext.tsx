import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { CountryCode, DEFAULT_COUNTRY } from "../data/referenceData";
import type { ContentLanguage } from "../types/models";
import {
  completeOnboardingPreference,
  DEFAULT_INCLUDE_PRERELEASES,
  DEFAULT_KEEP_SCREEN_AWAKE,
  DEFAULT_LANGUAGE,
  DEFAULT_WALKTHROUGH_COMPLETED,
  loadAppPreferences,
  saveCountryPreference,
  saveIncludePrereleasesPreference,
  saveKeepScreenAwakePreference,
  saveLanguagePreference,
  saveWalkthroughStatePreference,
} from "./preferencesStorage";

interface AppPreferencesContextValue {
  country: CountryCode;
  language: ContentLanguage;
  onboardingCompleted: boolean;
  includePrereleases: boolean;
  keepScreenAwake: boolean;
  walkthroughCompleted: boolean;
  lastSeenTourVersion: string | null;
  hydrated: boolean;
  setCountry: (country: CountryCode) => void;
  setLanguage: (language: ContentLanguage) => void;
  setIncludePrereleases: (enabled: boolean) => void;
  setKeepScreenAwake: (enabled: boolean) => void;
  markWalkthroughSeen: (version: string) => void;
  completeOnboarding: (
    confirmedCountry: CountryCode,
    confirmedLanguage?: ContentLanguage,
    currentAppVersion?: string | null
  ) => Promise<void>;
}

const AppPreferencesContext = createContext<AppPreferencesContextValue>({
  country: DEFAULT_COUNTRY,
  language: DEFAULT_LANGUAGE,
  onboardingCompleted: true,
  includePrereleases: DEFAULT_INCLUDE_PRERELEASES,
  keepScreenAwake: DEFAULT_KEEP_SCREEN_AWAKE,
  walkthroughCompleted: DEFAULT_WALKTHROUGH_COMPLETED,
  lastSeenTourVersion: null,
  hydrated: false,
  setCountry: () => {},
  setLanguage: () => {},
  setIncludePrereleases: () => {},
  setKeepScreenAwake: () => {},
  markWalkthroughSeen: () => {},
  completeOnboarding: async () => {},
});

export function AppPreferencesProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [country, setCountryState] = useState<CountryCode>(DEFAULT_COUNTRY);
  const [language, setLanguageState] = useState<ContentLanguage>(DEFAULT_LANGUAGE);
  const [onboardingCompleted, setOnboardingCompleted] = useState<boolean>(false);
  const [includePrereleases, setIncludePrereleasesState] = useState<boolean>(
    DEFAULT_INCLUDE_PRERELEASES
  );
  const [keepScreenAwake, setKeepScreenAwakeState] = useState<boolean>(
    DEFAULT_KEEP_SCREEN_AWAKE
  );
  const [walkthroughCompleted, setWalkthroughCompletedState] = useState<boolean>(
    DEFAULT_WALKTHROUGH_COMPLETED
  );
  const [lastSeenTourVersion, setLastSeenTourVersionState] = useState<
    string | null
  >(null);
  const [hydrated, setHydrated] = useState<boolean>(false);

  useEffect(() => {
    let cancelled = false;
    loadAppPreferences(AsyncStorage)
      .then((prefs) => {
        if (!cancelled) {
          setCountryState(prefs.country);
          setLanguageState(prefs.language);
          setOnboardingCompleted(prefs.onboardingCompleted);
          setIncludePrereleasesState(prefs.includePrereleases);
          setKeepScreenAwakeState(prefs.keepScreenAwake);
          setWalkthroughCompletedState(prefs.walkthroughCompleted);
          setLastSeenTourVersionState(prefs.lastSeenTourVersion);
          setHydrated(true);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setHydrated(true);
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const setCountry = useCallback((next: CountryCode) => {
    setCountryState(next);
    saveCountryPreference(AsyncStorage, next).catch(() => {});
  }, []);

  const setLanguage = useCallback((next: ContentLanguage) => {
    setLanguageState(next);
    saveLanguagePreference(AsyncStorage, next).catch(() => {});
  }, []);

  const setIncludePrereleases = useCallback((next: boolean) => {
    setIncludePrereleasesState(next);
    saveIncludePrereleasesPreference(AsyncStorage, next).catch(() => {});
  }, []);

  const setKeepScreenAwake = useCallback((next: boolean) => {
    setKeepScreenAwakeState(next);
    saveKeepScreenAwakePreference(AsyncStorage, next).catch(() => {});
  }, []);

  const markWalkthroughSeen = useCallback((version: string) => {
    setWalkthroughCompletedState(true);
    setLastSeenTourVersionState(version);
    saveWalkthroughStatePreference(AsyncStorage, true, version).catch(() => {});
  }, []);

  const completeOnboarding = useCallback(
    async (
      confirmedCountry: CountryCode,
      confirmedLanguage?: ContentLanguage,
      currentAppVersion?: string | null
    ) => {
      const targetLang = confirmedLanguage ?? language;
      const saved = await completeOnboardingPreference(
        AsyncStorage,
        confirmedCountry,
        targetLang,
        currentAppVersion
      );
      setCountryState(saved.country);
      setLanguageState(saved.language);
      setOnboardingCompleted(saved.onboardingCompleted);
      setIncludePrereleasesState(saved.includePrereleases);
      setKeepScreenAwakeState(saved.keepScreenAwake);
      setWalkthroughCompletedState(saved.walkthroughCompleted);
      setLastSeenTourVersionState(saved.lastSeenTourVersion);
    },
    [language]
  );

  const value = useMemo<AppPreferencesContextValue>(
    () => ({
      country,
      language,
      onboardingCompleted,
      includePrereleases,
      keepScreenAwake,
      walkthroughCompleted,
      lastSeenTourVersion,
      hydrated,
      setCountry,
      setLanguage,
      setIncludePrereleases,
      setKeepScreenAwake,
      markWalkthroughSeen,
      completeOnboarding,
    }),
    [
      country,
      language,
      onboardingCompleted,
      includePrereleases,
      keepScreenAwake,
      walkthroughCompleted,
      lastSeenTourVersion,
      hydrated,
      setCountry,
      setLanguage,
      setIncludePrereleases,
      setKeepScreenAwake,
      markWalkthroughSeen,
      completeOnboarding,
    ]
  );

  return (
    <AppPreferencesContext.Provider value={value}>
      {children}
    </AppPreferencesContext.Provider>
  );
}

export function useAppPreferences(): AppPreferencesContextValue {
  return useContext(AppPreferencesContext);
}
