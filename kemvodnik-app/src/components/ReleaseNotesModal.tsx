import React from "react";
import {
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Download, ExternalLink, FileText, X } from "lucide-react-native";
import { useAppPreferences } from "../preferences/AppPreferencesContext";
import {
  formatMegabytes,
  formatReleaseDate,
  openReleaseInBrowser,
  ReleaseInfo,
} from "../services/appUpdater";
import { useTheme } from "../theme/ThemeContext";
import { MarkdownView } from "./MarkdownView";

interface ReleaseNotesModalProps {
  release: ReleaseInfo | null;
  canInstallUpdate?: boolean;
  onDownloadAndInstall?: (release: ReleaseInfo) => void;
  onClose: () => void;
}

/**
 * Full-screen modal displaying properly rendered GitHub Markdown release notes
 * directly inside KemVodnik.
 */
export function ReleaseNotesModal({
  release,
  canInstallUpdate = false,
  onDownloadAndInstall,
  onClose,
}: ReleaseNotesModalProps) {
  const { palette } = useTheme();
  const { language } = useAppPreferences();
  const isEn = language === "en";

  if (!release) {
    return null;
  }

  const metaLine = [
    `v${release.version}`,
    formatMegabytes(release.apkSizeBytes, language),
    formatReleaseDate(release.publishedAt, language),
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <Modal
      visible={Boolean(release)}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      <SafeAreaView
        style={[styles.root, { backgroundColor: palette.background }]}
        edges={["top", "bottom"]}
      >
        {/* Modal Header */}
        <View
          style={[
            styles.header,
            {
              backgroundColor: palette.tabBarBg,
              borderBottomColor: palette.borderStrong,
            },
          ]}
        >
          <View style={styles.headerLeft}>
            <View
              style={[
                styles.iconBadge,
                {
                  backgroundColor: palette.surfaceElevated,
                  borderColor: palette.accent,
                },
              ]}
            >
              <FileText size={18} color={palette.accent} strokeWidth={2.4} />
            </View>
            <View style={styles.headerTextWrap}>
              <Text
                style={[styles.headerTitle, { color: palette.textPrimary }]}
                numberOfLines={2}
              >
                {release.releaseName || `KemVodnik v${release.version}`}
              </Text>
              <Text style={[styles.headerMeta, { color: palette.accent }]}>
                {metaLine}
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
            accessibilityLabel={
              isEn ? "Close release notes" : "Zapri opombe izdaje"
            }
          >
            <X size={20} color={palette.textPrimary} strokeWidth={2.6} />
          </Pressable>
        </View>

        {/* Rendered Markdown Release Notes Body */}
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator
        >
          {release.notes.trim().length > 0 ? (
            <MarkdownView content={release.notes} />
          ) : (
            <Text style={[styles.emptyText, { color: palette.textMuted }]}>
              {isEn
                ? "No release notes were published for this version."
                : "Za to različico niso objavljene podrobne opombe izdaje."}
            </Text>
          )}
        </ScrollView>

        {/* Bottom Action Bar */}
        <View
          style={[
            styles.footer,
            {
              backgroundColor: palette.surface,
              borderTopColor: palette.borderStrong,
            },
          ]}
        >
          {canInstallUpdate && onDownloadAndInstall && (
            <Pressable
              onPress={() => {
                onClose();
                onDownloadAndInstall(release);
              }}
              style={({ pressed }) => [
                styles.primaryBtn,
                {
                  backgroundColor: palette.accent,
                  opacity: pressed ? 0.85 : 1,
                },
              ]}
              accessibilityRole="button"
            >
              <Download size={18} color={palette.accentText} strokeWidth={2.5} />
              <Text
                style={[styles.primaryBtnText, { color: palette.accentText }]}
              >
                {Platform.OS === "android" && release.apkUrl
                  ? isEn
                    ? "Download & Install Update (APK)"
                    : "Prenesi in namesti posodobitev (APK)"
                  : isEn
                    ? "Open Release on GitHub"
                    : "Odpri izdajo na GitHubu"}
              </Text>
            </Pressable>
          )}

          <View style={styles.footerSecondaryRow}>
            <Pressable
              onPress={() => openReleaseInBrowser(release).catch(() => {})}
              style={({ pressed }) => [
                styles.secondaryBtn,
                {
                  backgroundColor: pressed
                    ? palette.surfacePressed
                    : palette.surfaceElevated,
                  borderColor: palette.borderStrong,
                },
              ]}
              accessibilityRole="button"
            >
              <ExternalLink
                size={16}
                color={palette.textPrimary}
                strokeWidth={2.3}
              />
              <Text
                style={[
                  styles.secondaryBtnText,
                  { color: palette.textPrimary },
                ]}
              >
                GitHub
              </Text>
            </Pressable>

            <Pressable
              onPress={onClose}
              style={({ pressed }) => [
                styles.secondaryBtn,
                {
                  backgroundColor: pressed
                    ? palette.surfacePressed
                    : palette.surfaceElevated,
                  borderColor: palette.borderStrong,
                },
              ]}
              accessibilityRole="button"
            >
              <Text
                style={[
                  styles.secondaryBtnText,
                  { color: palette.textPrimary },
                ]}
              >
                {isEn ? "Close" : "Zapri"}
              </Text>
            </Pressable>
          </View>
        </View>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderBottomWidth: 1.5,
  },
  headerLeft: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  iconBadge: {
    width: 40,
    height: 40,
    borderRadius: 10,
    borderWidth: 1.5,
    alignItems: "center",
    justifyContent: "center",
  },
  headerTextWrap: {
    flex: 1,
    gap: 2,
  },
  headerTitle: {
    fontSize: 15,
    fontWeight: "900",
    lineHeight: 20,
  },
  headerMeta: {
    fontSize: 12,
    fontWeight: "800",
  },
  closeBtn: {
    width: 44,
    height: 44,
    borderRadius: 10,
    borderWidth: 1.5,
    alignItems: "center",
    justifyContent: "center",
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 28,
  },
  emptyText: {
    fontSize: 14,
    fontWeight: "600",
    textAlign: "center",
    marginTop: 24,
  },
  footer: {
    borderTopWidth: 1.5,
    padding: 12,
    gap: 8,
  },
  primaryBtn: {
    minHeight: 48,
    borderRadius: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingHorizontal: 14,
  },
  primaryBtnText: {
    fontSize: 14,
    fontWeight: "900",
  },
  footerSecondaryRow: {
    flexDirection: "row",
    gap: 8,
  },
  secondaryBtn: {
    flex: 1,
    minHeight: 44,
    borderRadius: 10,
    borderWidth: 1.5,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingHorizontal: 12,
  },
  secondaryBtnText: {
    fontSize: 13,
    fontWeight: "800",
  },
});
