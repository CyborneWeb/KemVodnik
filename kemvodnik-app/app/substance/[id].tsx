import React, { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { Stack, useLocalSearchParams } from "expo-router";
import {
  AlertTriangle,
  Droplets,
  Flame,
  HeartPulse,
  PhoneCall,
  Shield,
  ShieldAlert,
  Smartphone,
  Users,
  Wind,
} from "lucide-react-native";
import { AdrLabelList } from "../../src/components/AdrPlacardBadge";
import { CrisisSummaryCard } from "../../src/components/CrisisSummaryCard";
import { DistanceCard } from "../../src/components/DistanceCard";
import { ErgGuideModal } from "../../src/components/ErgGuideModal";
import { GuideSectionCard } from "../../src/components/GuideSectionCard";
import { HazardBadge } from "../../src/components/HazardBadge";
import { LanguageToggle } from "../../src/components/LanguageToggle";
import { ZoneMapCard } from "../../src/components/ZoneMapCard";
import {
  decodeKemlerDigits,
  describeTunnelCode,
  getPrimaryEmergencyContact,
} from "../../src/data/referenceData";
import { getSubstanceDetailById } from "../../src/db/queries";
import { useFocusedKeepAwake } from "../../src/hooks/useConditionalKeepAwake";
import { useAppPreferences } from "../../src/preferences/AppPreferencesContext";
import { useTheme } from "../../src/theme/ThemeContext";
import {
  SubstanceDetail,
  hasKemlerWaterX,
  pickLocalized,
} from "../../src/types/models";
import type { CrisisTargetTab } from "../../src/utils/crisisSummary";
import { KEEP_AWAKE_SUBSTANCE_TAG } from "../../src/utils/keepAwakeController";
import type { TihSelection } from "../../src/utils/zoneCalculator";

type DetailTab = "hazards" | "ppe" | "response";

export default function SubstanceDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { palette } = useTheme();
  const {
    country,
    language,
    setLanguage,
    keepScreenAwake,
    setKeepScreenAwake,
  } = useAppPreferences();
  const isEn = language === "en";
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const tabBarYRef = useRef<number | null>(null);

  // Keep screen awake while viewing substance details (releases automatically on blur/exit)
  useFocusedKeepAwake(keepScreenAwake, KEEP_AWAKE_SUBSTANCE_TAG);

  const [detail, setDetail] = useState<SubstanceDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<DetailTab>("hazards");
  const [modalGuideNumber, setModalGuideNumber] = useState<number | null>(null);
  const [tihSelection, setTihSelection] = useState<TihSelection>({
    spillSize: "small",
    timeOfDay: "day",
    inWater: false,
  });

  useEffect(() => {
    const numericId = Number(id);
    if (!Number.isFinite(numericId)) {
      setLoading(false);
      return;
    }
    let cancelled = false;
    getSubstanceDetailById(numericId)
      .then((res) => {
        if (!cancelled) {
          setDetail(res);
          setLoading(false);
        }
      })
      .catch(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [id]);

  if (loading) {
    return (
      <View style={[styles.center, { backgroundColor: palette.background }]}>
        <ActivityIndicator size="large" color={palette.accent} />
        <Text style={[styles.loadingText, { color: palette.textMuted }]}>
          {isEn ? "Loading substance details..." : "Nalaganje podatkov o snovi..."}
        </Text>
      </View>
    );
  }

  if (!detail) {
    return (
      <View style={[styles.center, { backgroundColor: palette.background }]}>
        <AlertTriangle size={34} color={palette.dangerBorder} strokeWidth={2.4} />
        <Text style={[styles.notFound, { color: palette.textPrimary }]}>
          {isEn ? "Substance not found in database." : "Snov ni bila najdena v bazi."}
        </Text>
      </View>
    );
  }

  const { substance, guide, kemler, greenDistances } = detail;
  const displayName = pickLocalized(substance.name_sl, substance.name_en, language);
  const secondaryName = isEn ? substance.name_sl : substance.name_en;
  const showSecondarySubtitle =
    Boolean(secondaryName?.trim()) &&
    secondaryName.trim().toLowerCase() !== displayName.trim().toLowerCase();

  const hasX = hasKemlerWaterX(substance.kemler_hin);
  const reactsWithWater = hasX || kemler?.reacts_with_water === 1;
  const isPoly = substance.has_polymerization === 1;
  const isTih = substance.is_tih_green === 1;

  const kemlerBreakdown = substance.kemler_hin
    ? decodeKemlerDigits(substance.kemler_hin, language)
    : [];
  const tunnelDesc = describeTunnelCode(substance.tunnel_code, language);
  const primaryEmergency = getPrimaryEmergencyContact(country);
  const primaryEmergencyName = isEn
    ? primaryEmergency.nameEn
    : primaryEmergency.nameSl;

  const handleJumpToTih = () => {
    setActiveTab("ppe");
    if (tabBarYRef.current !== null) {
      scrollRef.current?.scrollTo({
        y: Math.max(0, tabBarYRef.current - 10),
        animated: true,
      });
    }
  };

  const handleSelectCrisisTile = (targetTab: CrisisTargetTab) => {
    setActiveTab(targetTab);
    if (tabBarYRef.current !== null) {
      scrollRef.current?.scrollTo({
        y: Math.max(0, tabBarYRef.current - 10),
        animated: true,
      });
    }
  };

  const handleCallPrimaryEmergency = () => {
    Linking.openURL(`tel:${primaryEmergency.dialNumber}`).catch(() => {});
  };

  return (
    <>
      <Stack.Screen
        options={{
          title: `UN ${substance.un_number}${substance.kemler_hin ? ` · ${substance.kemler_hin}` : ""}`,
          headerRight: () => (
            <Pressable
              onPress={() => setKeepScreenAwake(!keepScreenAwake)}
              style={({ pressed }) => [
                styles.keepAwakeHeaderBtn,
                {
                  backgroundColor: keepScreenAwake
                    ? palette.tihGreenBg
                    : palette.surfaceElevated,
                  borderColor: keepScreenAwake
                    ? palette.tihGreenBorder
                    : palette.borderStrong,
                  opacity: pressed ? 0.8 : 1,
                },
              ]}
              accessibilityRole="switch"
              accessibilityState={{ checked: keepScreenAwake }}
              accessibilityLabel={
                isEn
                  ? "Keep screen awake while viewing substance"
                  : "Ohrani zaslon prižgan med ogledom snovi"
              }
            >
              <Smartphone
                size={14}
                color={
                  keepScreenAwake ? palette.tihGreenText : palette.textMuted
                }
                strokeWidth={2.5}
              />
              <Text
                style={[
                  styles.keepAwakeHeaderText,
                  {
                    color: keepScreenAwake
                      ? palette.tihGreenText
                      : palette.textSecondary,
                  },
                ]}
              >
                {keepScreenAwake
                  ? isEn
                    ? "Awake"
                    : "Prižgan"
                  : isEn
                    ? "Sleep"
                    : "Spanje"}
              </Text>
            </Pressable>
          ),
        }}
      />
      <ScrollView
        ref={scrollRef}
        style={{ backgroundColor: palette.background }}
        contentContainerStyle={styles.content}
      >
        {/* ================================================================
            HEADER: ADR Orange Plate + Identity + Metadata + Danger Labels
           ================================================================ */}
        <View
          style={[
            styles.headerCard,
            { backgroundColor: palette.surface, borderColor: palette.borderStrong },
          ]}
        >
          <View style={styles.headerTopRow}>
            {/* Authentic ADR Orange Plate */}
            <View
              style={[
                styles.plate,
                {
                  backgroundColor: palette.adrOrange,
                  borderColor: palette.adrPlateBorder,
                },
              ]}
            >
              <View
                style={[
                  styles.plateTop,
                  { borderBottomColor: palette.adrPlateBorder },
                ]}
              >
                <Text
                  style={[
                    styles.plateNum,
                    { color: hasX ? "#7F0000" : palette.adrPlateText },
                  ]}
                  numberOfLines={1}
                >
                  {substance.kemler_hin || "—"}
                </Text>
              </View>
              <View style={styles.plateBottom}>
                <Text style={[styles.plateNum, { color: palette.adrPlateText }]}>
                  {substance.un_number}
                </Text>
              </View>
            </View>

            {/* Name & ERG Guide Title */}
            <View style={styles.headerText}>
              <Text style={[styles.namePrimary, { color: palette.textPrimary }]}>
                {displayName}
              </Text>
              {showSecondarySubtitle && (
                <Text style={[styles.nameSub, { color: palette.textMuted }]}>
                  {secondaryName}
                </Text>
              )}
              <View
                style={[
                  styles.ergGuidePill,
                  {
                    backgroundColor: palette.surfaceElevated,
                    borderColor: palette.accent,
                  },
                ]}
              >
                <Text style={[styles.ergGuideText, { color: palette.accent }]}>
                  {isEn ? "ERG Guide" : "ERG Vodič"} {substance.erg_guide_id}
                  {isPoly ? "P" : ""}
                  {guide
                    ? ` · ${pickLocalized(guide.title_sl, guide.title_en, language)}`
                    : ""}
                </Text>
              </View>
            </View>
          </View>

          {/* ADR Structured Metadata Grid */}
          <View style={[styles.metaGrid, { borderTopColor: palette.border }]}>
            <View style={styles.metaCell}>
              <Text style={[styles.metaLabel, { color: palette.textMuted }]}>
                {isEn ? "ADR CLASS" : "ADR RAZRED"}
              </Text>
              <Text style={[styles.metaValue, { color: palette.textPrimary }]}>
                {substance.adr_class ?? "—"}
                {substance.classification_code
                  ? ` (${substance.classification_code})`
                  : ""}
              </Text>
            </View>

            <View style={styles.metaCell}>
              <Text style={[styles.metaLabel, { color: palette.textMuted }]}>
                {isEn ? "PACKING GROUP" : "EMBAL. SKUPINA"}
              </Text>
              <Text style={[styles.metaValue, { color: palette.textPrimary }]}>
                {substance.packing_group ?? "—"}
              </Text>
            </View>

            <View style={styles.metaCell}>
              <Text style={[styles.metaLabel, { color: palette.textMuted }]}>
                {isEn ? "TUNNEL CODE" : "PREDORSKA KODA"}
              </Text>
              <Text style={[styles.metaValue, { color: palette.textPrimary }]}>
                {substance.tunnel_code ?? "—"}
              </Text>
            </View>
          </View>

          {tunnelDesc && (
            <Text style={[styles.tunnelHint, { color: palette.textMuted }]}>
              {isEn ? "Tunnel" : "Predor"} {substance.tunnel_code}: {tunnelDesc}
            </Text>
          )}

          {/* Visual ADR Danger Placards */}
          {substance.labels && (
            <View style={[styles.labelsWrap, { borderTopColor: palette.border }]}>
              <Text style={[styles.metaLabel, { color: palette.textMuted }]}>
                {isEn ? "HAZARD LABELS" : "NALEPKE NEVARNOSTI"} ({substance.labels})
              </Text>
              <AdrLabelList labels={substance.labels} />
            </View>
          )}
        </View>

        {/* ================================================================
            30-SECOND INCIDENT COMMANDER CRISIS SUMMARY (COLLAPSIBLE 2x2)
           ================================================================ */}
        <CrisisSummaryCard
          detail={detail}
          tihSelection={tihSelection}
          language={language}
          onSelectTile={handleSelectCrisisTile}
        />

        {/* ================================================================
            CRITICAL SAFETY ALERTS BANNER
           ================================================================ */}
        {(reactsWithWater || isPoly || isTih) && (
          <View style={styles.alertsStack}>
            {reactsWithWater && (
              <HazardBadge
                variant="water"
                labelOverride={
                  hasX
                    ? isEn
                      ? "DANGEROUS REACTION WITH WATER! (X Prefix – do not use water!)"
                      : "NEVARNA REAKCIJA Z VODO! (Predpona X – ne uporabljajte vode!)"
                    : isEn
                      ? "REACTS WITH WATER! (Emits dangerous/flammable gases)"
                      : "REAGIRA Z VODO! (Sprošča nevarne/vnetljive pline)"
                }
              />
            )}
            {isPoly && <HazardBadge variant="polymerization" />}
            {isTih && (
              <Pressable
                onPress={handleJumpToTih}
                accessibilityRole="button"
                accessibilityLabel={
                  isEn
                    ? "View TIH protective distances"
                    : "Poglej TIH varnostne razdalje"
                }
              >
                <HazardBadge variant="tih" />
              </Pressable>
            )}
          </View>
        )}

        {/* ================================================================
            GLOVE-FRIENDLY SL / EN APP LANGUAGE SWITCH (NO DB RE-QUERY)
           ================================================================ */}
        <LanguageToggle language={language} onChange={setLanguage} />

        {/* ================================================================
            GLOVE-FRIENDLY 3-TAB SEGMENTED VIEW
           ================================================================ */}
        <View
          onLayout={(event) => {
            tabBarYRef.current = event.nativeEvent.layout.y;
          }}
          style={[
            styles.tabBar,
            { backgroundColor: palette.surface, borderColor: palette.borderStrong },
          ]}
        >
          {(
            [
              {
                key: "hazards",
                label: isEn ? "Hazards" : "Nevarnosti",
                icon: Flame,
              },
              {
                key: "ppe",
                label: isEn
                  ? isTih
                    ? "Protection &\nDistances ●"
                    : "Protection &\nDistances"
                  : isTih
                    ? "Zaščita &\nRazdalje ●"
                    : "Zaščita &\nRazdalje",
                icon: Shield,
              },
              {
                key: "response",
                label: isEn ? "Response" : "Ukrepi",
                icon: ShieldAlert,
              },
            ] as const
          ).map((tab) => {
            const isActive = activeTab === tab.key;
            const Icon = tab.icon;
            const activeBg =
              tab.key === "ppe" && isTih
                ? palette.tihGreenSolid
                : palette.accent;
            const activeFg =
              tab.key === "ppe" && isTih ? "#FFFFFF" : palette.accentText;

            return (
              <Pressable
                key={tab.key}
                onPress={() => setActiveTab(tab.key)}
                style={[
                  styles.tabBtn,
                  {
                    backgroundColor: isActive ? activeBg : "transparent",
                  },
                ]}
                accessibilityRole="tab"
                accessibilityState={{ selected: isActive }}
              >
                <Icon
                  size={17}
                  color={isActive ? activeFg : palette.textSecondary}
                  strokeWidth={2.4}
                />
                <Text
                  style={[
                    styles.tabBtnText,
                    { color: isActive ? activeFg : palette.textSecondary },
                  ]}
                  numberOfLines={2}
                >
                  {tab.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {/* ================================================================
            TAB 1: NEVARNOSTI (Hazards + Kemler Breakdown)
           ================================================================ */}
        {activeTab === "hazards" && (
          <View style={styles.tabContent}>
            {/* Kemler Code Breakdown Card */}
            {(kemler || kemlerBreakdown.length > 0) && (
              <View
                style={[
                  styles.kemlerBox,
                  {
                    backgroundColor: palette.surface,
                    borderColor: reactsWithWater
                      ? palette.dangerBorder
                      : palette.border,
                  },
                ]}
              >
                <Text style={[styles.kemlerHeading, { color: palette.accent }]}>
                  {isEn
                    ? `KEMLER / HIN CODE (${substance.kemler_hin})`
                    : `RAZLAGA KEMLERJEVE KODE (${substance.kemler_hin})`}
                </Text>
                {kemler && (
                  <Text
                    style={[styles.kemlerPrimaryDesc, { color: palette.textPrimary }]}
                  >
                    {pickLocalized(
                      kemler.description_sl,
                      kemler.description_en,
                      language
                    )}
                  </Text>
                )}
                {kemlerBreakdown.length > 0 && (
                  <View style={[styles.digitList, { borderTopColor: palette.border }]}>
                    {kemlerBreakdown.map((part, idx) => (
                      <View key={`${part.symbol}-${idx}`} style={styles.digitRow}>
                        <View
                          style={[
                            styles.digitPill,
                            {
                              backgroundColor: part.isDanger
                                ? palette.dangerSolid
                                : palette.adrOrange,
                            },
                          ]}
                        >
                          <Text
                            style={[
                              styles.digitPillText,
                              {
                                color: part.isDanger
                                  ? "#FFFFFF"
                                  : palette.adrPlateText,
                              },
                            ]}
                          >
                            {part.symbol}
                          </Text>
                        </View>
                        <View style={styles.digitDescWrap}>
                          <Text
                            style={[styles.digitRole, { color: palette.textMuted }]}
                          >
                            {part.role}
                          </Text>
                          <Text
                            style={[
                              styles.digitMeaning,
                              { color: palette.textPrimary },
                            ]}
                          >
                            {part.meaningSl}
                          </Text>
                        </View>
                      </View>
                    ))}
                  </View>
                )}
              </View>
            )}

            {guide && (
              <>
                <GuideSectionCard
                  title={isEn ? "Fire or Explosion" : "Požar ali eksplozija"}
                  accentColor={palette.dangerBorder}
                  icon={
                    <Flame size={18} color={palette.dangerBorder} strokeWidth={2.5} />
                  }
                  content={pickLocalized(
                    guide.hazards_fire_sl,
                    guide.hazards_fire_en,
                    language
                  )}
                  language={language}
                  onPressGuide={setModalGuideNumber}
                />
                <GuideSectionCard
                  title={isEn ? "Health" : "Nevarnost za zdravje"}
                  accentColor={palette.warningBorder}
                  icon={
                    <HeartPulse
                      size={18}
                      color={palette.warningBorder}
                      strokeWidth={2.5}
                    />
                  }
                  content={pickLocalized(
                    guide.hazards_health_sl,
                    guide.hazards_health_en,
                    language
                  )}
                  language={language}
                  onPressGuide={setModalGuideNumber}
                />
              </>
            )}
          </View>
        )}

        {/* ================================================================
            TAB 2: ZAŠČITA & RAZDALJE (TIH Green Distances + PPE + Evacuation)
           ================================================================ */}
        {activeTab === "ppe" && (
          <View style={styles.tabContent}>
            {greenDistances.length > 0 && (
              <DistanceCard
                distances={greenDistances}
                language={language}
                onSelectionChange={setTihSelection}
              />
            )}

            <ZoneMapCard
              substanceLabel={`UN ${substance.un_number} · ${displayName}`}
              unNumber={substance.un_number}
              substanceName={displayName}
              kemlerHin={substance.kemler_hin}
              ergGuideId={substance.erg_guide_id}
              guide={guide}
              greenDistances={greenDistances}
              tihSelection={tihSelection}
            />

            {guide && (
              <>
                <GuideSectionCard
                  title={
                    isEn
                      ? "Protective Clothing (PPE)"
                      : "Osebna varovalna oprema (OVO)"
                  }
                  accentColor={palette.infoBorder}
                  icon={
                    <Shield size={18} color={palette.infoBorder} strokeWidth={2.5} />
                  }
                  content={pickLocalized(
                    guide.protective_clothing_sl,
                    guide.protective_clothing_en,
                    language
                  )}
                  language={language}
                  onPressGuide={setModalGuideNumber}
                />
                <GuideSectionCard
                  title={isEn ? "Evacuation" : "Evakuacija in izolacija"}
                  accentColor={palette.dangerBorder}
                  icon={
                    <Wind size={18} color={palette.dangerBorder} strokeWidth={2.5} />
                  }
                  content={pickLocalized(
                    guide.evacuation_sl,
                    guide.evacuation_en,
                    language
                  )}
                  language={language}
                  onPressGuide={setModalGuideNumber}
                />
                <GuideSectionCard
                  title={isEn ? "Public Safety" : "Varnost ljudi"}
                  accentColor={palette.accent}
                  icon={<Users size={18} color={palette.accent} strokeWidth={2.5} />}
                  content={pickLocalized(
                    guide.public_safety_sl,
                    guide.public_safety_en,
                    language
                  )}
                  language={language}
                  onPressGuide={setModalGuideNumber}
                />
              </>
            )}
          </View>
        )}

        {/* ================================================================
            TAB 3: UKREPI (Fire + Spill/Leak + First Aid + Country Emergency Call)
           ================================================================ */}
        {activeTab === "response" && (
          <View style={styles.tabContent}>
            {guide && (
              <>
                <GuideSectionCard
                  title={isEn ? "Fire" : "Gašenje požara"}
                  accentColor={palette.dangerBorder}
                  icon={
                    <Flame size={18} color={palette.dangerBorder} strokeWidth={2.5} />
                  }
                  content={pickLocalized(
                    guide.response_fire_sl,
                    guide.response_fire_en,
                    language
                  )}
                  language={language}
                  onPressGuide={setModalGuideNumber}
                />
                <GuideSectionCard
                  title={isEn ? "Spill or Leak" : "Razlitje ali uhajanje"}
                  accentColor={palette.warningBorder}
                  icon={
                    <Droplets
                      size={18}
                      color={palette.warningBorder}
                      strokeWidth={2.5}
                    />
                  }
                  content={pickLocalized(
                    guide.response_spill_sl,
                    guide.response_spill_en,
                    language
                  )}
                  language={language}
                  onPressGuide={setModalGuideNumber}
                />
                <GuideSectionCard
                  title={isEn ? "First Aid" : "Prva pomoč"}
                  accentColor={palette.tihGreenBorder}
                  icon={
                    <HeartPulse
                      size={18}
                      color={palette.tihGreenBorder}
                      strokeWidth={2.5}
                    />
                  }
                  content={pickLocalized(
                    guide.first_aid_sl,
                    guide.first_aid_en,
                    language
                  )}
                  language={language}
                  onPressGuide={setModalGuideNumber}
                />
              </>
            )}

            {/* Quick Country Primary Emergency Call CTA (independent of SL/EN toggle) */}
            <Pressable
              onPress={handleCallPrimaryEmergency}
              style={({ pressed }) => [
                styles.call112Btn,
                {
                  backgroundColor: pressed
                    ? "#991B1B"
                    : palette.dangerSolid,
                },
              ]}
              accessibilityRole="button"
              accessibilityLabel={
                isEn
                  ? `Call ${primaryEmergency.number} ${primaryEmergencyName}`
                  : `Pokliči ${primaryEmergency.number} ${primaryEmergencyName}`
              }
            >
              <PhoneCall size={22} color="#FFFFFF" strokeWidth={2.5} />
              <Text style={styles.call112Text}>
                {isEn ? "CALL" : "POKLIČI"} {primaryEmergency.number} ({primaryEmergencyName})
              </Text>
            </Pressable>
          </View>
        )}
      </ScrollView>

      {/* Cross-referenced ERG Guide Pop-up Modal */}
      <ErgGuideModal
        guideNumber={modalGuideNumber}
        language={language}
        onChangeLanguage={setLanguage}
        onClose={() => setModalGuideNumber(null)}
      />
    </>
  );
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
    gap: 12,
  },
  loadingText: {
    fontSize: 14,
    fontWeight: "600",
  },
  notFound: {
    fontSize: 16,
    fontWeight: "800",
  },
  content: {
    padding: 14,
    gap: 12,
    paddingBottom: 36,
  },
  headerCard: {
    borderRadius: 14,
    borderWidth: 1.5,
    padding: 14,
    gap: 12,
  },
  headerTopRow: {
    flexDirection: "row",
    gap: 14,
    alignItems: "flex-start",
  },
  plate: {
    width: 88,
    borderRadius: 8,
    borderWidth: 3.5,
    overflow: "hidden",
    flexShrink: 0,
  },
  plateTop: {
    minHeight: 36,
    alignItems: "center",
    justifyContent: "center",
    borderBottomWidth: 3.5,
    paddingHorizontal: 4,
  },
  plateBottom: {
    minHeight: 38,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 4,
  },
  plateNum: {
    fontSize: 20,
    fontWeight: "900",
    letterSpacing: 1,
  },
  headerText: {
    flex: 1,
    gap: 6,
  },
  namePrimary: {
    fontSize: 18,
    fontWeight: "900",
    lineHeight: 23,
  },
  nameSub: {
    fontSize: 12,
    fontWeight: "600",
    lineHeight: 16,
  },
  ergGuidePill: {
    alignSelf: "flex-start",
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 7,
    borderWidth: 1.5,
  },
  ergGuideText: {
    fontSize: 12,
    fontWeight: "800",
    lineHeight: 16,
  },
  metaGrid: {
    flexDirection: "row",
    borderTopWidth: 1,
    paddingTop: 10,
    gap: 8,
  },
  metaCell: {
    flex: 1,
    gap: 2,
  },
  metaLabel: {
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 0.6,
  },
  metaValue: {
    fontSize: 14,
    fontWeight: "900",
  },
  tunnelHint: {
    fontSize: 12,
    fontWeight: "600",
    lineHeight: 17,
  },
  labelsWrap: {
    borderTopWidth: 1,
    paddingTop: 10,
    gap: 8,
  },
  alertsStack: {
    gap: 8,
  },
  tabBar: {
    flexDirection: "row",
    borderRadius: 12,
    borderWidth: 1.5,
    padding: 4,
    gap: 4,
  },
  tabBtn: {
    flex: 1,
    minHeight: 54,
    borderRadius: 9,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 6,
    paddingVertical: 6,
    gap: 3,
  },
  tabBtnText: {
    fontSize: 12,
    fontWeight: "900",
    textAlign: "center",
    lineHeight: 15,
  },
  tabContent: {
    gap: 12,
  },
  kemlerBox: {
    borderRadius: 12,
    borderWidth: 1.5,
    padding: 14,
    gap: 10,
  },
  kemlerHeading: {
    fontSize: 12,
    fontWeight: "900",
    letterSpacing: 0.8,
  },
  kemlerPrimaryDesc: {
    fontSize: 15,
    fontWeight: "800",
    lineHeight: 21,
  },
  digitList: {
    borderTopWidth: 1,
    paddingTop: 10,
    gap: 8,
  },
  digitRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
  },
  digitPill: {
    minWidth: 34,
    height: 30,
    borderRadius: 6,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 6,
  },
  digitPillText: {
    fontSize: 14,
    fontWeight: "900",
  },
  digitDescWrap: {
    flex: 1,
    gap: 1,
  },
  digitRole: {
    fontSize: 11,
    fontWeight: "700",
  },
  digitMeaning: {
    fontSize: 13,
    fontWeight: "600",
    lineHeight: 18,
  },
  call112Btn: {
    minHeight: 56,
    borderRadius: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    paddingHorizontal: 18,
    marginTop: 4,
  },
  call112Text: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "900",
    letterSpacing: 0.4,
  },
  keepAwakeHeaderBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    minHeight: 34,
    paddingHorizontal: 9,
    borderRadius: 9,
    borderWidth: 1.5,
  },
  keepAwakeHeaderText: {
    fontSize: 11,
    fontWeight: "900",
    letterSpacing: 0.2,
  },
});
