import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import {
  Delete,
  Hash,
  PhoneCall,
  RotateCcw,
  Search,
  ShieldAlert,
  X as XIcon,
} from "lucide-react-native";
import { ADR_CLASSES, AdrDiamond } from "../../src/components/AdrPlacardBadge";
import { HazardBadge } from "../../src/components/HazardBadge";
import { WalkthroughSpotlight } from "../../src/components/WalkthroughSpotlight";
import {
  COUNTRIES,
  KEMLER_DIGITS,
  TUNNEL_CODE_MEANINGS,
  TUNNEL_CODE_MEANINGS_EN,
  decodeKemlerDigits,
  getCountryInfo,
  getEmergencyContacts,
} from "../../src/data/referenceData";
import { searchKemlerCodes } from "../../src/db/queries";
import { useAppPreferences } from "../../src/preferences/AppPreferencesContext";
import { useTheme } from "../../src/theme/ThemeContext";
import { KemlerCode, hasKemlerWaterX, pickLocalized } from "../../src/types/models";
import { useWalkthrough } from "../../src/walkthrough/WalkthroughContext";

type ToolsTab = "kemler" | "adr" | "contacts";

const KEYPAD_KEYS = ["X", "1", "2", "3", "4", "5", "6", "7", "8", "9", "0"] as const;

export default function ToolsScreen() {
  const { palette } = useTheme();
  const { country, setCountry, language } = useAppPreferences();
  const {
    isActive: tourActive,
    requestedToolsTab,
    demoCommand,
    notifyAction,
  } = useWalkthrough();
  const isEn = language === "en";
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);

  const scrollToolsToY = useCallback((y: number) => {
    scrollRef.current?.scrollTo({ y: Math.max(0, y), animated: true });
  }, []);
  const [activeTab, setActiveTab] = useState<ToolsTab>("kemler");
  const activeCountryInfo = getCountryInfo(country);
  const emergencyContacts = getEmergencyContacts(country);

  // Kemler Decoder state
  const [kemlerInput, setKemlerInput] = useState("");
  const [kemlerList, setKemlerList] = useState<KemlerCode[]>([]);
  const [selectedDigit, setSelectedDigit] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    searchKemlerCodes(kemlerInput)
      .then((rows) => {
        if (!cancelled) setKemlerList(rows);
      })
      .catch(() => {
        if (!cancelled) setKemlerList([]);
      });
    return () => {
      cancelled = true;
    };
  }, [kemlerInput]);

  const cleanCode = kemlerInput.trim().toUpperCase();
  const exactKemler = kemlerList.find((k) => k.code.toUpperCase() === cleanCode) ?? null;
  const digitBreakdown = cleanCode.length > 0 ? decodeKemlerDigits(cleanCode, language) : [];
  const selectedDigitInfo = selectedDigit
    ? KEMLER_DIGITS.find((d) => d.symbol === selectedDigit) ?? null
    : null;
  const tunnelCodeEntries = Object.entries(
    isEn ? TUNNEL_CODE_MEANINGS_EN : TUNNEL_CODE_MEANINGS
  );

  useEffect(() => {
    if (!requestedToolsTab) return;
    setActiveTab(requestedToolsTab.tab);
  }, [requestedToolsTab]);

  useEffect(() => {
    if (demoCommand?.command === "fill-kemler-x33") {
      setActiveTab("kemler");
      setKemlerInput("X33");
      setSelectedDigit("X");
    }
  }, [demoCommand]);

  const handlePadPress = (key: string) => {
    notifyAction("kemler-key-pressed");
    setSelectedDigit(key);
    if (key === "X") {
      if (cleanCode.startsWith("X")) {
        setKemlerInput(cleanCode.slice(1));
      } else {
        setKemlerInput(`X${cleanCode}`.slice(0, 4));
      }
      return;
    }
    if (cleanCode.length < 4) {
      setKemlerInput(`${cleanCode}${key}`);
    }
  };

  const handleBackspace = () => {
    setKemlerInput((prev) => prev.slice(0, -1));
  };

  const handleClearKemler = () => {
    setKemlerInput("");
    setSelectedDigit(null);
  };

  const handleDial = (dialNumber: string) => {
    Linking.openURL(`tel:${dialNumber}`).catch(() => {});
  };

  return (
    <View style={[styles.root, { backgroundColor: palette.background }]}>
      {/* Top 3-Section Tool Switcher */}
      <View
        style={[
          styles.switcherWrap,
          { backgroundColor: palette.tabBarBg, borderBottomColor: palette.border },
        ]}
      >
        <View
          style={[
            styles.switcher,
            { backgroundColor: palette.surface, borderColor: palette.borderStrong },
          ]}
        >
          {(
            [
              { key: "kemler", label: "Kemler (HIN)", icon: Hash },
              {
                key: "adr",
                label: isEn ? "ADR Placards" : "ADR Nalepke",
                icon: ShieldAlert,
              },
              {
                key: "contacts",
                label: isEn ? "Emergency" : "Nujne št.",
                icon: PhoneCall,
              },
            ] as const
          ).map((t) => {
            const active = activeTab === t.key;
            const Icon = t.icon;
            return (
              <Pressable
                key={t.key}
                onPress={() => setActiveTab(t.key)}
                style={[
                  styles.switchBtn,
                  {
                    backgroundColor: active
                      ? t.key === "contacts"
                        ? palette.dangerSolid
                        : palette.accent
                      : "transparent",
                  },
                ]}
                accessibilityRole="tab"
                accessibilityState={{ selected: active }}
              >
                <Icon
                  size={16}
                  color={
                    active
                      ? t.key === "contacts"
                        ? "#FFFFFF"
                        : palette.accentText
                      : palette.textSecondary
                  }
                  strokeWidth={2.5}
                />
                <Text
                  style={[
                    styles.switchText,
                    {
                      color: active
                        ? t.key === "contacts"
                          ? "#FFFFFF"
                          : palette.accentText
                        : palette.textSecondary,
                    },
                  ]}
                  numberOfLines={1}
                >
                  {t.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      <ScrollView
        ref={scrollRef}
        contentContainerStyle={[
          styles.scrollContent,
          tourActive && { paddingBottom: 260 },
        ]}
        keyboardShouldPersistTaps="handled"
      >
        {/* ================================================================
            TOOL 1: INTERACTIVE KEMLER / HIN DECODER
           ================================================================ */}
        {activeTab === "kemler" && (
          <View style={styles.sectionStack}>
            <WalkthroughSpotlight
              targetId="tools-kemler"
              scrollToY={scrollToolsToY}
              scrollOffsetTop={12}
              borderRadius={16}
              badgeLabelSl="KEMLER TIPKOVNICA"
              badgeLabelEn="KEMLER KEYPAD"
              style={{ gap: 12 }}
            >
            {/* Orange Top-Half Kemler Input Box */}
            <View
              style={[
                styles.kemlerInputBar,
                {
                  backgroundColor: palette.surface,
                  borderColor: palette.borderStrong,
                },
              ]}
            >
              <Search size={20} color={palette.textMuted} strokeWidth={2.4} />
              <TextInput
                value={kemlerInput}
                onChangeText={(raw) => setKemlerInput(raw.toUpperCase())}
                placeholder={
                  isEn
                    ? "Enter Kemler code (e.g. 33, X88) or keyword..."
                    : "Vnesite Kemler kodo (npr. 33, X88) ali ključno besedo..."
                }
                placeholderTextColor={palette.textMuted}
                autoCapitalize="characters"
                autoCorrect={false}
                style={[styles.kemlerTextInput, { color: palette.textPrimary }]}
              />
              {kemlerInput.length > 0 && (
                <Pressable
                  onPress={handleClearKemler}
                  style={[
                    styles.iconBtn,
                    { backgroundColor: palette.surfaceElevated },
                  ]}
                  accessibilityRole="button"
                  accessibilityLabel={isEn ? "Clear Kemler code" : "Počisti Kemler kodo"}
                >
                  <XIcon size={18} color={palette.textPrimary} strokeWidth={2.5} />
                </Pressable>
              )}
            </View>

            {/* Glove-Friendly Digit Pad (X, 2-9, 0, Backspace, Clear) */}
            <View style={styles.padGrid}>
              {KEYPAD_KEYS.map((key) => {
                const isX = key === "X";
                const isActiveX = isX && cleanCode.startsWith("X");
                return (
                  <Pressable
                    key={key}
                    onPress={() => handlePadPress(key)}
                    style={({ pressed }) => [
                      styles.padKey,
                      {
                        backgroundColor: isActiveX
                          ? palette.dangerSolid
                          : isX
                            ? palette.dangerBg
                            : pressed
                              ? palette.surfacePressed
                              : palette.adrOrange,
                        borderColor: isX
                          ? palette.dangerBorder
                          : palette.adrPlateBorder,
                      },
                    ]}
                    accessibilityRole="button"
                    accessibilityLabel={isEn ? `Digit ${key}` : `Števka ${key}`}
                  >
                    <Text
                      style={[
                        styles.padKeyText,
                        {
                          color: isActiveX
                            ? "#FFFFFF"
                            : isX
                              ? palette.dangerText
                              : palette.adrPlateText,
                        },
                      ]}
                    >
                      {key}
                    </Text>
                  </Pressable>
                );
              })}

              <Pressable
                onPress={handleBackspace}
                style={({ pressed }) => [
                  styles.padKey,
                  {
                    backgroundColor: pressed
                      ? palette.surfacePressed
                      : palette.surfaceElevated,
                    borderColor: palette.borderStrong,
                  },
                ]}
                accessibilityRole="button"
                accessibilityLabel={isEn ? "Delete last character" : "Izbriši zadnji znak"}
              >
                <Delete size={22} color={palette.textPrimary} strokeWidth={2.4} />
              </Pressable>

              {kemlerInput.length > 0 && (
                <Pressable
                  onPress={handleClearKemler}
                  style={({ pressed }) => [
                    styles.padClearBtn,
                    {
                      backgroundColor: pressed
                        ? palette.surfacePressed
                        : palette.surfaceElevated,
                      borderColor: palette.borderStrong,
                    },
                  ]}
                  accessibilityRole="button"
                  accessibilityLabel={isEn ? "Clear" : "Počisti"}
                >
                  <RotateCcw size={18} color={palette.textPrimary} strokeWidth={2.4} />
                  <Text style={[styles.padActionText, { color: palette.textPrimary }]}>
                    {isEn ? "Clear input" : "Počisti vnos"}
                  </Text>
                </Pressable>
              )}
            </View>
            </WalkthroughSpotlight>

            {/* Exact Match + Live Digit Breakdown */}
            {exactKemler && (
              <View
                style={[
                  styles.exactCard,
                  {
                    backgroundColor: palette.surface,
                    borderColor:
                      exactKemler.reacts_with_water === 1
                        ? palette.dangerBorder
                        : palette.accent,
                  },
                ]}
              >
                <View style={styles.exactHeader}>
                  <View
                    style={[
                      styles.codeChip,
                      {
                        backgroundColor: palette.adrOrange,
                        borderColor: palette.adrPlateBorder,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.codeChipText,
                        {
                          color: hasKemlerWaterX(exactKemler.code)
                            ? "#7F0000"
                            : palette.adrPlateText,
                        },
                      ]}
                    >
                      {exactKemler.code}
                    </Text>
                  </View>
                  <Text style={[styles.exactDesc, { color: palette.textPrimary }]}>
                    {pickLocalized(
                      exactKemler.description_sl,
                      exactKemler.description_en,
                      language
                    )}
                  </Text>
                </View>

                {exactKemler.reacts_with_water === 1 && (
                  <HazardBadge
                    variant="water"
                    labelOverride={
                      hasKemlerWaterX(exactKemler.code)
                        ? isEn
                          ? "DANGEROUS REACTION WITH WATER! (X Prefix)"
                          : "NEVARNA REAKCIJA Z VODO! (Predpona X)"
                        : isEn
                          ? "REACTS WITH WATER! (Emits flammable/toxic gases)"
                          : "REAGIRA Z VODO! (Sprošča vnetljive/strupene pline)"
                    }
                  />
                )}
              </View>
            )}

            {/* Breakdown by individual digits */}
            {digitBreakdown.length > 0 && (
              <View
                style={[
                  styles.infoCard,
                  { backgroundColor: palette.surface, borderColor: palette.border },
                ]}
              >
                <Text style={[styles.cardSectionTitle, { color: palette.accent }]}>
                  {isEn
                    ? `DIGIT-BY-DIGIT BREAKDOWN (${cleanCode})`
                    : `RAZLAGA POSAMEZNIH ŠTEVK (${cleanCode})`}
                </Text>
                {digitBreakdown.map((part, idx) => (
                  <View key={`${part.symbol}-${idx}`} style={styles.breakdownRow}>
                    <View
                      style={[
                        styles.smallDigitBadge,
                        {
                          backgroundColor: part.isDanger
                            ? palette.dangerSolid
                            : palette.surfaceElevated,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.smallDigitText,
                          {
                            color: part.isDanger
                              ? "#FFFFFF"
                              : palette.textPrimary,
                          },
                        ]}
                      >
                        {part.symbol}
                      </Text>
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.roleLabel, { color: palette.textMuted }]}>
                        {part.role}
                      </Text>
                      <Text
                        style={[styles.meaningText, { color: palette.textPrimary }]}
                      >
                        {part.meaningSl}
                      </Text>
                    </View>
                  </View>
                ))}
              </View>
            )}

            {/* Single-Digit Quick Hint when tapped */}
            {selectedDigitInfo && cleanCode.length === 1 && (
              <View
                style={[
                  styles.infoCard,
                  {
                    backgroundColor: selectedDigitInfo.isDanger
                      ? palette.dangerBg
                      : palette.infoBg,
                    borderColor: selectedDigitInfo.isDanger
                      ? palette.dangerBorder
                      : palette.infoBorder,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.cardSectionTitle,
                    {
                      color: selectedDigitInfo.isDanger
                        ? palette.dangerText
                        : palette.infoText,
                    },
                  ]}
                >
                  {isEn
                    ? `DIGIT ${selectedDigitInfo.symbol} – ${selectedDigitInfo.shortLabelEn}`
                    : `ŠTEVKA ${selectedDigitInfo.symbol} – ${selectedDigitInfo.shortLabel}`}
                </Text>
                <Text style={[styles.meaningText, { color: palette.textPrimary }]}>
                  {isEn ? selectedDigitInfo.meaningEn : selectedDigitInfo.meaningSl}
                </Text>
              </View>
            )}

            {/* Reference Legend of All Digits (when search is empty) */}
            {cleanCode.length === 0 && (
              <View
                style={[
                  styles.infoCard,
                  { backgroundColor: palette.surface, borderColor: palette.border },
                ]}
              >
                <Text style={[styles.cardSectionTitle, { color: palette.accent }]}>
                  {isEn
                    ? "MEANING OF INDIVIDUAL DIGITS (ADR 5.3.2.3)"
                    : "POMEN POSAMEZNIH ŠTEVK (ADR 5.3.2.3)"}
                </Text>
                {KEMLER_DIGITS.map((d) => (
                  <View key={d.symbol} style={styles.breakdownRow}>
                    <View
                      style={[
                        styles.smallDigitBadge,
                        {
                          backgroundColor: d.isDanger
                            ? palette.dangerSolid
                            : palette.adrOrange,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.smallDigitText,
                          {
                            color: d.isDanger ? "#FFFFFF" : palette.adrPlateText,
                          },
                        ]}
                      >
                        {d.symbol}
                      </Text>
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text
                        style={[styles.meaningText, { color: palette.textPrimary }]}
                      >
                        {isEn ? d.meaningEn : d.meaningSl}
                      </Text>
                    </View>
                  </View>
                ))}
              </View>
            )}

            {/* Matching Kemler Table List from SQLite (all 98 codes) */}
            <Text style={[styles.listTitle, { color: palette.textSecondary }]}>
              {isEn
                ? `KEMLER CODE LIST (${kemlerList.length})`
                : `SEZNAM KEMLERJEVIH KOD (${kemlerList.length})`}
            </Text>
            {kemlerList.map((k) => {
              const isWater = k.reacts_with_water === 1;
              return (
                <Pressable
                  key={k.code}
                  onPress={() => setKemlerInput(k.code)}
                  style={({ pressed }) => [
                    styles.kemlerRowCard,
                    {
                      backgroundColor: pressed
                        ? palette.surfacePressed
                        : palette.surface,
                      borderColor: isWater ? palette.dangerBorder : palette.border,
                    },
                  ]}
                >
                  <View
                    style={[
                      styles.rowCodeBox,
                      {
                        backgroundColor: palette.adrOrange,
                        borderColor: palette.adrPlateBorder,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.rowCodeText,
                        {
                          color: hasKemlerWaterX(k.code)
                            ? "#7F0000"
                            : palette.adrPlateText,
                        },
                      ]}
                    >
                      {k.code}
                    </Text>
                  </View>
                  <View style={styles.rowDescWrap}>
                    <Text
                      style={[styles.rowDescText, { color: palette.textPrimary }]}
                    >
                      {pickLocalized(k.description_sl, k.description_en, language)}
                    </Text>
                    {isWater && (
                      <HazardBadge
                        variant="water"
                        compact
                        labelOverride={
                          hasKemlerWaterX(k.code)
                            ? isEn
                              ? "X NO WATER"
                              : "X PREPOVED VODE"
                            : isEn
                              ? "REACTS WITH WATER"
                              : "REAGIRA Z VODO"
                        }
                      />
                    )}
                  </View>
                </Pressable>
              );
            })}
          </View>
        )}

        {/* ================================================================
            TOOL 2: ADR RAZREDI IN NALEPKE NEVARNOSTI (1–9) + PREDORSKE KODE
           ================================================================ */}
        {activeTab === "adr" && (
          <View style={styles.sectionStack}>
            <Text style={[styles.listTitle, { color: palette.textSecondary }]}>
              {isEn
                ? "ADR HAZARD CLASSES & PLACARDS (1–9)"
                : "ADR RAZREDI IN NALEPKE NEVARNOSTI (1–9)"}
            </Text>

            {ADR_CLASSES.map((cls) => (
              <View
                key={cls.code}
                style={[
                  styles.adrCard,
                  { backgroundColor: palette.surface, borderColor: palette.border },
                ]}
              >
                <AdrDiamond label={cls.code} size={64} />
                <View style={styles.adrBody}>
                  <Text style={[styles.adrTitle, { color: palette.textPrimary }]}>
                    {isEn ? cls.titleEn : cls.titleSl}
                  </Text>
                  <Text style={[styles.adrDesc, { color: palette.textSecondary }]}>
                    {isEn ? cls.descriptionEn : cls.descriptionSl}
                  </Text>
                </View>
              </View>
            ))}

            {/* Tunnel Restriction Codes Quick Reference */}
            <View
              style={[
                styles.infoCard,
                { backgroundColor: palette.surface, borderColor: palette.borderStrong },
              ]}
            >
              <Text style={[styles.cardSectionTitle, { color: palette.accent }]}>
                {isEn
                  ? "TUNNEL RESTRICTION CODES (ADR 8.6.4)"
                  : "PREDORSKE OMEJITVENE KODE (ADR 8.6.4)"}
              </Text>
              {tunnelCodeEntries.map(([code, desc]) => (
                <View key={code} style={styles.tunnelRow}>
                  <View
                    style={[
                      styles.tunnelPill,
                      {
                        backgroundColor: palette.surfaceElevated,
                        borderColor: palette.borderStrong,
                      },
                    ]}
                  >
                    <Text style={[styles.tunnelPillText, { color: palette.accent }]}>
                      {code}
                    </Text>
                  </View>
                  <Text style={[styles.tunnelDesc, { color: palette.textPrimary }]}>
                    {desc}
                  </Text>
                </View>
              ))}
            </View>
          </View>
        )}

        {/* ================================================================
            TOOL 3: EMERGENCY NUMBERS (BY SELECTED COUNTRY – QUICK DIAL)
           ================================================================ */}
        {activeTab === "contacts" && (
          <WalkthroughSpotlight
            targetId="tools-contacts"
            scrollToY={scrollToolsToY}
            scrollOffsetTop={12}
            borderRadius={16}
            badgeLabelSl="NUJNE ŠTEVILKE"
            badgeLabelEn="EMERGENCY"
          >
          <View style={styles.sectionStack}>
            <Text style={[styles.listTitle, { color: palette.textSecondary }]}>
              {isEn
                ? `EMERGENCY PHONE NUMBERS – ${activeCountryInfo.nameEn.toUpperCase()}`
                : `NUJNE TELEFONSKE ŠTEVILKE – ${activeCountryInfo.nameSl.toUpperCase()}`}
            </Text>
            <Text style={[styles.contactsHint, { color: palette.textMuted }]}>
              {isEn
                ? "Tap any card for an immediate field call (works fully offline)."
                : "Tapnite kartico za takojšen klic neposredno s terena (deluje brez povezave)."}
            </Text>

            {/* Glove-friendly Country Switcher */}
            <View
              style={[
                styles.countrySwitchBar,
                {
                  backgroundColor: palette.surface,
                  borderColor: palette.borderStrong,
                },
              ]}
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
                      styles.countrySwitchBtn,
                      {
                        backgroundColor: selected ? palette.accent : "transparent",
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
                        styles.countrySwitchText,
                        {
                          color: selected
                            ? palette.accentText
                            : palette.textSecondary,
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

            {emergencyContacts.map((contact) => {
              const isCritical = contact.priority === "critical";
              const isMedical = contact.priority === "medical";
              const borderColor = isCritical
                ? palette.dangerBorder
                : isMedical
                  ? palette.warningBorder
                  : palette.borderStrong;
              const badgeBg = isCritical
                ? palette.dangerSolid
                : isMedical
                  ? palette.warningSolid
                  : palette.accent;
              const contactName = isEn ? contact.nameEn : contact.nameSl;
              const contactDesc = isEn
                ? contact.descriptionEn
                : contact.descriptionSl;

              return (
                <Pressable
                  key={contact.id}
                  onPress={() => handleDial(contact.dialNumber)}
                  style={({ pressed }) => [
                    styles.contactCard,
                    {
                      backgroundColor: pressed
                        ? palette.surfacePressed
                        : palette.surface,
                      borderColor,
                    },
                  ]}
                  accessibilityRole="button"
                  accessibilityLabel={
                    isEn
                      ? `Call ${contactName}, number ${contact.number}`
                      : `Pokliči ${contactName}, številka ${contact.number}`
                  }
                >
                  <View style={styles.contactTop}>
                    <View style={[styles.phoneBadge, { backgroundColor: badgeBg }]}>
                      <PhoneCall size={20} color="#FFFFFF" strokeWidth={2.5} />
                      <Text style={styles.phoneNumber}>{contact.number}</Text>
                    </View>
                    <Text style={[styles.tapCallLabel, { color: palette.textMuted }]}>
                      {isEn ? "CALL →" : "KLIČI →"}
                    </Text>
                  </View>
                  <Text style={[styles.contactName, { color: palette.textPrimary }]}>
                    {contactName}
                  </Text>
                  <Text
                    style={[styles.contactDesc, { color: palette.textSecondary }]}
                  >
                    {contactDesc}
                  </Text>
                </Pressable>
              );
            })}
          </View>
          </WalkthroughSpotlight>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  switcherWrap: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderBottomWidth: 1,
  },
  switcher: {
    flexDirection: "row",
    borderRadius: 12,
    borderWidth: 1.5,
    padding: 4,
    gap: 4,
  },
  switchBtn: {
    flex: 1,
    minHeight: 48,
    borderRadius: 9,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingHorizontal: 6,
  },
  switchText: {
    fontSize: 12,
    fontWeight: "900",
  },
  scrollContent: {
    padding: 14,
    paddingBottom: 36,
  },
  sectionStack: {
    gap: 12,
  },
  kemlerInputBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingLeft: 14,
    paddingRight: 8,
    minHeight: 54,
    borderRadius: 12,
    borderWidth: 2,
  },
  kemlerTextInput: {
    flex: 1,
    fontSize: 17,
    fontWeight: "800",
    paddingVertical: 8,
  },
  iconBtn: {
    width: 38,
    height: 38,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  padGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  padKey: {
    width: "22%",
    flexGrow: 1,
    minWidth: 64,
    minHeight: 50,
    borderRadius: 10,
    borderWidth: 2.5,
    alignItems: "center",
    justifyContent: "center",
  },
  padKeyText: {
    fontSize: 22,
    fontWeight: "900",
  },
  padClearBtn: {
    width: "100%",
    minHeight: 46,
    borderRadius: 10,
    borderWidth: 1.5,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  padActionText: {
    fontSize: 14,
    fontWeight: "800",
  },
  exactCard: {
    borderRadius: 12,
    borderWidth: 2,
    padding: 14,
    gap: 10,
  },
  exactHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  codeChip: {
    minWidth: 74,
    minHeight: 46,
    borderRadius: 8,
    borderWidth: 3,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 10,
  },
  codeChipText: {
    fontSize: 22,
    fontWeight: "900",
    letterSpacing: 1,
  },
  exactDesc: {
    flex: 1,
    fontSize: 15,
    fontWeight: "800",
    lineHeight: 21,
  },
  infoCard: {
    borderRadius: 12,
    borderWidth: 1.5,
    padding: 14,
    gap: 10,
  },
  cardSectionTitle: {
    fontSize: 12,
    fontWeight: "900",
    letterSpacing: 0.8,
  },
  breakdownRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
  },
  smallDigitBadge: {
    minWidth: 34,
    height: 30,
    borderRadius: 6,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 6,
  },
  smallDigitText: {
    fontSize: 15,
    fontWeight: "900",
  },
  roleLabel: {
    fontSize: 11,
    fontWeight: "700",
  },
  meaningText: {
    fontSize: 14,
    fontWeight: "600",
    lineHeight: 20,
  },
  listTitle: {
    fontSize: 12,
    fontWeight: "900",
    letterSpacing: 0.9,
    marginTop: 4,
  },
  kemlerRowCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1.5,
  },
  rowCodeBox: {
    minWidth: 62,
    minHeight: 42,
    borderRadius: 7,
    borderWidth: 2.5,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 6,
  },
  rowCodeText: {
    fontSize: 17,
    fontWeight: "900",
    letterSpacing: 0.5,
  },
  rowDescWrap: {
    flex: 1,
    gap: 6,
    alignItems: "flex-start",
  },
  rowDescText: {
    fontSize: 14,
    fontWeight: "600",
    lineHeight: 20,
  },
  adrCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1.5,
  },
  adrBody: {
    flex: 1,
    gap: 4,
  },
  adrTitle: {
    fontSize: 15,
    fontWeight: "900",
    lineHeight: 20,
  },
  adrDesc: {
    fontSize: 13,
    fontWeight: "500",
    lineHeight: 19,
  },
  tunnelRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
  },
  tunnelPill: {
    minWidth: 78,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    borderWidth: 1.5,
    alignItems: "center",
  },
  tunnelPillText: {
    fontSize: 12,
    fontWeight: "900",
  },
  tunnelDesc: {
    flex: 1,
    fontSize: 13,
    fontWeight: "500",
    lineHeight: 18,
  },
  contactsHint: {
    fontSize: 13,
    fontWeight: "600",
    marginTop: -6,
  },
  countrySwitchBar: {
    flexDirection: "row",
    borderRadius: 12,
    borderWidth: 1.5,
    padding: 4,
    gap: 4,
    marginBottom: 4,
  },
  countrySwitchBtn: {
    flex: 1,
    minHeight: 44,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 6,
  },
  countrySwitchText: {
    fontSize: 12,
    fontWeight: "900",
    textAlign: "center",
  },
  contactCard: {
    borderRadius: 14,
    borderWidth: 2,
    padding: 14,
    gap: 8,
  },
  contactTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  phoneBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 14,
    minHeight: 44,
    borderRadius: 10,
  },
  phoneNumber: {
    color: "#FFFFFF",
    fontSize: 20,
    fontWeight: "900",
    letterSpacing: 0.6,
  },
  tapCallLabel: {
    fontSize: 12,
    fontWeight: "900",
    letterSpacing: 0.8,
  },
  contactName: {
    fontSize: 16,
    fontWeight: "900",
  },
  contactDesc: {
    fontSize: 13,
    fontWeight: "500",
    lineHeight: 19,
  },
});
