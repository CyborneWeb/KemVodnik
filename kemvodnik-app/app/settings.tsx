import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import * as Location from "expo-location";
import { Stack } from "expo-router";
import {
  CheckCircle2,
  Compass,
  FlaskConical,
  Globe,
  Languages,
  MapPin,
  Moon,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Sun,
} from "lucide-react-native";
import { LanguageToggle } from "../src/components/LanguageToggle";
import { WalkthroughSpotlight } from "../src/components/WalkthroughSpotlight";
import { COUNTRIES, getCountryInfo } from "../src/data/referenceData";
import { useAppPreferences } from "../src/preferences/AppPreferencesContext";
import {
  checkLocationPermissionStatus,
  LocationPermissionState,
  requestOptionalLocationPermission,
} from "../src/preferences/preferencesStorage";
import { useTheme } from "../src/theme/ThemeContext";
import { useWalkthrough } from "../src/walkthrough/WalkthroughContext";

export default function SettingsScreen() {
  const { palette, isDark, setThemeMode } = useTheme();
  const {
    country,
    setCountry,
    language,
    setLanguage,
    includePrereleases,
    setIncludePrereleases,
    keepScreenAwake,
    setKeepScreenAwake,
  } = useAppPreferences();
  const {
    isActive: tourActive,
    startFullTour,
    startWhatsNewTour,
    latestWhatsNewTour,
  } = useWalkthrough();
  const isEn = language === "en";
  const activeCountryInfo = getCountryInfo(country);
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);

  const scrollSettingsToY = useCallback((y: number) => {
    scrollRef.current?.scrollTo({ y: Math.max(0, y), animated: true });
  }, []);

  const [locStatus, setLocStatus] =
    useState<LocationPermissionState>("undetermined");
  const [locBusy, setLocBusy] = useState(false);

  useEffect(() => {
    checkLocationPermissionStatus(Location)
      .then((res) => setLocStatus(res.status))
      .catch(() => {});
  }, []);

  const handleRequestLocation = async () => {
    setLocBusy(true);
    const res = await requestOptionalLocationPermission(Location);
    setLocStatus(res.status);
    setLocBusy(false);
  };

  return (
    <>
      <Stack.Screen options={{ title: isEn ? "Settings" : "Nastavitve" }} />
      <ScrollView
        ref={scrollRef}
        style={{ backgroundColor: palette.background }}
        contentContainerStyle={[
          styles.content,
          tourActive && { paddingBottom: 280 },
        ]}
      >
        {/* 1. App-Wide Language */}
        <View
          style={[
            styles.card,
            { backgroundColor: palette.surface, borderColor: palette.border },
          ]}
        >
          <View style={styles.cardTopRow}>
            <View style={styles.cardHeaderRow}>
              <Languages size={18} color={palette.accent} strokeWidth={2.4} />
              <Text style={[styles.sectionTitle, { color: palette.accent }]}>
                {isEn ? "APP LANGUAGE" : "JEZIK APLIKACIJE"}
              </Text>
            </View>
            <View
              style={[
                styles.chip,
                {
                  backgroundColor: palette.surfaceElevated,
                  borderColor: palette.borderStrong,
                },
              ]}
            >
              <Text style={[styles.chipText, { color: palette.textSecondary }]}>
                {language.toUpperCase()}
              </Text>
            </View>
          </View>

          <Text style={[styles.bodyText, { color: palette.textSecondary }]}>
            {isEn
              ? "Changes the language across the entire app interface and offline ERG / Kemler / TIH database. Independent of your selected country and emergency numbers."
              : "Spremeni jezik celotnega vmesnika aplikacije ter lokalne baze ERG, Kemler in TIH. Ne spreminja izbrane države ali številk za klic v sili."}
          </Text>

          <LanguageToggle language={language} onChange={setLanguage} />
        </View>

        {/* 2. Country & Offline Emergency Numbers */}
        <View
          style={[
            styles.card,
            { backgroundColor: palette.surface, borderColor: palette.border },
          ]}
        >
          <View style={styles.cardTopRow}>
            <View style={styles.cardHeaderRow}>
              <Globe size={18} color={palette.accent} strokeWidth={2.4} />
              <Text style={[styles.sectionTitle, { color: palette.accent }]}>
                {isEn
                  ? "COUNTRY & EMERGENCY NUMBERS"
                  : "DRŽAVA IN NUJNE ŠTEVILKE"}
              </Text>
            </View>
            <View
              style={[
                styles.chip,
                {
                  backgroundColor: palette.surfaceElevated,
                  borderColor: palette.borderStrong,
                },
              ]}
            >
              <Text style={[styles.chipText, { color: palette.textSecondary }]}>
                {activeCountryInfo.code}
              </Text>
            </View>
          </View>

          <Text style={[styles.bodyText, { color: palette.textSecondary }]}>
            {isEn
              ? "Determines which verified offline emergency numbers appear in the Tools tab and quick-call button (independent of SL / EN language)."
              : "Določa preverjene lokalne številke za klic v sili v zavihku Orodja in na gumbu za hiter klic (neodvisno od jezika SL / EN)."}
          </Text>

          <View
            style={styles.countryPillsRow}
            accessibilityRole="radiogroup"
            accessibilityLabel={
              isEn
                ? "Select country for emergency numbers"
                : "Izbira države za nujne številke"
            }
          >
            {COUNTRIES.map((item) => {
              const selected = item.code === country;
              const countryName = isEn ? item.nameEn : item.nameSl;
              const pillLabel =
                item.code === "US"
                  ? isEn
                    ? "US · USA"
                    : "US · ZDA"
                  : `${item.code} · ${countryName}`;
              return (
                <Pressable
                  key={item.code}
                  onPress={() => setCountry(item.code)}
                  style={[
                    styles.countryPill,
                    {
                      backgroundColor: selected
                        ? palette.accent
                        : palette.surfaceElevated,
                      borderColor: selected ? palette.accent : palette.borderStrong,
                    },
                  ]}
                  accessibilityRole="radio"
                  accessibilityState={{ selected }}
                  accessibilityLabel={
                    isEn ? `Country ${countryName}` : `Država ${countryName}`
                  }
                >
                  <Text
                    style={[
                      styles.countryPillText,
                      {
                        color: selected ? palette.accentText : palette.textPrimary,
                      },
                    ]}
                    numberOfLines={1}
                  >
                    {pillLabel}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <Text style={[styles.metaText, { color: palette.textMuted }]}>
            {isEn ? activeCountryInfo.summaryEn : activeCountryInfo.summarySl}
          </Text>
        </View>

        {/* 3. Display Theme (Night / Day High-Contrast) */}
        <View
          style={[
            styles.card,
            { backgroundColor: palette.surface, borderColor: palette.border },
          ]}
        >
          <View style={styles.cardHeaderRow}>
            {isDark ? (
              <Moon size={18} color={palette.accent} strokeWidth={2.4} />
            ) : (
              <Sun size={18} color={palette.accent} strokeWidth={2.4} />
            )}
            <Text style={[styles.sectionTitle, { color: palette.accent }]}>
              {isEn ? "DISPLAY MODE" : "NAČIN PRIKAZA"}
            </Text>
          </View>

          <Text style={[styles.bodyText, { color: palette.textSecondary }]}>
            {isEn
              ? "Switch between low-glare Night mode and high-contrast Day mode for bright outdoor visibility."
              : "Preklapljajte med temnim nočnim načinom brez bleščanja in visoko kontrastnim dnevnim načinom za uporabo na soncu."}
          </Text>

          <View style={styles.segmentedRow} accessibilityRole="radiogroup">
            <Pressable
              onPress={() => setThemeMode("dark")}
              style={[
                styles.segmentBtn,
                {
                  backgroundColor: isDark
                    ? palette.accent
                    : palette.surfaceElevated,
                  borderColor: isDark ? palette.accent : palette.borderStrong,
                },
              ]}
              accessibilityRole="radio"
              accessibilityState={{ selected: isDark }}
            >
              <Moon
                size={17}
                color={isDark ? palette.accentText : palette.textPrimary}
                strokeWidth={2.4}
              />
              <Text
                style={[
                  styles.segmentText,
                  { color: isDark ? palette.accentText : palette.textPrimary },
                ]}
              >
                {isEn ? "Night" : "Nočni način"}
              </Text>
            </Pressable>

            <Pressable
              onPress={() => setThemeMode("light")}
              style={[
                styles.segmentBtn,
                {
                  backgroundColor: !isDark
                    ? palette.accent
                    : palette.surfaceElevated,
                  borderColor: !isDark ? palette.accent : palette.borderStrong,
                },
              ]}
              accessibilityRole="radio"
              accessibilityState={{ selected: !isDark }}
            >
              <Sun
                size={17}
                color={!isDark ? palette.accentText : palette.textPrimary}
                strokeWidth={2.4}
              />
              <Text
                style={[
                  styles.segmentText,
                  { color: !isDark ? palette.accentText : palette.textPrimary },
                ]}
              >
                {isEn ? "Day" : "Dnevni način"}
              </Text>
            </Pressable>
          </View>
        </View>

        {/* 4. Keep Screen Awake on Substance Details & Zone Sketch */}
        <WalkthroughSpotlight
          targetId="settings-keep-awake"
          scrollToY={scrollSettingsToY}
          scrollOffsetTop={14}
          borderRadius={16}
          badgeLabelSl="PRIŽGAN ZASLON"
          badgeLabelEn="KEEP AWAKE"
        >
        <View
          style={[
            styles.card,
            { backgroundColor: palette.surface, borderColor: palette.border },
          ]}
        >
          <View style={styles.cardTopRow}>
            <View style={styles.cardHeaderRow}>
              <Smartphone size={18} color={palette.accent} strokeWidth={2.4} />
              <Text style={[styles.sectionTitle, { color: palette.accent }]}>
                {isEn ? "KEEP SCREEN AWAKE" : "OHRANJANJE PRIŽGANEGA ZASLONA"}
              </Text>
            </View>
            <View
              style={[
                styles.chip,
                {
                  backgroundColor: keepScreenAwake
                    ? palette.tihGreenBg
                    : palette.surfaceElevated,
                  borderColor: keepScreenAwake
                    ? palette.tihGreenBorder
                    : palette.borderStrong,
                },
              ]}
            >
              <Text
                style={[
                  styles.chipText,
                  {
                    color: keepScreenAwake
                      ? palette.tihGreenText
                      : palette.textSecondary,
                  },
                ]}
              >
                {keepScreenAwake
                  ? isEn
                    ? "ON"
                    : "VKLOPLJENO"
                  : isEn
                    ? "OFF"
                    : "IZKLOPLJENO"}
              </Text>
            </View>
          </View>

          <Text style={[styles.bodyText, { color: palette.textSecondary }]}>
            {isEn
              ? "Prevents the screen from turning off automatically while viewing substance details or the satellite zone sketch (ideal when wearing protective gloves). Normal screen sleep resumes automatically on other screens."
              : "Prepreči samodejni izklop zaslona med ogledom podrobnosti snovi ali satelitske skice con (idealno pri delu v zaščitnih rokavicah). Na začetnem zaslonu in drugje se običajno zaklepanje zaslona samodejno sprosti."}
          </Text>

          <View
            style={styles.segmentedRow}
            accessibilityRole="radiogroup"
            accessibilityLabel={
              isEn
                ? "Keep screen awake on substance and zone screens"
                : "Ohranjanje prižganega zaslona na zaslonu snovi in skici con"
            }
          >
            <Pressable
              onPress={() => setKeepScreenAwake(true)}
              style={[
                styles.segmentBtn,
                {
                  backgroundColor: keepScreenAwake
                    ? palette.accent
                    : palette.surfaceElevated,
                  borderColor: keepScreenAwake
                    ? palette.accent
                    : palette.borderStrong,
                },
              ]}
              accessibilityRole="radio"
              accessibilityState={{ selected: keepScreenAwake }}
            >
              <Text
                style={[
                  styles.segmentText,
                  {
                    color: keepScreenAwake
                      ? palette.accentText
                      : palette.textPrimary,
                  },
                ]}
              >
                {isEn ? "Keep awake" : "Ohrani prižgan"}
              </Text>
            </Pressable>

            <Pressable
              onPress={() => setKeepScreenAwake(false)}
              style={[
                styles.segmentBtn,
                {
                  backgroundColor: !keepScreenAwake
                    ? palette.accent
                    : palette.surfaceElevated,
                  borderColor: !keepScreenAwake
                    ? palette.accent
                    : palette.borderStrong,
                },
              ]}
              accessibilityRole="radio"
              accessibilityState={{ selected: !keepScreenAwake }}
            >
              <Text
                style={[
                  styles.segmentText,
                  {
                    color: !keepScreenAwake
                      ? palette.accentText
                      : palette.textPrimary,
                  },
                ]}
              >
                {isEn ? "System default" : "Privzeto (varčevanje)"}
              </Text>
            </Pressable>
          </View>
        </View>
        </WalkthroughSpotlight>

        {/* 5. App Update Channel (Stable vs Pre-releases / Tester Mode) */}
        <View
          style={[
            styles.card,
            { backgroundColor: palette.surface, borderColor: palette.border },
          ]}
        >
          <View style={styles.cardTopRow}>
            <View style={styles.cardHeaderRow}>
              <FlaskConical size={18} color={palette.accent} strokeWidth={2.4} />
              <Text style={[styles.sectionTitle, { color: palette.accent }]}>
                {isEn ? "UPDATE CHANNEL (BETA)" : "KANAL POSODOBITEV (BETA)"}
              </Text>
            </View>
            <View
              style={[
                styles.chip,
                {
                  backgroundColor: includePrereleases
                    ? palette.warningBg
                    : palette.surfaceElevated,
                  borderColor: includePrereleases
                    ? palette.warningBorder
                    : palette.borderStrong,
                },
              ]}
            >
              <Text
                style={[
                  styles.chipText,
                  {
                    color: includePrereleases
                      ? palette.warningText
                      : palette.textSecondary,
                  },
                ]}
              >
                {includePrereleases
                  ? isEn
                    ? "BETA"
                    : "BETA"
                  : isEn
                    ? "STABLE"
                    : "STABILNO"}
              </Text>
            </View>
          </View>

          <Text style={[styles.bodyText, { color: palette.textSecondary }]}>
            {isEn
              ? "Choose whether the in-app updater checks only stable full releases or also includes beta pre-releases for testing upcoming features."
              : "Izberite, ali naj preverjevalnik posodobitev ponuja le stabilne polne različice ali tudi pred-izdaje (beta) za preizkušanje novih funkcij."}
          </Text>

          <View
            style={styles.segmentedRow}
            accessibilityRole="radiogroup"
            accessibilityLabel={
              isEn ? "Update channel selection" : "Izbira kanala posodobitev"
            }
          >
            <Pressable
              onPress={() => setIncludePrereleases(false)}
              style={[
                styles.segmentBtn,
                {
                  backgroundColor: !includePrereleases
                    ? palette.accent
                    : palette.surfaceElevated,
                  borderColor: !includePrereleases
                    ? palette.accent
                    : palette.borderStrong,
                },
              ]}
              accessibilityRole="radio"
              accessibilityState={{ selected: !includePrereleases }}
            >
              <Text
                style={[
                  styles.segmentText,
                  {
                    color: !includePrereleases
                      ? palette.accentText
                      : palette.textPrimary,
                  },
                ]}
                numberOfLines={1}
              >
                {isEn ? "Stable only" : "Samo stabilne"}
              </Text>
            </Pressable>

            <Pressable
              onPress={() => setIncludePrereleases(true)}
              style={[
                styles.segmentBtn,
                {
                  backgroundColor: includePrereleases
                    ? palette.warningSolid
                    : palette.surfaceElevated,
                  borderColor: includePrereleases
                    ? palette.warningBorder
                    : palette.borderStrong,
                },
              ]}
              accessibilityRole="radio"
              accessibilityState={{ selected: includePrereleases }}
            >
              <FlaskConical
                size={15}
                color={includePrereleases ? "#FFFFFF" : palette.textPrimary}
                strokeWidth={2.4}
              />
              <Text
                style={[
                  styles.segmentText,
                  {
                    color: includePrereleases ? "#FFFFFF" : palette.textPrimary,
                  },
                ]}
                numberOfLines={1}
              >
                {isEn ? "Include Beta" : "Vključno z Beta"}
              </Text>
            </Pressable>
          </View>

          <Text style={[styles.metaText, { color: palette.textMuted }]}>
            {includePrereleases
              ? isEn
                ? "Tester mode active: the updater will notify you of beta pre-releases as well as full releases."
                : "Testni način je vklopljen: aplikacija bo obveščala o beta pred-izdajah in polnih različicah."
              : isEn
                ? "Recommended for operational field use: only verified full releases are offered."
                : "Priporočeno za operativno uporabo: na voljo so samo preverjene polne izdaje."}
          </Text>
        </View>

        {/* 5. Optional Location Permission (GPS) */}
        <View
          style={[
            styles.card,
            { backgroundColor: palette.surface, borderColor: palette.border },
          ]}
        >
          <View style={styles.cardHeaderRow}>
            <MapPin size={18} color={palette.infoBorder} strokeWidth={2.4} />
            <Text style={[styles.sectionTitle, { color: palette.infoText }]}>
              {isEn ? "LOCATION ACCESS (GPS)" : "DOSTOP DO LOKACIJE (GPS)"}
            </Text>
          </View>

          <Text style={[styles.bodyText, { color: palette.textSecondary }]}>
            {isEn
              ? "Used only to position safety zones on the satellite sketch and show your distance from the spill center. Core offline features work without GPS."
              : "Uporablja se izključno za postavitev varnostnih con na satelitski skici in izračun vaše oddaljenosti od izliva. Osnovne funkcije delujejo tudi brez GPS."}
          </Text>

          {locStatus === "granted" ? (
            <View
              style={[
                styles.statusRow,
                {
                  backgroundColor: palette.tihGreenBg,
                  borderColor: palette.tihGreenBorder,
                },
              ]}
            >
              <CheckCircle2
                size={18}
                color={palette.tihGreenText}
                strokeWidth={2.5}
              />
              <Text
                style={[styles.statusText, { color: palette.tihGreenText }]}
              >
                {isEn
                  ? "Location access is enabled."
                  : "Dostop do lokacije je omogočen."}
              </Text>
            </View>
          ) : (
            <Pressable
              onPress={handleRequestLocation}
              disabled={locBusy}
              style={({ pressed }) => [
                styles.actionBtn,
                {
                  backgroundColor: pressed
                    ? palette.surfacePressed
                    : palette.surfaceElevated,
                  borderColor: palette.infoBorder,
                  opacity: locBusy ? 0.7 : 1,
                },
              ]}
              accessibilityRole="button"
            >
              {locBusy ? (
                <ActivityIndicator size="small" color={palette.infoBorder} />
              ) : (
                <MapPin size={17} color={palette.infoBorder} strokeWidth={2.4} />
              )}
              <Text style={[styles.actionBtnText, { color: palette.textPrimary }]}>
                {locStatus === "denied"
                  ? isEn
                    ? "Try enabling location again"
                    : "Poskusi znova omogočiti lokacijo"
                  : isEn
                    ? "Allow Location Access"
                    : "Dovoli dostop do lokacije"}
              </Text>
            </Pressable>
          )}

          <View style={styles.privacyRow}>
            <ShieldCheck
              size={14}
              color={palette.tihGreenText}
              strokeWidth={2.4}
            />
            <Text style={[styles.metaText, { color: palette.textMuted, flex: 1 }]}>
              {isEn
                ? "Your location stays on your device and is never sent to external servers."
                : "Vaša lokacija ostane na napravi in se nikoli ne pošilja na zunanje strežnike."}
            </Text>
          </View>
        </View>

        {/* 6. Interactive App Walkthrough & What's New Tour */}
        <WalkthroughSpotlight
          targetId="settings-walkthrough"
          scrollToY={scrollSettingsToY}
          scrollOffsetTop={14}
          borderRadius={16}
          badgeLabelSl="VODNIK"
          badgeLabelEn="WALKTHROUGH"
        >
        <View
          style={[
            styles.card,
            { backgroundColor: palette.surface, borderColor: palette.border },
          ]}
        >
          <View style={styles.cardHeaderRow}>
            <Compass size={18} color={palette.accent} strokeWidth={2.4} />
            <Text style={[styles.sectionTitle, { color: palette.accent }]}>
              {isEn ? "INTERACTIVE WALKTHROUGH" : "INTERAKTIVNI VODNIK"}
            </Text>
          </View>

          <Text style={[styles.bodyText, { color: palette.textSecondary }]}>
            {isEn
              ? "Replay the interactive step-by-step tour of KemVodnik's features anytime, or explore what was added in the latest major update."
              : "Kadarkoli znova zaženite interaktivni vodnik po vseh funkcijah aplikacije KemVodnik ali si oglejte, kje se nahajajo novosti zadnje večje posodobitve."}
          </Text>

          <Pressable
            onPress={startFullTour}
            style={({ pressed }) => [
              styles.actionBtn,
              {
                backgroundColor: pressed
                  ? palette.surfacePressed
                  : palette.surfaceElevated,
                borderColor: palette.accent,
              },
            ]}
            accessibilityRole="button"
            accessibilityLabel={
              isEn
                ? "Start full interactive walkthrough"
                : "Začni celoten interaktivni vodnik"
            }
          >
            <Compass size={17} color={palette.accent} strokeWidth={2.4} />
            <Text style={[styles.actionBtnText, { color: palette.textPrimary }]}>
              {isEn
                ? "Start Full App Walkthrough"
                : "Začni celoten vodnik po aplikaciji"}
            </Text>
          </Pressable>

          {latestWhatsNewTour && (
            <Pressable
              onPress={() => startWhatsNewTour(latestWhatsNewTour)}
              style={({ pressed }) => [
                styles.actionBtn,
                {
                  backgroundColor: pressed
                    ? palette.surfacePressed
                    : palette.surfaceElevated,
                  borderColor: palette.infoBorder,
                },
              ]}
              accessibilityRole="button"
              accessibilityLabel={
                isEn
                  ? `Show What's New tour for v${latestWhatsNewTour.version}`
                  : `Pokaži vodnik novosti za v${latestWhatsNewTour.version}`
              }
            >
              <Sparkles size={17} color={palette.infoBorder} strokeWidth={2.4} />
              <Text style={[styles.actionBtnText, { color: palette.textPrimary }]}>
                {isEn
                  ? `Show What's New (v${latestWhatsNewTour.version})`
                  : `Pokaži novosti (v${latestWhatsNewTour.version})`}
              </Text>
            </Pressable>
          )}
        </View>
        </WalkthroughSpotlight>
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  content: {
    padding: 14,
    gap: 12,
    paddingBottom: 36,
  },
  card: {
    borderRadius: 14,
    borderWidth: 1.5,
    padding: 14,
    gap: 10,
  },
  cardTopRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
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
  chip: {
    borderRadius: 8,
    borderWidth: 1,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  chipText: {
    fontSize: 12,
    fontWeight: "800",
  },
  bodyText: {
    fontSize: 13,
    fontWeight: "500",
    lineHeight: 19,
  },
  metaText: {
    fontSize: 12,
    fontWeight: "600",
    lineHeight: 17,
  },
  countryPillsRow: {
    flexDirection: "row",
    gap: 8,
  },
  countryPill: {
    flex: 1,
    minHeight: 46,
    borderRadius: 10,
    borderWidth: 1.5,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 8,
  },
  countryPillText: {
    fontSize: 12,
    fontWeight: "900",
    textAlign: "center",
  },
  segmentedRow: {
    flexDirection: "row",
    gap: 8,
  },
  segmentBtn: {
    flex: 1,
    minHeight: 48,
    borderRadius: 10,
    borderWidth: 1.5,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
    paddingHorizontal: 10,
  },
  segmentText: {
    fontSize: 13,
    fontWeight: "900",
  },
  statusRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    borderRadius: 10,
    borderWidth: 1.5,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  statusText: {
    flex: 1,
    fontSize: 13,
    fontWeight: "800",
  },
  actionBtn: {
    minHeight: 48,
    borderRadius: 10,
    borderWidth: 1.5,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingHorizontal: 14,
  },
  actionBtnText: {
    fontSize: 14,
    fontWeight: "800",
  },
  privacyRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 6,
  },
});
