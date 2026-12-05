import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import * as Location from "expo-location";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  CheckCircle2,
  ChevronRight,
  Globe,
  MapPin,
  ShieldCheck,
} from "lucide-react-native";
import {
  COUNTRIES,
  CountryCode,
  DEFAULT_COUNTRY,
} from "../data/referenceData";
import {
  checkLocationPermissionStatus,
  LocationPermissionState,
  requestOptionalLocationPermission,
} from "../preferences/preferencesStorage";
import { useTheme } from "../theme/ThemeContext";

// eslint-disable-next-line @typescript-eslint/no-require-imports
const APP_LOGO = require("../../assets/splash-icon.png");

interface OnboardingScreenProps {
  initialCountry?: CountryCode;
  onComplete: (confirmedCountry: CountryCode) => Promise<void> | void;
}

/**
 * First-launch onboarding:
 * 1. Explicit country confirmation (Slovenia pre-selected as default) for offline emergency numbers.
 * 2. Optional foreground location permission explanation & request (used solely for the GPS safety zone map).
 *    Denying or skipping location never blocks core offline usage.
 */
export function OnboardingScreen({
  initialCountry = DEFAULT_COUNTRY,
  onComplete,
}: OnboardingScreenProps) {
  const { palette } = useTheme();
  const [selectedCountry, setSelectedCountry] = useState<CountryCode>(initialCountry);
  const [locStatus, setLocStatus] = useState<LocationPermissionState>("undetermined");
  const [locBusy, setLocBusy] = useState(false);
  const [submitting, setSubmitting] = useState(false);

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

  const handleConfirm = async () => {
    if (submitting) return;
    setSubmitting(true);
    try {
      await onComplete(selectedCountry);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SafeAreaView
      style={[styles.safeRoot, { backgroundColor: palette.background }]}
      edges={["top", "bottom"]}
    >
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Brand Header */}
        <View style={styles.header}>
          <Image source={APP_LOGO} style={styles.logo} resizeMode="contain" />
          <Text style={[styles.title, { color: palette.textPrimary }]}>
            Dobrodošli v KemVodnik
          </Text>
          <Text style={[styles.subtitle, { color: palette.textSecondary }]}>
            Pred prvo uporabo potrdite državo za nujne številke in po želji
            omogočite dostop do lokacije.
          </Text>
        </View>

        {/* STEP 1: Country Selection (Default: Slovenia) */}
        <View
          style={[
            styles.card,
            { backgroundColor: palette.surface, borderColor: palette.borderStrong },
          ]}
        >
          <View style={styles.cardTitleRow}>
            <Globe size={18} color={palette.accent} strokeWidth={2.4} />
            <Text style={[styles.cardTitle, { color: palette.accent }]}>
              1. IZBIRA DRŽAVE (NUJNE ŠTEVILKE)
            </Text>
          </View>

          <Text style={[styles.cardDesc, { color: palette.textSecondary }]}>
            Izbira države določa lokalne telefonske številke za klic v sili
            (deluje popolnoma brez interneta). Jezik vsebine ERG (SL / EN) je
            neodvisen od države.
          </Text>

          <View style={styles.countryList} accessibilityRole="radiogroup">
            {COUNTRIES.map((item) => {
              const selected = item.code === selectedCountry;
              return (
                <Pressable
                  key={item.code}
                  onPress={() => setSelectedCountry(item.code)}
                  style={[
                    styles.countryOption,
                    {
                      backgroundColor: selected
                        ? palette.surfaceElevated
                        : palette.background,
                      borderColor: selected ? palette.accent : palette.border,
                    },
                  ]}
                  accessibilityRole="radio"
                  accessibilityState={{ selected }}
                  accessibilityLabel={`${item.nameSl}${item.code === DEFAULT_COUNTRY ? " (privzeto)" : ""}`}
                >
                  <View style={styles.countryTopRow}>
                    <View
                      style={[
                        styles.codeBadge,
                        {
                          backgroundColor: selected
                            ? palette.accent
                            : palette.surfaceElevated,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.codeBadgeText,
                          {
                            color: selected
                              ? palette.accentText
                              : palette.textPrimary,
                          },
                        ]}
                      >
                        {item.flagLabel}
                      </Text>
                    </View>
                    <View style={styles.countryNameWrap}>
                      <View style={styles.countryTitleInline}>
                        <Text
                          style={[
                            styles.countryName,
                            { color: palette.textPrimary },
                          ]}
                        >
                          {item.nameSl}
                        </Text>
                        {item.code === DEFAULT_COUNTRY && (
                          <View
                            style={[
                              styles.defaultTag,
                              {
                                backgroundColor: palette.tihGreenBg,
                                borderColor: palette.tihGreenBorder,
                              },
                            ]}
                          >
                            <Text
                              style={[
                                styles.defaultTagText,
                                { color: palette.tihGreenText },
                              ]}
                            >
                              Privzeto
                            </Text>
                          </View>
                        )}
                      </View>
                      <Text
                        style={[
                          styles.countrySummary,
                          { color: palette.textMuted },
                        ]}
                      >
                        {item.summarySl}
                      </Text>
                    </View>
                    {selected && (
                      <CheckCircle2
                        size={20}
                        color={palette.accent}
                        strokeWidth={2.5}
                      />
                    )}
                  </View>
                </Pressable>
              );
            })}
          </View>

          <Text style={[styles.helperNote, { color: palette.textMuted }]}>
            Državo lahko kadarkoli spremenite v zavihku Orodja → Nujne št. ali
            na zaslonu O aplikaciji.
          </Text>
        </View>

        {/* STEP 2: Optional Foreground Location Permission */}
        <View
          style={[
            styles.card,
            { backgroundColor: palette.surface, borderColor: palette.borderStrong },
          ]}
        >
          <View style={styles.cardTitleRow}>
            <MapPin size={18} color={palette.infoBorder} strokeWidth={2.4} />
            <Text style={[styles.cardTitle, { color: palette.infoText }]}>
              2. DOSTOP DO LOKACIJE (NEOBVEZNO)
            </Text>
          </View>

          <Text style={[styles.cardDesc, { color: palette.textSecondary }]}>
            Lokacija (GPS) se uporablja izključno za samodejno skiciranje
            rdeče, rumene, zelene in evakuacijske cone okoli mesta intervencije
            ter izračun vaše oddaljenosti od izliva.
          </Text>

          <View
            style={[
              styles.privacyNote,
              {
                backgroundColor: palette.surfaceElevated,
                borderColor: palette.border,
              },
            ]}
          >
            <ShieldCheck
              size={16}
              color={palette.tihGreenText}
              strokeWidth={2.4}
            />
            <Text style={[styles.privacyText, { color: palette.textSecondary }]}>
              Aplikacija ne zahteva dostopa do stikov, telefona ali kamere in ne
              pošilja vaše lokacije na strežnike.
            </Text>
          </View>

          {locStatus === "granted" ? (
            <View
              style={[
                styles.permissionResultBox,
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
                style={[
                  styles.permissionResultText,
                  { color: palette.tihGreenText },
                ]}
              >
                Dostop do lokacije je omogočen.
              </Text>
            </View>
          ) : (
            <>
              <Pressable
                onPress={handleRequestLocation}
                disabled={locBusy}
                style={({ pressed }) => [
                  styles.locationBtn,
                  {
                    backgroundColor: pressed
                      ? palette.surfacePressed
                      : palette.surfaceElevated,
                    borderColor: palette.infoBorder,
                    opacity: locBusy ? 0.7 : 1,
                  },
                ]}
                accessibilityRole="button"
                accessibilityLabel="Dovoli dostop do lokacije"
              >
                {locBusy ? (
                  <ActivityIndicator size="small" color={palette.infoBorder} />
                ) : (
                  <MapPin size={18} color={palette.infoBorder} strokeWidth={2.4} />
                )}
                <Text
                  style={[styles.locationBtnText, { color: palette.textPrimary }]}
                >
                  {locStatus === "denied"
                    ? "Poskusi znova dovoliti lokacijo"
                    : "Dovoli dostop do lokacije"}
                </Text>
              </Pressable>

              {locStatus === "denied" && (
                <View
                  style={[
                    styles.permissionResultBox,
                    {
                      backgroundColor: palette.warningBg,
                      borderColor: palette.warningBorder,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.permissionDeniedText,
                      { color: palette.warningText },
                    ]}
                  >
                    Dostop do lokacije je zavrnjen. Osnovna uporaba (iskanje
                    snovi, ERG vodniki, nujne številke in ročna skica con)
                    deluje normalno brez GPS.
                  </Text>
                </View>
              )}
            </>
          )}
        </View>

        {/* Primary Confirm CTA */}
        <Pressable
          onPress={handleConfirm}
          disabled={submitting}
          style={({ pressed }) => [
            styles.confirmBtn,
            {
              backgroundColor: palette.accent,
              opacity: submitting ? 0.7 : pressed ? 0.85 : 1,
            },
          ]}
          accessibilityRole="button"
          accessibilityLabel="Potrdi nastavitve in začni z uporabo"
        >
          <Text style={[styles.confirmBtnText, { color: palette.accentText }]}>
            Potrdi in začni z uporabo
          </Text>
          <ChevronRight size={20} color={palette.accentText} strokeWidth={2.8} />
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeRoot: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
    gap: 14,
    paddingBottom: 32,
  },
  header: {
    alignItems: "center",
    gap: 6,
    paddingVertical: 6,
  },
  logo: {
    width: 82,
    height: 82,
    marginBottom: 4,
  },
  title: {
    fontSize: 24,
    fontWeight: "900",
    textAlign: "center",
    letterSpacing: 0.3,
  },
  subtitle: {
    fontSize: 14,
    fontWeight: "500",
    lineHeight: 20,
    textAlign: "center",
    paddingHorizontal: 8,
  },
  card: {
    borderRadius: 14,
    borderWidth: 1.5,
    padding: 14,
    gap: 10,
  },
  cardTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  cardTitle: {
    fontSize: 12,
    fontWeight: "900",
    letterSpacing: 0.7,
    flex: 1,
  },
  cardDesc: {
    fontSize: 13,
    fontWeight: "500",
    lineHeight: 19,
  },
  countryList: {
    gap: 8,
  },
  countryOption: {
    borderRadius: 12,
    borderWidth: 2,
    padding: 12,
    minHeight: 56,
  },
  countryTopRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  codeBadge: {
    width: 40,
    height: 40,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  codeBadgeText: {
    fontSize: 14,
    fontWeight: "900",
    letterSpacing: 0.6,
  },
  countryNameWrap: {
    flex: 1,
    gap: 2,
  },
  countryTitleInline: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    flexWrap: "wrap",
  },
  countryName: {
    fontSize: 15,
    fontWeight: "800",
  },
  defaultTag: {
    borderRadius: 6,
    borderWidth: 1,
    paddingHorizontal: 6,
    paddingVertical: 1,
  },
  defaultTagText: {
    fontSize: 10,
    fontWeight: "900",
  },
  countrySummary: {
    fontSize: 11,
    fontWeight: "600",
    lineHeight: 15,
  },
  helperNote: {
    fontSize: 11,
    fontWeight: "600",
    lineHeight: 16,
  },
  privacyNote: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
    borderRadius: 10,
    borderWidth: 1,
    padding: 10,
  },
  privacyText: {
    flex: 1,
    fontSize: 12,
    fontWeight: "600",
    lineHeight: 17,
  },
  locationBtn: {
    minHeight: 48,
    borderRadius: 12,
    borderWidth: 1.5,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingHorizontal: 14,
  },
  locationBtnText: {
    fontSize: 14,
    fontWeight: "800",
  },
  permissionResultBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    borderRadius: 10,
    borderWidth: 1.5,
    padding: 10,
  },
  permissionResultText: {
    flex: 1,
    fontSize: 13,
    fontWeight: "800",
  },
  permissionDeniedText: {
    flex: 1,
    fontSize: 12,
    fontWeight: "700",
    lineHeight: 17,
  },
  confirmBtn: {
    minHeight: 54,
    borderRadius: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingHorizontal: 18,
    marginTop: 4,
  },
  confirmBtnText: {
    fontSize: 16,
    fontWeight: "900",
    letterSpacing: 0.3,
  },
});
