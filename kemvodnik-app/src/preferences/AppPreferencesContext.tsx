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
  DEFAULT_LANGUAGE,
  loadAppPreferences,
  saveCountryPreference,
  saveLanguagePreference,
} from "./preferencesStorage";

interface AppPreferencesContextValue {
  country: CountryCode;
  language: ContentLanguage;
  onboardingCompleted: boolean;
  hydrated: boolean;
  setCountry: (country: CountryCode) => void;
  setLanguage: (language: ContentLanguage) => void;
  completeOnboarding: (
    confirmedCountry: CountryCode,
    confirmedLanguage?: ContentLanguage
  ) => Promise<void>;
}

const AppPreferencesContext = createContext<AppPreferencesContextValue>({
  country: DEFAULT_COUNTRY,
  language: DEFAULT_LANGUAGE,
  onboardingCompleted: true,
  hydrated: false,
  setCountry: () => {},
  setLanguage: () => {},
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
  const [hydrated, setHydrated] = useState<boolean>(false);

  useEffect(() => {
    let cancelled = false;
    loadAppPreferences(AsyncStorage)
      .then((prefs) => {
        if (!cancelled) {
          setCountryState(prefs.country);
          setLanguageState(prefs.language);
          setOnboardingCompleted(prefs.onboardingCompleted);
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
    },
    [language]
  );

  const value = useMemo<AppPreferencesContextValue>(
    () => ({
      country,
      language,
      onboardingCompleted,
      hydrated,
      setCountry,
      setLanguage,
      completeOnboarding,
    }),
    [
      country,
      language,
      onboardingCompleted,
      hydrated,
      setCountry,
      setLanguage,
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
