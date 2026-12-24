import React, { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { Stack, useRouter } from "expo-router";
import type { File as ExpoFile } from "expo-file-system";
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  ChevronRight,
  Compass,
  Database,
  Download,
  ExternalLink,
  FileText,
  Info,
  RefreshCw,
  Settings,
  ShieldCheck,
  Sparkles,
  WifiOff,
  X,
} from "lucide-react-native";
import { ReleaseNotesModal } from "../src/components/ReleaseNotesModal";
import { getCountryInfo } from "../src/data/referenceData";
import { DatabaseStats, getDatabaseStats } from "../src/db/database";
import { useAppPreferences } from "../src/preferences/AppPreferencesContext";
import { useWalkthrough } from "../src/walkthrough/WalkthroughContext";
import {
  checkForAppUpdate,
  DownloadProgressInfo,
  downloadUpdateApk,
  formatMegabytes,
  formatReleaseDate,
  getCurrentAppVersion,
  GITHUB_RELEASES_PAGE,
  launchAndroidApkInstaller,
  openReleaseInBrowser,
  ReleaseInfo,
} from "../src/services/appUpdater";
import { useTheme } from "../src/theme/ThemeContext";
import { stripMarkdownToPlainText } from "../src/utils/markdownParser";

// eslint-disable-next-line @typescript-eslint/no-require-imports
const APP_LOGO = require("../assets/splash-icon.png");

type UpdateUiState =
  | { phase: "idle" }
  | { phase: "checking" }
  | { phase: "up-to-date"; release: ReleaseInfo }
  | { phase: "update-available"; release: ReleaseInfo }
  | { phase: "downloading"; release: ReleaseInfo; progress: DownloadProgressInfo }
  | {
      phase: "downloaded";
      release: ReleaseInfo;
      file: ExpoFile;
      launching: boolean;
      installError?: string;
    }
  | { phase: "offline" }
  | { phase: "error"; message: string };

export default function AboutScreen() {
  const { palette } = useTheme();
  const { country, language, includePrereleases } = useAppPreferences();
  const { startFullTour, startWhatsNewTour, latestWhatsNewTour } = useWalkthrough();
  const router = useRouter();
  const isEn = language === "en";
  const [stats, setStats] = useState<DatabaseStats | null>(null);
  const [updateState, setUpdateState] = useState<UpdateUiState>({ phase: "idle" });
  const [notesModalRelease, setNotesModalRelease] = useState<{
    release: ReleaseInfo;
    canInstall: boolean;
  } | null>(null);
  const downloadAbortRef = useRef<AbortController | null>(null);
  const currentVersion = getCurrentAppVersion();
  const activeCountryInfo = getCountryInfo(country);

  useEffect(() => {
    getDatabaseStats()
      .then(setStats)
      .catch(() => {});

    return () => {
      downloadAbortRef.current?.abort();
    };
  }, []);

  const handleCheckUpdate = async () => {
    setUpdateState({ phase: "checking" });
    const result = await checkForAppUpdate(language, { includePrereleases });

    if (result.status === "up-to-date") {
      setUpdateState({ phase: "up-to-date", release: result.release });
    } else if (result.status === "update-available") {
      setUpdateState({ phase: "update-available", release: result.release });
    } else if (result.status === "offline") {
      setUpdateState({ phase: "offline" });
    } else {
      setUpdateState({ phase: "error", message: result.message });
    }
  };

  const handleInstallApkFile = async (release: ReleaseInfo, file: ExpoFile) => {
    setUpdateState({ phase: "downloaded", release, file, launching: true });
    try {
      await launchAndroidApkInstaller(file, language);
      setUpdateState({ phase: "downloaded", release, file, launching: false });
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : isEn
            ? "Could not launch the Android package installer."
            : "Ni bilo mogoče zagnati namestitvenega programa Android.";
      setUpdateState({
        phase: "downloaded",
        release,
        file,
        launching: false,
        installError: msg,
      });
    }
  };

  const handleDownloadAndInstall = async (release: ReleaseInfo) => {
    if (Platform.OS !== "android" || !release.apkUrl) {
      await openReleaseInBrowser(release).catch(() => {
        Alert.alert(
          isEn ? "Error" : "Napaka",
          isEn
            ? "Could not open the link in the browser."
            : "Povezave ni bilo mogoče odpreti v brskalniku."
        );
      });
      return;
    }

    const abortController = new AbortController();
    downloadAbortRef.current = abortController;

    setUpdateState({
      phase: "downloading",
      release,
      progress: {
        bytesWritten: 0,
        totalBytes: release.apkSizeBytes ?? -1,
        ratio: release.apkSizeBytes ? 0 : -1,
      },
    });

    try {
      const downloadedFile = await downloadUpdateApk(release, {
        signal: abortController.signal,
        lang: language,
        onProgress: (progress) => {
          setUpdateState((prev) =>
            prev.phase === "downloading" ? { ...prev, progress } : prev
          );
        },
      });

      downloadAbortRef.current = null;
      await handleInstallApkFile(release, downloadedFile);
    } catch (err) {
      downloadAbortRef.current = null;
      if (abortController.signal.aborted) {
        setUpdateState({ phase: "update-available", release });
        return;
      }

      const message = err instanceof Error ? err.message : String(err);
      const isOffline = /network|offline|timed out|failed to connect|abort/i.test(message);
      if (isOffline) {
        setUpdateState({ phase: "offline" });
      } else {
        setUpdateState({
          phase: "error",
          message: isEn
            ? `Update download failed: ${message}`
            : `Prenos posodobitve ni uspel: ${message}`,
        });
      }
    }
  };

  const handleCancelDownload = () => {
    downloadAbortRef.current?.abort();
  };

  const isBusy =
    updateState.phase === "checking" ||
    updateState.phase === "downloading" ||
    (updateState.phase === "downloaded" && updateState.launching);

  return (
    <>
      <Stack.Screen options={{ title: isEn ? "About" : "O aplikaciji" }} />
      <ScrollView
        style={{ backgroundColor: palette.background }}
        contentContainerStyle={styles.content}
      >
        {/* Brand Header Card */}
        <View
          style={[
            styles.brandCard,
            { backgroundColor: palette.surface, borderColor: palette.borderStrong },
          ]}
        >
          <Image source={APP_LOGO} style={styles.logo} resizeMode="contain" />
          <Text style={[styles.appName, { color: palette.textPrimary }]}>
            KemVodnik
          </Text>
          <Text style={[styles.version, { color: palette.accent }]}>
            {isEn
              ? `Version ${currentVersion}`
              : `Različica ${currentVersion}`}
          </Text>
          <Text style={[styles.leadText, { color: palette.textSecondary }]}>
            {isEn
              ? "Field mobile reference for firefighters and first responders for fast hazardous material lookup (UN, Kemler/HIN, substance name) and instant review of hazards, PPE, protective distances, and response actions without an internet connection."
              : "Terenska mobilna aplikacija za slovenske gasilce in prve posredovalce za hitro iskanje nevarnih snovi (UN, Kemler/HIN, ime snovi) ter takojšen pregled nevarnosti, osebne varovalne opreme (OVO), varnostnih razdalj in ukrepov posredovanja brez internetne povezave."}
          </Text>
        </View>

        {/* Quick Link to Dedicated Settings Screen */}
        <Pressable
          onPress={() => router.push("/settings")}
          style={({ pressed }) => [
            styles.settingsNavCard,
            {
              backgroundColor: pressed ? palette.surfacePressed : palette.surface,
              borderColor: palette.borderStrong,
            },
          ]}
          accessibilityRole="button"
          accessibilityLabel={isEn ? "Open app settings" : "Odpri nastavitve aplikacije"}
        >
          <View style={styles.settingsNavLeft}>
            <View
              style={[
                styles.settingsNavIconBox,
                {
                  backgroundColor: palette.surfaceElevated,
                  borderColor: palette.borderStrong,
                },
              ]}
            >
              <Settings size={19} color={palette.accent} strokeWidth={2.4} />
            </View>
            <View style={styles.settingsNavTextWrap}>
              <Text style={[styles.settingsNavTitle, { color: palette.textPrimary }]}>
                {isEn ? "Settings" : "Nastavitve"}
              </Text>
              <Text style={[styles.settingsNavSub, { color: palette.textMuted }]}>
                {isEn
                  ? `Language (${language.toUpperCase()}) · Country (${activeCountryInfo.code}) · Display & GPS`
                  : `Jezik (${language.toUpperCase()}) · Država (${activeCountryInfo.code}) · Prikaz in GPS`}
              </Text>
            </View>
          </View>
          <ChevronRight size={20} color={palette.textSecondary} strokeWidth={2.4} />
        </Pressable>

        {/* Quick Link to Interactive Walkthrough & What's New Tour */}
        <Pressable
          onPress={startFullTour}
          style={({ pressed }) => [
            styles.settingsNavCard,
            {
              backgroundColor: pressed ? palette.surfacePressed : palette.surface,
              borderColor: palette.borderStrong,
            },
          ]}
          accessibilityRole="button"
          accessibilityLabel={
            isEn
              ? "Launch interactive app walkthrough"
              : "Zaženi interaktivni vodnik po aplikaciji"
          }
        >
          <View style={styles.settingsNavLeft}>
            <View
              style={[
                styles.settingsNavIconBox,
                {
                  backgroundColor: palette.surfaceElevated,
                  borderColor: palette.borderStrong,
                },
              ]}
            >
              <Compass size={19} color={palette.accent} strokeWidth={2.4} />
            </View>
            <View style={styles.settingsNavTextWrap}>
              <Text style={[styles.settingsNavTitle, { color: palette.textPrimary }]}>
                {isEn ? "Interactive Walkthrough" : "Interaktivni vodnik"}
              </Text>
              <Text style={[styles.settingsNavSub, { color: palette.textMuted }]}>
                {isEn
                  ? "Step-by-step guided tour of ADR search, zones, wind & tools"
                  : "Vodeni pregled ADR iskanja, skice con, vetra in orodij"}
              </Text>
            </View>
          </View>
          <ChevronRight size={20} color={palette.textSecondary} strokeWidth={2.4} />
        </Pressable>

        {latestWhatsNewTour && (
          <Pressable
            onPress={() => startWhatsNewTour(latestWhatsNewTour)}
            style={({ pressed }) => [
              styles.settingsNavCard,
              {
                backgroundColor: pressed ? palette.surfacePressed : palette.surface,
                borderColor: palette.infoBorder,
              },
            ]}
            accessibilityRole="button"
            accessibilityLabel={
              isEn
                ? `Show What's New in v${latestWhatsNewTour.version}`
                : `Pokaži novosti v različici v${latestWhatsNewTour.version}`
            }
          >
            <View style={styles.settingsNavLeft}>
              <View
                style={[
                  styles.settingsNavIconBox,
                  {
                    backgroundColor: palette.infoBg,
                    borderColor: palette.infoBorder,
                  },
                ]}
              >
                <Sparkles size={19} color={palette.infoText} strokeWidth={2.4} />
              </View>
              <View style={styles.settingsNavTextWrap}>
                <Text style={[styles.settingsNavTitle, { color: palette.textPrimary }]}>
                  {isEn
                    ? `What's New (v${latestWhatsNewTour.version})`
                    : `Novosti (v${latestWhatsNewTour.version})`}
                </Text>
                <Text style={[styles.settingsNavSub, { color: palette.textMuted }]}>
                  {isEn
                    ? "See where the newest features live and how they work"
                    : "Oglejte si, kje so nove funkcije in kako delujejo"}
                </Text>
              </View>
            </View>
            <ChevronRight size={20} color={palette.textSecondary} strokeWidth={2.4} />
          </Pressable>
        )}

        {/* App Update Check Card (Online on-demand via GitHub Releases) */}
        <View
          style={[
            styles.card,
            { backgroundColor: palette.surface, borderColor: palette.border },
          ]}
        >
          <View style={styles.updateHeaderRow}>
            <View style={styles.cardHeaderRow}>
              <RefreshCw size={18} color={palette.accent} strokeWidth={2.4} />
              <Text style={[styles.sectionTitle, { color: palette.accent }]}>
                {isEn ? "APP UPDATES" : "POSODOBITVE APLIKACIJE"}
              </Text>
            </View>
            <View
              style={[
                styles.versionChip,
                {
                  backgroundColor: palette.surfaceElevated,
                  borderColor: palette.borderStrong,
                },
              ]}
            >
              <Text style={[styles.versionChipText, { color: palette.textSecondary }]}>
                {includePrereleases ? `v${currentVersion} · Beta` : `v${currentVersion}`}
              </Text>
            </View>
          </View>

          <Text style={[styles.bodyText, { color: palette.textSecondary }]}>
            {isEn
              ? "When online, you can check GitHub Releases for a newer version and download and install it directly."
              : "Ob vzpostavljeni internetni povezavi lahko preverite, ali je na GitHub Releases na voljo novejša različica in jo neposredno prenesete ter namestite."}
          </Text>

          {/* Primary Check Button (hidden while actively downloading) */}
          {updateState.phase !== "downloading" && (
            <Pressable
              onPress={handleCheckUpdate}
              disabled={isBusy}
              style={({ pressed }) => [
                styles.actionButton,
                {
                  backgroundColor:
                    updateState.phase === "update-available" ||
                    updateState.phase === "downloaded"
                      ? palette.surfaceElevated
                      : palette.accent,
                  borderColor:
                    updateState.phase === "update-available" ||
                    updateState.phase === "downloaded"
                      ? palette.borderStrong
                      : palette.accent,
                  opacity: isBusy ? 0.7 : pressed ? 0.85 : 1,
                },
              ]}
            >
              {updateState.phase === "checking" ? (
                <ActivityIndicator size="small" color={palette.accentText} />
              ) : (
                <RefreshCw
                  size={18}
                  color={
                    updateState.phase === "update-available" ||
                    updateState.phase === "downloaded"
                      ? palette.textPrimary
                      : palette.accentText
                  }
                  strokeWidth={2.5}
                />
              )}
              <Text
                style={[
                  styles.actionButtonText,
                  {
                    color:
                      updateState.phase === "update-available" ||
                      updateState.phase === "downloaded"
                        ? palette.textPrimary
                        : palette.accentText,
                  },
                ]}
              >
                {updateState.phase === "checking"
                  ? isEn
                    ? "Checking GitHub Releases …"
                    : "Preverjam GitHub Releases …"
                  : isEn
                    ? "Check for Updates"
                    : "Preveri posodobitve"}
              </Text>
            </Pressable>
          )}

          {/* State: Up to date */}
          {updateState.phase === "up-to-date" && (
            <View
              style={[
                styles.statusBox,
                {
                  backgroundColor: palette.tihGreenBg,
                  borderColor: palette.tihGreenBorder,
                },
              ]}
            >
              <View style={styles.cardHeaderRow}>
                <CheckCircle2
                  size={18}
                  color={palette.tihGreenText}
                  strokeWidth={2.5}
                />
                <Text
                  style={[styles.statusTitle, { color: palette.tihGreenText }]}
                >
                  {isEn ? "App is up to date" : "Aplikacija je posodobljena"}
                </Text>
              </View>
              <Text style={[styles.statusText, { color: palette.textPrimary }]}>
                {isEn
                  ? `You have the latest version installed (v${currentVersion}). The latest published release on GitHub is v${updateState.release.version}.`
                  : `Nameščena je najnovejša različica (v${currentVersion}). Najnovejša objavljena izdaja na GitHubu je v${updateState.release.version}.`}
              </Text>
              {Boolean(updateState.release.notes) && (
                <Pressable
                  onPress={() =>
                    setNotesModalRelease({
                      release: updateState.release,
                      canInstall: false,
                    })
                  }
                  style={({ pressed }) => [
                    styles.secondaryButton,
                    {
                      backgroundColor: palette.surface,
                      borderColor: palette.tihGreenBorder,
                      opacity: pressed ? 0.8 : 1,
                    },
                  ]}
                  accessibilityRole="button"
                >
                  <FileText size={16} color={palette.tihGreenText} strokeWidth={2.4} />
                  <Text
                    style={[
                      styles.secondaryButtonText,
                      { color: palette.tihGreenText },
                    ]}
                  >
                    {isEn ? "View Release Notes" : "Prikaži opombe izdaje"}
                  </Text>
                </Pressable>
              )}
            </View>
          )}

          {/* State: Offline */}
          {updateState.phase === "offline" && (
            <View
              style={[
                styles.statusBox,
                {
                  backgroundColor: palette.warningBg,
                  borderColor: palette.warningBorder,
                },
              ]}
            >
              <View style={styles.cardHeaderRow}>
                <WifiOff
                  size={18}
                  color={palette.warningText}
                  strokeWidth={2.5}
                />
                <Text
                  style={[styles.statusTitle, { color: palette.warningText }]}
                >
                  {isEn ? "No internet connection" : "Ni internetne povezave"}
                </Text>
              </View>
              <Text style={[styles.statusText, { color: palette.textPrimary }]}>
                {isEn
                  ? "GitHub is unreachable. The app continues working normally offline — check for updates when internet is available."
                  : "Strežnik GitHub ni dosegljiv. Aplikacija deluje normalno brez povezave — posodobitev preverite, ko bo internet na voljo."}
              </Text>
            </View>
          )}

          {/* State: Error */}
          {updateState.phase === "error" && (
            <View
              style={[
                styles.statusBox,
                {
                  backgroundColor: palette.dangerBg,
                  borderColor: palette.dangerBorder,
                },
              ]}
            >
              <View style={styles.cardHeaderRow}>
                <AlertTriangle
                  size={18}
                  color={palette.dangerText}
                  strokeWidth={2.5}
                />
                <Text
                  style={[styles.statusTitle, { color: palette.dangerText }]}
                >
                  {isEn
                    ? "Could not check for updates"
                    : "Posodobitve ni bilo mogoče preveriti"}
                </Text>
              </View>
              <Text style={[styles.statusText, { color: palette.textPrimary }]}>
                {updateState.message}
              </Text>
              <Pressable
                onPress={() => Linking.openURL(GITHUB_RELEASES_PAGE).catch(() => {})}
                style={({ pressed }) => [
                  styles.secondaryButton,
                  {
                    backgroundColor: palette.surface,
                    borderColor: palette.borderStrong,
                    opacity: pressed ? 0.8 : 1,
                  },
                ]}
              >
                <ExternalLink size={16} color={palette.textPrimary} strokeWidth={2.3} />
                <Text
                  style={[styles.secondaryButtonText, { color: palette.textPrimary }]}
                >
                  {isEn
                    ? "Open GitHub Releases in Browser"
                    : "Odpri GitHub Releases v brskalniku"}
                </Text>
              </Pressable>
            </View>
          )}

          {/* State: Update Available */}
          {updateState.phase === "update-available" && (
            <View
              style={[
                styles.statusBox,
                {
                  backgroundColor: palette.infoBg,
                  borderColor: palette.infoBorder,
                },
              ]}
            >
              <View style={styles.cardHeaderRow}>
                <Download size={18} color={palette.infoText} strokeWidth={2.5} />
                <Text style={[styles.statusTitle, { color: palette.infoText }]}>
                  {isEn
                    ? `New version available: v${updateState.release.version}`
                    : `Na voljo je nova različica: v${updateState.release.version}`}
                </Text>
              </View>

              <Text style={[styles.statusMeta, { color: palette.textSecondary }]}>
                {[
                  updateState.release.apkName,
                  formatMegabytes(updateState.release.apkSizeBytes, language),
                  formatReleaseDate(updateState.release.publishedAt, language),
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </Text>

              {Boolean(updateState.release.notes) && (
                <>
                  <Text
                    numberOfLines={4}
                    style={[styles.releaseNotes, { color: palette.textPrimary }]}
                  >
                    {stripMarkdownToPlainText(updateState.release.notes)}
                  </Text>
                  <Pressable
                    onPress={() =>
                      setNotesModalRelease({
                        release: updateState.release,
                        canInstall: true,
                      })
                    }
                    style={({ pressed }) => [
                      styles.secondaryButton,
                      {
                        backgroundColor: palette.surface,
                        borderColor: palette.infoBorder,
                        opacity: pressed ? 0.8 : 1,
                      },
                    ]}
                    accessibilityRole="button"
                  >
                    <FileText size={16} color={palette.infoText} strokeWidth={2.4} />
                    <Text
                      style={[
                        styles.secondaryButtonText,
                        { color: palette.infoText },
                      ]}
                    >
                      {isEn
                        ? "View Full Release Notes"
                        : "Prikaži celotne opombe izdaje"}
                    </Text>
                  </Pressable>
                </>
              )}

              <Pressable
                onPress={() => handleDownloadAndInstall(updateState.release)}
                style={({ pressed }) => [
                  styles.actionButton,
                  {
                    backgroundColor: palette.accent,
                    borderColor: palette.accent,
                    opacity: pressed ? 0.85 : 1,
                  },
                ]}
              >
                <Download size={18} color={palette.accentText} strokeWidth={2.6} />
                <Text
                  style={[styles.actionButtonText, { color: palette.accentText }]}
                >
                  {Platform.OS === "android" && updateState.release.apkUrl
                    ? isEn
                      ? "Download & Install Update (APK)"
                      : "Prenesi in namesti posodobitev (APK)"
                    : isEn
                      ? "Open Release on GitHub"
                      : "Odpri izdajo na GitHubu"}
                </Text>
              </Pressable>

              {Platform.OS === "android" && (
                <Pressable
                  onPress={() =>
                    openReleaseInBrowser(updateState.release).catch(() => {})
                  }
                  style={({ pressed }) => [
                    styles.secondaryButton,
                    {
                      backgroundColor: palette.surface,
                      borderColor: palette.borderStrong,
                      opacity: pressed ? 0.8 : 1,
                    },
                  ]}
                >
                  <ExternalLink
                    size={16}
                    color={palette.textPrimary}
                    strokeWidth={2.3}
                  />
                  <Text
                    style={[
                      styles.secondaryButtonText,
                      { color: palette.textPrimary },
                    ]}
                  >
                    {isEn ? "Open on GitHub" : "Odpri na GitHubu"}
                  </Text>
                </Pressable>
              )}
            </View>
          )}

          {/* State: Downloading APK with progress bar */}
          {updateState.phase === "downloading" && (
            <View
              style={[
                styles.statusBox,
                {
                  backgroundColor: palette.surfaceElevated,
                  borderColor: palette.accent,
                },
              ]}
            >
              <View style={styles.updateHeaderRow}>
                <View style={styles.cardHeaderRow}>
                  <ActivityIndicator size="small" color={palette.accent} />
                  <Text style={[styles.statusTitle, { color: palette.textPrimary }]}>
                    {isEn
                      ? `Downloading update v${updateState.release.version} …`
                      : `Prenašam posodobitev v${updateState.release.version} …`}
                  </Text>
                </View>
                {updateState.progress.ratio >= 0 && (
                  <Text style={[styles.progressPercent, { color: palette.accent }]}>
                    {Math.round(updateState.progress.ratio * 100)} %
                  </Text>
                )}
              </View>

              <View
                style={[
                  styles.progressTrack,
                  { backgroundColor: palette.border },
                ]}
              >
                <View
                  style={[
                    styles.progressFill,
                    {
                      backgroundColor: palette.accent,
                      width:
                        updateState.progress.ratio >= 0
                          ? `${Math.round(updateState.progress.ratio * 100)}%`
                          : "35%",
                    },
                  ]}
                />
              </View>

              <Text style={[styles.statusMeta, { color: palette.textMuted }]}>
                {formatMegabytes(updateState.progress.bytesWritten, language) ||
                  (isEn ? "0.0 MB" : "0,0 MB")}
                {updateState.progress.totalBytes > 0
                  ? ` / ${formatMegabytes(updateState.progress.totalBytes, language)}`
                  : ""}
              </Text>

              <Pressable
                onPress={handleCancelDownload}
                style={({ pressed }) => [
                  styles.secondaryButton,
                  {
                    backgroundColor: palette.surface,
                    borderColor: palette.dangerBorder,
                    opacity: pressed ? 0.8 : 1,
                  },
                ]}
              >
                <X size={16} color={palette.dangerText} strokeWidth={2.5} />
                <Text
                  style={[styles.secondaryButtonText, { color: palette.dangerText }]}
                >
                  {isEn ? "Cancel Download" : "Prekliči prenos"}
                </Text>
              </Pressable>
            </View>
          )}

          {/* State: Downloaded & Ready to Install / Re-trigger Installer */}
          {updateState.phase === "downloaded" && (
            <View
              style={[
                styles.statusBox,
                {
                  backgroundColor: palette.tihGreenBg,
                  borderColor: palette.tihGreenBorder,
                },
              ]}
            >
              <View style={styles.cardHeaderRow}>
                <CheckCircle2
                  size={18}
                  color={palette.tihGreenText}
                  strokeWidth={2.5}
                />
                <Text
                  style={[styles.statusTitle, { color: palette.tihGreenText }]}
                >
                  {isEn
                    ? `Update v${updateState.release.version} downloaded`
                    : `Posodobitev v${updateState.release.version} je prenesena`}
                </Text>
              </View>

              <Text style={[styles.statusText, { color: palette.textPrimary }]}>
                {updateState.installError
                  ? isEn
                    ? `Direct installation launch failed (${updateState.installError}). You can open the update in your browser.`
                    : `Neposredni zagon namestitve ni uspel (${updateState.installError}). Posodobitev lahko odprete v brskalniku.`
                  : isEn
                    ? "If Android redirected you to Settings to allow installing from this source, tap the install button again when you return."
                    : "Če vas je Android preusmeril v nastavitve za dovoljenje namestitve iz tega vira, po vrnitvi znova tapnite gumb za namestitev."}
              </Text>

              <Pressable
                onPress={() =>
                  handleInstallApkFile(updateState.release, updateState.file)
                }
                disabled={updateState.launching}
                style={({ pressed }) => [
                  styles.actionButton,
                  {
                    backgroundColor: palette.accent,
                    borderColor: palette.accent,
                    opacity: updateState.launching ? 0.7 : pressed ? 0.85 : 1,
                  },
                ]}
              >
                {updateState.launching ? (
                  <ActivityIndicator size="small" color={palette.accentText} />
                ) : (
                  <Download size={18} color={palette.accentText} strokeWidth={2.6} />
                )}
                <Text
                  style={[styles.actionButtonText, { color: palette.accentText }]}
                >
                  {updateState.launching
                    ? isEn
                      ? "Opening installer …"
                      : "Odpiram namestitveni program …"
                    : isEn
                      ? "Install Update (APK)"
                      : "Namesti posodobitev (APK)"}
                </Text>
              </Pressable>

              <Pressable
                onPress={() =>
                  openReleaseInBrowser(updateState.release).catch(() => {})
                }
                style={({ pressed }) => [
                  styles.secondaryButton,
                  {
                    backgroundColor: palette.surface,
                    borderColor: palette.borderStrong,
                    opacity: pressed ? 0.8 : 1,
                  },
                ]}
              >
                <ExternalLink
                  size={16}
                  color={palette.textPrimary}
                  strokeWidth={2.3}
                />
                <Text
                  style={[
                    styles.secondaryButtonText,
                    { color: palette.textPrimary },
                  ]}
                >
                  {isEn ? "Download via Browser" : "Prenesi prek brskalnika"}
                </Text>
              </Pressable>
            </View>
          )}
        </View>

        {/* Critical AI / Safety Disclaimer */}
        <View
          style={[
            styles.disclaimerCard,
            { backgroundColor: palette.dangerBg, borderColor: palette.dangerBorder },
          ]}
        >
          <View style={styles.cardHeaderRow}>
            <AlertTriangle size={20} color={palette.dangerText} strokeWidth={2.5} />
            <Text style={[styles.disclaimerTitle, { color: palette.dangerText }]}>
              {isEn ? "SAFETY DISCLAIMER" : "VARNOSTNO OPOZORILO"}
            </Text>
          </View>
          <Text style={[styles.bodyText, { color: palette.textPrimary }]}>
            {isEn
              ? "Data in the offline database was automatically extracted (parsed) from ADR 2025 and ERG 2024 PDF documents and translated into Slovenian using AI / LLM models. Because of automated processing, errors or discrepancies may occur."
              : "Podatki v podatkovni bazi so bili samodejno izluščeni (parsani) iz PDF dokumentov ADR 2025 in ERG 2024 ter prevedeni v slovenščino s pomočjo AI / LLM modelov. Zaradi avtomatizirane obdelave obstaja možnost napak ali odstopanj."}
          </Text>
          <Text style={[styles.bodyTextStrong, { color: palette.dangerText }]}>
            {isEn
              ? "This app is strictly an informational aid. Before making operational decisions, cross-check with official sources (official ADR, ERG 2024, ERI-cards, Safety Data Sheets / SDS, Poison Control Center, ELME, and national SOPs)."
              : "Aplikacija je izključno informativni pripomoček. Pred operativnimi odločitvami se priporoča dodatno preverjanje pri uradnih in drugih virih podatkov (uradni ADR, ERG 2024, ERI-karte, varnostni listi SDS, Center za zastrupitve, ELME, operativni postopki GZS/URSZR)."}
          </Text>
        </View>

        {/* Live Offline Database Statistics */}
        <View
          style={[
            styles.card,
            { backgroundColor: palette.surface, borderColor: palette.border },
          ]}
        >
          <View style={styles.cardHeaderRow}>
            <Database size={18} color={palette.tihGreenBorder} strokeWidth={2.4} />
            <Text style={[styles.sectionTitle, { color: palette.accent }]}>
              {isEn ? "OFFLINE DATABASE" : "PODATKOVNA BAZA BREZ POVEZAVE"}
            </Text>
          </View>

          <View style={styles.statsGrid}>
            <View
              style={[
                styles.statBox,
                {
                  backgroundColor: palette.surfaceElevated,
                  borderColor: palette.border,
                },
              ]}
            >
              <Text style={[styles.statValue, { color: palette.textPrimary }]}>
                {stats
                  ? stats.substancesCount.toLocaleString(isEn ? "en-US" : "sl-SI")
                  : "—"}
              </Text>
              <Text style={[styles.statLabel, { color: palette.textMuted }]}>
                {isEn ? "Substance entries" : "Vnosov snovi"}
              </Text>
            </View>

            <View
              style={[
                styles.statBox,
                {
                  backgroundColor: palette.surfaceElevated,
                  borderColor: palette.border,
                },
              ]}
            >
              <Text style={[styles.statValue, { color: palette.textPrimary }]}>
                {stats
                  ? stats.uniqueUnCount.toLocaleString(isEn ? "en-US" : "sl-SI")
                  : "—"}
              </Text>
              <Text style={[styles.statLabel, { color: palette.textMuted }]}>
                {isEn ? "Unique UN numbers" : "Unikatnih UN št."}
              </Text>
            </View>

            <View
              style={[
                styles.statBox,
                {
                  backgroundColor: palette.surfaceElevated,
                  borderColor: palette.border,
                },
              ]}
            >
              <Text style={[styles.statValue, { color: palette.accent }]}>
                {stats ? stats.guidesCount : "—"}
              </Text>
              <Text style={[styles.statLabel, { color: palette.textMuted }]}>
                {isEn ? "ERG guides" : "ERG vodnikov"}
              </Text>
            </View>

            <View
              style={[
                styles.statBox,
                {
                  backgroundColor: palette.surfaceElevated,
                  borderColor: palette.border,
                },
              ]}
            >
              <Text style={[styles.statValue, { color: palette.accent }]}>
                {stats ? stats.kemlerCount : "—"}
              </Text>
              <Text style={[styles.statLabel, { color: palette.textMuted }]}>
                {isEn ? "Kemler / HIN codes" : "Kemler / HIN kod"}
              </Text>
            </View>

            <View
              style={[
                styles.statBox,
                styles.statBoxWide,
                {
                  backgroundColor: palette.tihGreenBg,
                  borderColor: palette.tihGreenBorder,
                },
              ]}
            >
              <Text style={[styles.statValue, { color: palette.tihGreenText }]}>
                {stats ? stats.greenDistancesCount : "—"}
              </Text>
              <Text style={[styles.statLabel, { color: palette.textSecondary }]}>
                {isEn
                  ? "Metric Green Table entries (TIH Table 1 & 2)"
                  : "Metričnih zapisov Zelene tabele (TIH Tabela 1 & 2)"}
              </Text>
            </View>
          </View>
        </View>

        {/* Key Features Summary */}
        <View
          style={[
            styles.card,
            { backgroundColor: palette.surface, borderColor: palette.border },
          ]}
        >
          <View style={styles.cardHeaderRow}>
            <ShieldCheck size={18} color={palette.accent} strokeWidth={2.4} />
            <Text style={[styles.sectionTitle, { color: palette.accent }]}>
              {isEn ? "KEY FEATURES" : "GLAVNE FUNKCIONALNOSTI"}
            </Text>
          </View>
          {isEn ? (
            <>
              <Text style={[styles.bulletText, { color: palette.textPrimary }]}>
                • Interactive ADR orange hazard plate (Kemler/HIN + X toggle + 4-digit UN number) and fast offline FTS5 search.
              </Text>
              <Text style={[styles.bulletText, { color: palette.textPrimary }]}>
                • Detailed overview of hazards, PPE, metric evacuation distances, fire, spill/leak, and first aid with official ADR 2025 placards.
              </Text>
              <Text style={[styles.bulletText, { color: palette.textPrimary }]}>
                • Interactive Green Table (TIH) with Small/Large, Day/Night, and Land/Water toggles, satellite safety zone sketching, and clickable ERG guide cross-references.
              </Text>
              <Text style={[styles.bulletText, { color: palette.textPrimary }]}>
                • Field tools: Kemler decoder, ADR classes 1–9 reference, tunnel restriction codes, and offline country-specific emergency numbers (SI, DE, US).
              </Text>
            </>
          ) : (
            <>
              <Text style={[styles.bulletText, { color: palette.textPrimary }]}>
                • Interaktivna ADR oranžna tabla (Kemler/HIN + gumb X + 4-mestno UN število) in hitro FTS5 iskanje brez šumnikov.
              </Text>
              <Text style={[styles.bulletText, { color: palette.textPrimary }]}>
                • Podroben pregled nevarnosti, OVO, evakuacijskih razdalj (metrične enote), gašenja, razlitja in prve pomoči z uradnimi ADR 2025 nalepkami.
              </Text>
              <Text style={[styles.bulletText, { color: palette.textPrimary }]}>
                • Interaktivna Zelena tabela (TIH) s preklopi Majhno/Veliko, Dan/Noč in Na kopnem/V vodi, satelitsko skico con ter klikljivi sklici na povezane ERG vodnike.
              </Text>
              <Text style={[styles.bulletText, { color: palette.textPrimary }]}>
                • Terenska orodja: Kemler dekodirnik, pregled ADR razredov 1–9, predorske kode in nujne telefonske številke po izbrani državi (SI, DE, US).
              </Text>
            </>
          )}
        </View>

        {/* Data Sources & Inspiration */}
        <View
          style={[
            styles.card,
            { backgroundColor: palette.surface, borderColor: palette.border },
          ]}
        >
          <View style={styles.cardHeaderRow}>
            <BookOpen size={18} color={palette.infoBorder} strokeWidth={2.4} />
            <Text style={[styles.sectionTitle, { color: palette.infoText }]}>
              {isEn ? "DATA SOURCES & INSPIRATION" : "VIRI PODATKOV IN NAVDIH"}
            </Text>
          </View>
          <Text style={[styles.bodyText, { color: palette.textPrimary }]}>
            • <Text style={styles.bold}>ADR 2025</Text> –{" "}
            {isEn
              ? "Agreement concerning the International Carriage of Dangerous Goods by Road (UNECE, Vol. I Table A & Vol. II §5.2–5.3)."
              : "Sporazum o mednarodnem cestnem prevozu nevarnega blaga (UNECE, Vol. I Tabela A & Vol. II §5.2–5.3)."}
          </Text>
          <Text style={[styles.bodyText, { color: palette.textPrimary }]}>
            • <Text style={styles.bold}>ERG 2024</Text> –{" "}
            {isEn
              ? "Emergency Response Guidebook 2024 (Yellow Section, Orange Guides 111–174, Green Table 1 & 2, Kemler Table)."
              : "Emergency Response Guidebook 2024 (Rumena sekcija, Oranžni vodniki 111–174, Zelena tabela 1 & 2, Kemler tabela)."}
          </Text>
          <View style={[styles.inspirationBox, { borderTopColor: palette.border }]}>
            <Info size={15} color={palette.textMuted} strokeWidth={2.4} />
            <Text style={[styles.inspirationText, { color: palette.textMuted }]}>
              {isEn
                ? "KemVodnik was inspired by the existing Slovenian app NevSnov, but is a completely independent project and is not affiliated with its authors or URSZR."
                : "Aplikacija KemVodnik je bila navdihnjena z obstoječo slovensko aplikacijo NevSnov, vendar je samostojen in neodvisen projekt ter ni povezana z njenimi avtorji ali URSZR."}
            </Text>
          </View>
        </View>
      </ScrollView>

      {/* Full Rendered Markdown Release Notes Modal */}
      <ReleaseNotesModal
        release={notesModalRelease?.release ?? null}
        canInstallUpdate={notesModalRelease?.canInstall ?? false}
        onDownloadAndInstall={handleDownloadAndInstall}
        onClose={() => setNotesModalRelease(null)}
      />
    </>
  );
}

const styles = StyleSheet.create({
  content: {
    padding: 14,
    gap: 12,
    paddingBottom: 36,
  },
  brandCard: {
    borderRadius: 14,
    borderWidth: 1.5,
    padding: 18,
    alignItems: "center",
    gap: 6,
  },
  logo: {
    width: 92,
    height: 92,
    marginBottom: 4,
  },
  appName: {
    fontSize: 24,
    fontWeight: "900",
    letterSpacing: 0.4,
  },
  version: {
    fontSize: 13,
    fontWeight: "800",
    marginBottom: 4,
  },
  leadText: {
    fontSize: 14,
    fontWeight: "500",
    lineHeight: 20,
    textAlign: "center",
  },
  updateHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  versionChip: {
    borderRadius: 8,
    borderWidth: 1,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  versionChipText: {
    fontSize: 12,
    fontWeight: "800",
  },
  settingsNavCard: {
    borderRadius: 14,
    borderWidth: 1.5,
    padding: 13,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  settingsNavLeft: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 11,
  },
  settingsNavIconBox: {
    width: 40,
    height: 40,
    borderRadius: 10,
    borderWidth: 1.5,
    alignItems: "center",
    justifyContent: "center",
  },
  settingsNavTextWrap: {
    flex: 1,
    gap: 2,
  },
  settingsNavTitle: {
    fontSize: 15,
    fontWeight: "900",
  },
  settingsNavSub: {
    fontSize: 12,
    fontWeight: "600",
  },
  actionButton: {
    minHeight: 48,
    borderRadius: 12,
    borderWidth: 1.5,
    paddingHorizontal: 14,
    paddingVertical: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  actionButtonText: {
    fontSize: 14,
    fontWeight: "900",
    letterSpacing: 0.2,
  },
  secondaryButton: {
    minHeight: 44,
    borderRadius: 10,
    borderWidth: 1.5,
    paddingHorizontal: 12,
    paddingVertical: 10,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
  },
  secondaryButtonText: {
    fontSize: 13,
    fontWeight: "800",
  },
  statusBox: {
    borderRadius: 12,
    borderWidth: 1.5,
    padding: 12,
    gap: 8,
  },
  statusTitle: {
    fontSize: 14,
    fontWeight: "900",
    flexShrink: 1,
  },
  statusText: {
    fontSize: 13,
    fontWeight: "500",
    lineHeight: 19,
  },
  statusMeta: {
    fontSize: 12,
    fontWeight: "700",
  },
  releaseNotes: {
    fontSize: 13,
    fontWeight: "500",
    lineHeight: 19,
  },
  progressPercent: {
    fontSize: 14,
    fontWeight: "900",
  },
  progressTrack: {
    height: 10,
    borderRadius: 6,
    overflow: "hidden",
  },
  progressFill: {
    height: "100%",
    borderRadius: 6,
  },
  disclaimerCard: {
    borderRadius: 12,
    borderWidth: 2,
    padding: 14,
    gap: 8,
  },
  disclaimerTitle: {
    fontSize: 13,
    fontWeight: "900",
    letterSpacing: 0.8,
  },
  card: {
    borderRadius: 12,
    borderWidth: 1.5,
    padding: 14,
    gap: 10,
  },
  cardHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  sectionTitle: {
    fontSize: 12,
    fontWeight: "900",
    letterSpacing: 0.8,
  },
  statsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  statBox: {
    width: "48%",
    flexGrow: 1,
    borderRadius: 10,
    borderWidth: 1.5,
    paddingVertical: 10,
    paddingHorizontal: 12,
    alignItems: "center",
    gap: 2,
  },
  statBoxWide: {
    width: "100%",
  },
  statValue: {
    fontSize: 22,
    fontWeight: "900",
  },
  statLabel: {
    fontSize: 12,
    fontWeight: "700",
    textAlign: "center",
  },
  bodyText: {
    fontSize: 14,
    fontWeight: "500",
    lineHeight: 20,
  },
  bodyTextStrong: {
    fontSize: 13,
    fontWeight: "800",
    lineHeight: 19,
  },
  bulletText: {
    fontSize: 14,
    fontWeight: "500",
    lineHeight: 20,
  },
  bold: {
    fontWeight: "800",
  },
  inspirationBox: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
    borderTopWidth: 1,
    paddingTop: 10,
    marginTop: 2,
  },
  inspirationText: {
    flex: 1,
    fontSize: 12,
    fontWeight: "600",
    lineHeight: 18,
  },
});
