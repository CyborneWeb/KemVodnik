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
  DEFAULT_LANGUAGE,
  loadAppPreferences,
  saveCountryPreference,
  saveIncludePrereleasesPreference,
  saveLanguagePreference,
} from "./preferencesStorage";

interface AppPreferencesContextValue {
  country: CountryCode;
  language: ContentLanguage;
  onboardingCompleted: boolean;
  includePrereleases: boolean;
  hydrated: boolean;
  setCountry: (country: CountryCode) => void;
  setLanguage: (language: ContentLanguage) => void;
  setIncludePrereleases: (enabled: boolean) => void;
  completeOnboarding: (
    confirmedCountry: CountryCode,
    confirmedLanguage?: ContentLanguage
  ) => Promise<void>;
}

const AppPreferencesContext = createContext<AppPreferencesContextValue>({
  country: DEFAULT_COUNTRY,
  language: DEFAULT_LANGUAGE,
  onboardingCompleted: true,
  includePrereleases: DEFAULT_INCLUDE_PRERELEASES,
  hydrated: false,
  setCountry: () => {},
  setLanguage: () => {},
  setIncludePrereleases: () => {},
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

  const completeOnboarding = useCallback(
    async (
      confirmedCountry: CountryCode,
      confirmedLanguage?: ContentLanguage
    ) => {
      const targetLang = confirmedLanguage ?? language;
      const saved = await completeOnboardingPreference(
        AsyncStorage,
        confirmedCountry,
        targetLang
      );
      setCountryState(saved.country);
      setLanguageState(saved.language);
      setOnboardingCompleted(saved.onboardingCompleted);
      setIncludePrereleasesState(saved.includePrereleases);
    },
    [language]
  );

  const value = useMemo<AppPreferencesContextValue>(
    () => ({
      country,
      language,
      onboardingCompleted,
      includePrereleases,
      hydrated,
      setCountry,
      setLanguage,
      setIncludePrereleases,
      completeOnboarding,
    }),
    [
      country,
      language,
      onboardingCompleted,
      includePrereleases,
      hydrated,
      setCountry,
      setLanguage,
      setIncludePrereleases,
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
