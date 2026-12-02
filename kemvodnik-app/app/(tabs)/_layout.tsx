import React from "react";
import { Image, Pressable, StyleSheet, Text, View } from "react-native";
import { Tabs, useRouter } from "expo-router";
import { Info, Moon, Search, Sun, Wrench } from "lucide-react-native";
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

function HeaderActions() {
  const { palette, isDark, toggleTheme } = useTheme();
  const router = useRouter();

  return (
    <View style={styles.headerActions}>
      <Pressable
        onPress={toggleTheme}
        style={({ pressed }) => [
          styles.themeBtn,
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
            ? "Preklopi v dnevni način (visok kontrast)"
            : "Preklopi v nočni način"
        }
        hitSlop={4}
      >
        {isDark ? (
          <Sun size={18} color={palette.accent} strokeWidth={2.4} />
        ) : (
          <Moon size={18} color={palette.textPrimary} strokeWidth={2.4} />
        )}
        <Text style={[styles.themeBtnText, { color: palette.textPrimary }]}>
          {isDark ? "Dan" : "Noč"}
        </Text>
      </Pressable>

      <Pressable
        onPress={() => router.push("/about")}
        style={({ pressed }) => [
          styles.infoIconBtn,
          {
            backgroundColor: pressed
              ? palette.surfacePressed
              : palette.surfaceElevated,
            borderColor: palette.borderStrong,
          },
        ]}
        accessibilityRole="button"
        accessibilityLabel="O aplikaciji KemVodnik"
        hitSlop={4}
      >
        <Info size={20} color={palette.textSecondary} strokeWidth={2.4} />
      </Pressable>
    </View>
  );
}

export default function TabsLayout() {
  const { palette } = useTheme();

  return (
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
        headerRight: () => <HeaderActions />,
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
          tabBarLabel: "Iskanje",
          tabBarIcon: ({ color, size }) => (
            <Search size={size} color={color} strokeWidth={2.4} />
          ),
        }}
      />
      <Tabs.Screen
        name="tools"
        options={{
          title: "Orodja & Reference",
          headerTitle: () => <HeaderBrandTitle title="Orodja & Reference" />,
          tabBarLabel: "Orodja",
          tabBarIcon: ({ color, size }) => (
            <Wrench size={size} color={color} strokeWidth={2.4} />
          ),
        }}
      />
    </Tabs>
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
    gap: 8,
    marginRight: 10,
  },
  themeBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
    minHeight: 40,
    minWidth: 68,
    paddingHorizontal: 10,
    borderRadius: 10,
    borderWidth: 1.5,
  },
  themeBtnText: {
    fontSize: 13,
    fontWeight: "800",
  },
  infoIconBtn: {
    width: 40,
    height: 40,
    borderRadius: 10,
    borderWidth: 1.5,
    alignItems: "center",
    justifyContent: "center",
  },
});
