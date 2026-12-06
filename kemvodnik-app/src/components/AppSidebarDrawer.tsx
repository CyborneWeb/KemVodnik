import React from "react";
import {
  Image,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  ChevronRight,
  Info,
  Moon,
  Settings,
  Sun,
  X,
} from "lucide-react-native";
import { useAppPreferences } from "../preferences/AppPreferencesContext";
import { getCurrentAppVersion } from "../services/appUpdater";
import { useTheme } from "../theme/ThemeContext";

// eslint-disable-next-line @typescript-eslint/no-require-imports
const APP_LOGO = require("../../assets/splash-icon.png");

interface AppSidebarDrawerProps {
  visible: boolean;
  onClose: () => void;
  onNavigateSettings: () => void;
  onNavigateAbout: () => void;
}

/**
 * Compact right-side navigation drawer providing quick access to Settings,
 * App Information, and Night/Day display switching without crowding the top header bar.
 */
export function AppSidebarDrawer({
  visible,
  onClose,
  onNavigateSettings,
  onNavigateAbout,
}: AppSidebarDrawerProps) {
  const { palette, isDark, toggleTheme } = useTheme();
  const { language, country, includePrereleases } = useAppPreferences();
  const isEn = language === "en";
  const currentVersion = getCurrentAppVersion();

  const handleOpenSettings = () => {
    onClose();
    onNavigateSettings();
  };

  const handleOpenAbout = () => {
    onClose();
    onNavigateAbout();
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.backdropRow}>
        {/* Dimmed tap-to-dismiss overlay */}
        <Pressable
          style={styles.backdropScrim}
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel={isEn ? "Close menu" : "Zapri meni"}
        />

        {/* Right-anchored sidebar sheet */}
        <SafeAreaView
          style={[
            styles.drawerSheet,
            {
              backgroundColor: palette.surface,
              borderLeftColor: palette.borderStrong,
            },
          ]}
          edges={["top", "bottom"]}
        >
          {/* Drawer Brand Header */}
          <View
            style={[
              styles.drawerHeader,
              { borderBottomColor: palette.border },
            ]}
          >
            <View style={styles.brandRow}>
              <Image
                source={APP_LOGO}
                style={styles.logo}
                resizeMode="contain"
              />
              <View>
                <Text style={[styles.brandTitle, { color: palette.textPrimary }]}>
                  KemVodnik
                </Text>
                <Text style={[styles.brandVersion, { color: palette.accent }]}>
                  v{currentVersion}
                </Text>
              </View>
            </View>

            <Pressable
              onPress={onClose}
              style={({ pressed }) => [
                styles.closeBtn,
                {
                  backgroundColor: pressed
                    ? palette.surfacePressed
                    : palette.surfaceElevated,
                  borderColor: palette.borderStrong,
                },
              ]}
              accessibilityRole="button"
              accessibilityLabel={isEn ? "Close menu" : "Zapri meni"}
            >
              <X size={20} color={palette.textPrimary} strokeWidth={2.5} />
            </Pressable>
          </View>

          {/* Main Drawer Actions */}
          <View style={styles.menuList}>
            <Pressable
              onPress={handleOpenSettings}
              style={({ pressed }) => [
                styles.menuItem,
                {
                  backgroundColor: pressed
                    ? palette.surfacePressed
                    : palette.surfaceElevated,
                  borderColor: palette.borderStrong,
                },
              ]}
              accessibilityRole="button"
            >
              <View style={styles.menuItemLeft}>
                <Settings size={20} color={palette.accent} strokeWidth={2.4} />
                <View style={styles.menuItemTextWrap}>
                  <Text style={[styles.menuItemTitle, { color: palette.textPrimary }]}>
                    {isEn ? "Settings" : "Nastavitve"}
                  </Text>
                  <Text style={[styles.menuItemSub, { color: palette.textMuted }]}>
                    {isEn
                      ? "Language, country, updates & GPS"
                      : "Jezik, država, posodobitve in GPS"}
                  </Text>
                </View>
              </View>
              <ChevronRight size={18} color={palette.textSecondary} strokeWidth={2.4} />
            </Pressable>

            <Pressable
              onPress={handleOpenAbout}
              style={({ pressed }) => [
                styles.menuItem,
                {
                  backgroundColor: pressed
                    ? palette.surfacePressed
                    : palette.surfaceElevated,
                  borderColor: palette.borderStrong,
                },
              ]}
              accessibilityRole="button"
            >
              <View style={styles.menuItemLeft}>
                <Info size={20} color={palette.infoBorder} strokeWidth={2.4} />
                <View style={styles.menuItemTextWrap}>
                  <Text style={[styles.menuItemTitle, { color: palette.textPrimary }]}>
                    {isEn ? "About & Updates" : "O aplikaciji in posodobitve"}
                  </Text>
                  <Text style={[styles.menuItemSub, { color: palette.textMuted }]}>
                    {isEn
                      ? "Version, updates, database & sources"
                      : "Različica, posodobitve, baza in viri"}
                  </Text>
                </View>
              </View>
              <ChevronRight size={18} color={palette.textSecondary} strokeWidth={2.4} />
            </Pressable>

            {/* Quick Night / Day Toggle inside Drawer */}
            <Pressable
              onPress={toggleTheme}
              style={({ pressed }) => [
                styles.menuItem,
                {
                  backgroundColor: pressed
                    ? palette.surfacePressed
                    : palette.surfaceElevated,
                  borderColor: palette.borderStrong,
                },
              ]}
              accessibilityRole="button"
            >
              <View style={styles.menuItemLeft}>
                {isDark ? (
                  <Sun size={20} color={palette.accent} strokeWidth={2.4} />
                ) : (
                  <Moon size={20} color={palette.textPrimary} strokeWidth={2.4} />
                )}
                <View style={styles.menuItemTextWrap}>
                  <Text style={[styles.menuItemTitle, { color: palette.textPrimary }]}>
                    {isDark
                      ? isEn
                        ? "Switch to Day Mode"
                        : "Preklopi v dnevni način"
                      : isEn
                        ? "Switch to Night Mode"
                        : "Preklopi v nočni način"}
                  </Text>
                  <Text style={[styles.menuItemSub, { color: palette.textMuted }]}>
                    {isDark
                      ? isEn
                        ? "Currently: Night (low glare)"
                        : "Trenutno: Nočni način"
                      : isEn
                        ? "Currently: Day (high contrast)"
                        : "Trenutno: Dnevni način"}
                  </Text>
                </View>
              </View>
            </Pressable>
          </View>

          {/* Footer Active Status Chips */}
          <View
            style={[
              styles.drawerFooter,
              { borderTopColor: palette.border },
            ]}
          >
            <View style={styles.footerChips}>
              <View
                style={[
                  styles.statusChip,
                  {
                    backgroundColor: palette.surfaceElevated,
                    borderColor: palette.borderStrong,
                  },
                ]}
              >
                <Text style={[styles.statusChipText, { color: palette.textSecondary }]}>
                  {language.toUpperCase()}
                </Text>
              </View>
              <View
                style={[
                  styles.statusChip,
                  {
                    backgroundColor: palette.surfaceElevated,
                    borderColor: palette.borderStrong,
                  },
                ]}
              >
                <Text style={[styles.statusChipText, { color: palette.textSecondary }]}>
                  {country}
                </Text>
              </View>
              {includePrereleases && (
                <View
                  style={[
                    styles.statusChip,
                    {
                      backgroundColor: palette.warningBg,
                      borderColor: palette.warningBorder,
                    },
                  ]}
                >
                  <Text style={[styles.statusChipText, { color: palette.warningText }]}>
                    BETA
                  </Text>
                </View>
              )}
            </View>
          </View>
        </SafeAreaView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdropRow: {
    flex: 1,
    flexDirection: "row",
  },
  backdropScrim: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.52)",
  },
  drawerSheet: {
    width: "80%",
    maxWidth: 320,
    borderLeftWidth: 1.5,
    justifyContent: "space-between",
  },
  drawerHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 14,
    paddingVertical: 14,
    borderBottomWidth: 1,
  },
  brandRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  logo: {
    width: 40,
    height: 40,
  },
  brandTitle: {
    fontSize: 18,
    fontWeight: "900",
    letterSpacing: 0.3,
  },
  brandVersion: {
    fontSize: 12,
    fontWeight: "800",
  },
  closeBtn: {
    width: 42,
    height: 42,
    borderRadius: 10,
    borderWidth: 1.5,
    alignItems: "center",
    justifyContent: "center",
  },
  menuList: {
    flex: 1,
    padding: 14,
    gap: 10,
  },
  menuItem: {
    minHeight: 58,
    borderRadius: 12,
    borderWidth: 1.5,
    paddingHorizontal: 12,
    paddingVertical: 10,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  menuItemLeft: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 11,
  },
  menuItemTextWrap: {
    flex: 1,
    gap: 2,
  },
  menuItemTitle: {
    fontSize: 14,
    fontWeight: "900",
  },
  menuItemSub: {
    fontSize: 11,
    fontWeight: "600",
    lineHeight: 15,
  },
  drawerFooter: {
    borderTopWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  footerChips: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
  },
  statusChip: {
    borderRadius: 7,
    borderWidth: 1,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  statusChipText: {
    fontSize: 11,
    fontWeight: "900",
    letterSpacing: 0.5,
  },
});
