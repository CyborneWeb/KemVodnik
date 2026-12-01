import React from "react";
import { Pressable, StyleSheet, Text } from "react-native";
import { Tabs } from "expo-router";
import { Moon, Search, Sun, Wrench } from "lucide-react-native";
import { useTheme } from "../../src/theme/ThemeContext";

function ThemeToggleButton() {
  const { palette, isDark, toggleTheme } = useTheme();

  return (
    <Pressable
      onPress={toggleTheme}
      style={({ pressed }) => [
        styles.themeBtn,
        {
          backgroundColor: pressed ? palette.surfacePressed : palette.surfaceElevated,
          borderColor: palette.borderStrong,
        },
      ]}
      accessibilityRole="button"
      accessibilityLabel={
        isDark ? "Preklopi v dnevni način (visok kontrast)" : "Preklopi v nočni način"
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
        headerRight: () => <ThemeToggleButton />,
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
          title: "NevSnov 2.0",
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
  themeBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    minHeight: 40,
    minWidth: 74,
    paddingHorizontal: 12,
    marginRight: 12,
    borderRadius: 10,
    borderWidth: 1.5,
  },
  themeBtnText: {
    fontSize: 13,
    fontWeight: "800",
  },
});
