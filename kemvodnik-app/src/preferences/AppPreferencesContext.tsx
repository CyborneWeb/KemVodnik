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
import {
  completeOnboardingPreference,
  loadAppPreferences,
  saveCountryPreference,
} from "./preferencesStorage";

interface AppPreferencesContextValue {
  country: CountryCode;
  onboardingCompleted: boolean;
  hydrated: boolean;
  setCountry: (country: CountryCode) => void;
  completeOnboarding: (confirmedCountry: CountryCode) => Promise<void>;
}

const AppPreferencesContext = createContext<AppPreferencesContextValue>({
  country: DEFAULT_COUNTRY,
  onboardingCompleted: true,
  hydrated: false,
  setCountry: () => {},
  completeOnboarding: async () => {},
});

export function AppPreferencesProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [country, setCountryState] = useState<CountryCode>(DEFAULT_COUNTRY);
  const [onboardingCompleted, setOnboardingCompleted] = useState<boolean>(false);
  const [hydrated, setHydrated] = useState<boolean>(false);

  useEffect(() => {
    let cancelled = false;
    loadAppPreferences(AsyncStorage)
      .then((prefs) => {
        if (!cancelled) {
          setCountryState(prefs.country);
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

  const completeOnboarding = useCallback(async (confirmedCountry: CountryCode) => {
    const saved = await completeOnboardingPreference(AsyncStorage, confirmedCountry);
    setCountryState(saved.country);
    setOnboardingCompleted(saved.onboardingCompleted);
  }, []);

  const value = useMemo<AppPreferencesContextValue>(
    () => ({
      country,
      onboardingCompleted,
      hydrated,
      setCountry,
      completeOnboarding,
    }),
    [country, onboardingCompleted, hydrated, setCountry, completeOnboarding]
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
