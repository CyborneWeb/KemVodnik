import React, { useState } from "react";
import { Image, Pressable, StyleSheet, Text, View } from "react-native";
import { Tabs, useRouter } from "expo-router";
import { Menu, Moon, Search, Sun, Wrench } from "lucide-react-native";
import { AppSidebarDrawer } from "../../src/components/AppSidebarDrawer";
import { useAppPreferences } from "../../src/preferences/AppPreferencesContext";
import { useTheme } from "../../src/theme/ThemeContext";

// eslint-disable-next-line @typescript-eslint/no-require-imports
const APP_LOGO = require("../../assets/splash-icon.png");

function HeaderBrandTitle({ title }: { title: string }) {
  const { palette } = useTheme();
  return (
    <View style={styles.brandHeader}>
      <Image
        source={APP_LOGO}
        style={styles.brandLogo}
        resizeMode="contain"
        accessibilityIgnoresInvertColors
      />
      <Text
        style={[styles.brandTitle, { color: palette.textPrimary }]}
        numberOfLines={1}
      >
        {title}
      </Text>
    </View>
  );
}

function HeaderActions({ onOpenMenu }: { onOpenMenu: () => void }) {
  const { palette, isDark, toggleTheme } = useTheme();
  const { language } = useAppPreferences();
  const isEn = language === "en";

  return (
    <View style={styles.headerActions}>
      <Pressable
        onPress={toggleTheme}
        style={({ pressed }) => [
          styles.iconBtn,
          {
            backgroundColor: pressed
              ? palette.surfacePressed
              : palette.surfaceElevated,
            borderColor: palette.borderStrong,
          },
        ]}
        accessibilityRole="button"
        accessibilityLabel={
          isDark
            ? isEn
              ? "Switch to day mode (high contrast)"
              : "Preklopi v dnevni način (visok kontrast)"
            : isEn
              ? "Switch to night mode"
              : "Preklopi v nočni način"
        }
        hitSlop={4}
      >
        {isDark ? (
          <Sun size={19} color={palette.accent} strokeWidth={2.4} />
        ) : (
          <Moon size={19} color={palette.textPrimary} strokeWidth={2.4} />
        )}
      </Pressable>

      <Pressable
        onPress={onOpenMenu}
        style={({ pressed }) => [
          styles.iconBtn,
          {
            backgroundColor: pressed
              ? palette.surfacePressed
              : palette.surfaceElevated,
            borderColor: palette.borderStrong,
          },
        ]}
        accessibilityRole="button"
        accessibilityLabel={isEn ? "Open menu" : "Odpri meni"}
        hitSlop={4}
      >
        <Menu size={20} color={palette.textPrimary} strokeWidth={2.4} />
      </Pressable>
    </View>
  );
}

export default function TabsLayout() {
  const { palette } = useTheme();
  const { language } = useAppPreferences();
  const router = useRouter();
  const isEn = language === "en";
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <>
      <Tabs
        screenOptions={{
          headerStyle: {
            backgroundColor: palette.tabBarBg,
          },
          headerTintColor: palette.textPrimary,
          headerTitleStyle: {
            fontSize: 20,
            fontWeight: "900",
            letterSpacing: 0.3,
          },
          headerRight: () => (
            <HeaderActions onOpenMenu={() => setMenuOpen(true)} />
          ),
        tabBarStyle: {
          backgroundColor: palette.tabBarBg,
          borderTopColor: palette.tabBarBorder,
          borderTopWidth: 1.5,
          height: 66,
          paddingBottom: 8,
          paddingTop: 6,
        },
        tabBarActiveTintColor: palette.tabActive,
        tabBarInactiveTintColor: palette.tabInactive,
        tabBarLabelStyle: {
          fontSize: 12,
          fontWeight: "800",
          letterSpacing: 0.3,
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: "KemVodnik",
          headerTitle: () => <HeaderBrandTitle title="KemVodnik" />,
          tabBarLabel: isEn ? "Search" : "Iskanje",
          tabBarIcon: ({ color, size }) => (
            <Search size={size} color={color} strokeWidth={2.4} />
          ),
        }}
      />
      <Tabs.Screen
        name="tools"
        options={{
          title: isEn ? "Tools & Reference" : "Orodja & Reference",
          headerTitle: () => (
            <HeaderBrandTitle
              title={isEn ? "Tools & Reference" : "Orodja & Reference"}
            />
          ),
          tabBarLabel: isEn ? "Tools" : "Orodja",
          tabBarIcon: ({ color, size }) => (
            <Wrench size={size} color={color} strokeWidth={2.4} />
          ),
        }}
      />
    </Tabs>

    <AppSidebarDrawer
      visible={menuOpen}
      onClose={() => setMenuOpen(false)}
      onNavigateSettings={() => router.push("/settings")}
      onNavigateAbout={() => router.push("/about")}
    />
    </>
  );
}

const styles = StyleSheet.create({
  brandHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  brandLogo: {
    width: 42,
    height: 42,
  },
  brandTitle: {
    fontSize: 19,
    fontWeight: "900",
    letterSpacing: 0.3,
  },
  headerActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginRight: 10,
  },
  iconBtn: {
    width: 40,
    height: 40,
    borderRadius: 10,
    borderWidth: 1.5,
    alignItems: "center",
    justifyContent: "center",
  },
});
