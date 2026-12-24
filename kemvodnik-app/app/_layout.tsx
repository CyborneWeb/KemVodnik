import React, { useCallback, useEffect, useRef, useState } from "react";
import { ActivityIndicator, Image, Pressable, StyleSheet, Text, View } from "react-native";
import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { AlertTriangle, RefreshCw } from "lucide-react-native";
import { OnboardingScreen } from "../src/components/OnboardingScreen";
import { WalkthroughOverlay } from "../src/components/WalkthroughOverlay";
import { getDatabase } from "../src/db/database";
import {
  AppPreferencesProvider,
  useAppPreferences,
} from "../src/preferences/AppPreferencesContext";
import { getCurrentAppVersion } from "../src/services/appUpdater";
import { ThemeProvider, useTheme } from "../src/theme/ThemeContext";
import { WalkthroughProvider } from "../src/walkthrough/WalkthroughContext";

// Keep native splash visible until our first branded React frame renders
SplashScreen.preventAutoHideAsync().catch(() => {});
try {
  SplashScreen.setOptions({ duration: 250, fade: true });
} catch {
  // Ignore on platforms where setOptions is not supported
}

// eslint-disable-next-line @typescript-eslint/no-require-imports
const APP_LOGO = require("../assets/splash-icon.png");

const MIN_SPLASH_MS = 450;

function RootNavigator() {
  const { palette, isDark } = useTheme();
  const {
    country,
    language,
    onboardingCompleted,
    hydrated,
    setLanguage,
    completeOnboarding,
  } = useAppPreferences();
  const isEn = language === "en";
  const [ready, setReady] = useState(false);
  const [initError, setInitError] = useState<string | null>(null);
  const nativeSplashHiddenRef = useRef(false);

  const hideNativeSplash = useCallback(() => {
    if (nativeSplashHiddenRef.current) return;
    nativeSplashHiddenRef.current = true;
    SplashScreen.hideAsync().catch(() => {});
  }, []);

  const bootDatabase = useCallback(async () => {
    setInitError(null);
    setReady(false);
    const started = Date.now();
    try {
      await getDatabase();
      const elapsed = Date.now() - started;
      if (elapsed < MIN_SPLASH_MS) {
        await new Promise((resolve) => setTimeout(resolve, MIN_SPLASH_MS - elapsed));
      }
      setReady(true);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setInitError(msg);
    }
  }, []);

  useEffect(() => {
    bootDatabase();
  }, [bootDatabase]);

  useEffect(() => {
    if ((ready && hydrated) || initError) {
      hideNativeSplash();
    }
  }, [ready, hydrated, initError, hideNativeSplash]);

  if (initError) {
    return (
      <View
        style={[styles.centerScreen, { backgroundColor: palette.background }]}
        onLayout={hideNativeSplash}
      >
        <StatusBar style={isDark ? "light" : "dark"} />
        <View
          style={[
            styles.errorBox,
            { backgroundColor: palette.dangerBg, borderColor: palette.dangerBorder },
          ]}
        >
          <AlertTriangle size={36} color={palette.dangerText} strokeWidth={2.2} />
          <Text style={[styles.errorTitle, { color: palette.dangerText }]}>
            {isEn
              ? "Error loading KemVodnik database"
              : "Napaka pri nalaganju baze KemVodnik"}
          </Text>
          <Text style={[styles.errorDetail, { color: palette.textSecondary }]}>
            {initError}
          </Text>
          <Pressable
            onPress={bootDatabase}
            style={[styles.retryBtn, { backgroundColor: palette.dangerSolid }]}
            accessibilityRole="button"
          >
            <RefreshCw size={18} color="#FFFFFF" strokeWidth={2.4} />
            <Text style={styles.retryBtnText}>
              {isEn ? "Try again" : "Poskusi znova"}
            </Text>
          </Pressable>
        </View>
      </View>
    );
  }

  if (!ready || !hydrated) {
    return (
      <View
        style={[styles.bootScreen, { backgroundColor: "#0B1017" }]}
        onLayout={hideNativeSplash}
      >
        <StatusBar style="light" />
        <View style={styles.bootCenter}>
          <Image
            source={APP_LOGO}
            style={styles.bootLogo}
            resizeMode="contain"
          />
          <Text style={styles.bootTitle}>KemVodnik</Text>
          <Text style={styles.bootTagline}>
            {isEn
              ? "Field Hazmat Emergency Guide"
              : "Terenski vodnik za nevarne snovi"}
          </Text>
          <View style={styles.bootBadge}>
            <Text style={styles.bootBadgeText}>ADR 2025 · ERG 2024</Text>
          </View>
        </View>

        <View style={styles.bootFooter}>
          <ActivityIndicator size="small" color="#FF8200" />
          <Text style={styles.bootSub}>
            {isEn ? "Preparing offline database..." : "Pripravljam podatkovno bazo..."}
          </Text>
        </View>
      </View>
    );
  }

  if (!onboardingCompleted) {
    return (
      <>
        <StatusBar style={isDark ? "light" : "dark"} />
        <OnboardingScreen
          initialCountry={country}
          initialLanguage={language}
          onChangeLanguage={setLanguage}
          onComplete={(confirmedCountry, confirmedLanguage) =>
            completeOnboarding(
              confirmedCountry,
              confirmedLanguage,
              getCurrentAppVersion()
            )
          }
        />
      </>
    );
  }

  return (
    <WalkthroughProvider dbReady={ready}>
      <StatusBar style={isDark ? "light" : "dark"} />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: palette.tabBarBg },
          headerTintColor: palette.textPrimary,
          headerTitleStyle: { fontWeight: "800" },
          contentStyle: { backgroundColor: palette.background },
        }}
      >
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen
          name="substance/[id]"
          options={{
            title: isEn ? "Substance Details" : "Podrobnosti snovi",
            headerBackTitle: isEn ? "Back" : "Nazaj",
          }}
        />
        <Stack.Screen
          name="settings"
          options={{
            title: isEn ? "Settings" : "Nastavitve",
            headerBackTitle: isEn ? "Back" : "Nazaj",
          }}
        />
        <Stack.Screen
          name="about"
          options={{
            title: isEn ? "About" : "O aplikaciji",
            headerBackTitle: isEn ? "Back" : "Nazaj",
          }}
        />
      </Stack>
      <WalkthroughOverlay />
    </WalkthroughProvider>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <AppPreferencesProvider>
          <RootNavigator />
        </AppPreferencesProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  centerScreen: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
  },
  bootScreen: {
    flex: 1,
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 24,
    paddingTop: 80,
    paddingBottom: 48,
  },
  bootCenter: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  bootLogo: {
    width: 148,
    height: 148,
    marginBottom: 8,
  },
  bootTitle: {
    fontSize: 32,
    fontWeight: "900",
    color: "#F8FAFC",
    letterSpacing: 0.6,
  },
  bootTagline: {
    fontSize: 15,
    fontWeight: "600",
    color: "#CBD5E1",
    textAlign: "center",
  },
  bootBadge: {
    marginTop: 8,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 8,
    borderWidth: 1.5,
    borderColor: "#FF8200",
    backgroundColor: "rgba(255, 130, 0, 0.12)",
  },
  bootBadgeText: {
    fontSize: 12,
    fontWeight: "900",
    color: "#FF8200",
    letterSpacing: 1,
  },
  bootFooter: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  bootSub: {
    fontSize: 13,
    fontWeight: "600",
    color: "#94A3B8",
  },
  errorBox: {
    width: "100%",
    maxWidth: 400,
    borderRadius: 14,
    borderWidth: 2,
    padding: 20,
    alignItems: "center",
    gap: 12,
  },
  errorTitle: {
    fontSize: 18,
    fontWeight: "800",
    textAlign: "center",
  },
  errorDetail: {
    fontSize: 13,
    textAlign: "center",
  },
  retryBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 20,
    minHeight: 48,
    borderRadius: 10,
    marginTop: 6,
  },
  retryBtnText: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "800",
  },
});
