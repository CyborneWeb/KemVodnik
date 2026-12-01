import React, { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { AlertTriangle, Flame, RefreshCw } from "lucide-react-native";
import { getDatabase } from "../src/db/database";
import { ThemeProvider, useTheme } from "../src/theme/ThemeContext";

function RootNavigator() {
  const { palette, isDark } = useTheme();
  const [ready, setReady] = useState(false);
  const [initError, setInitError] = useState<string | null>(null);

  const bootDatabase = useCallback(async () => {
    setInitError(null);
    setReady(false);
    try {
      await getDatabase();
      setReady(true);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setInitError(msg);
    }
  }, []);

  useEffect(() => {
    bootDatabase();
  }, [bootDatabase]);

  if (initError) {
    return (
      <View style={[styles.centerScreen, { backgroundColor: palette.background }]}>
        <StatusBar style={isDark ? "light" : "dark"} />
        <View
          style={[
            styles.errorBox,
            { backgroundColor: palette.dangerBg, borderColor: palette.dangerBorder },
          ]}
        >
          <AlertTriangle size={36} color={palette.dangerText} strokeWidth={2.2} />
          <Text style={[styles.errorTitle, { color: palette.dangerText }]}>
            Napaka pri nalaganju baze KemVodnik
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
            <Text style={styles.retryBtnText}>Poskusi znova</Text>
          </Pressable>
        </View>
      </View>
    );
  }

  if (!ready) {
    return (
      <View style={[styles.centerScreen, { backgroundColor: palette.background }]}>
        <StatusBar style={isDark ? "light" : "dark"} />
        <View
          style={[
            styles.brandBadge,
            { backgroundColor: palette.adrOrange, borderColor: palette.adrPlateBorder },
          ]}
        >
          <Flame size={34} color={palette.adrPlateText} strokeWidth={2.5} />
        </View>
        <Text style={[styles.bootTitle, { color: palette.textPrimary }]}>
          KemVodnik
        </Text>
        <ActivityIndicator
          size="large"
          color={palette.accent}
          style={styles.spinner}
        />
        <Text style={[styles.bootSub, { color: palette.textMuted }]}>
          Nalaganje baze nevarnih snovi brez povezave...
        </Text>
      </View>
    );
  }

  return (
    <>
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
            title: "Podrobnosti snovi",
            headerBackTitle: "Nazaj",
          }}
        />
      </Stack>
    </>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <RootNavigator />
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
  brandBadge: {
    width: 72,
    height: 72,
    borderRadius: 16,
    borderWidth: 4,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 16,
  },
  bootTitle: {
    fontSize: 28,
    fontWeight: "900",
    letterSpacing: 0.5,
  },
  spinner: {
    marginTop: 20,
    marginBottom: 12,
  },
  bootSub: {
    fontSize: 14,
    fontWeight: "600",
    textAlign: "center",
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
