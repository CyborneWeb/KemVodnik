import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  ArrowLeft,
  Droplets,
  Flame,
  HeartPulse,
  Shield,
  ShieldAlert,
  Users,
  Wind,
  X as XIcon,
} from "lucide-react-native";
import { getErgGuideByNumber } from "../db/queries";
import { useAppPreferences } from "../preferences/AppPreferencesContext";
import { useTheme } from "../theme/ThemeContext";
import { ContentLanguage, ErgGuide, pickLocalized } from "../types/models";
import { GuideSectionCard } from "./GuideSectionCard";
import { LanguageToggle } from "./LanguageToggle";

type ModalTab = "hazards" | "ppe" | "response";

interface ErgGuideModalProps {
  guideNumber: number | null;
  language?: ContentLanguage;
  onChangeLanguage?: (lang: ContentLanguage) => void;
  onClose: () => void;
}

/**
 * Offline pop-up modal displaying a cross-referenced ERG Orange Guide (e.g. VODNIK 169)
 * without leaving the current substance detail screen. Supports nested guide jumps with back history.
 */
export function ErgGuideModal({
  guideNumber,
  language,
  onChangeLanguage,
  onClose,
}: ErgGuideModalProps) {
  const { palette } = useTheme();
  const { language: appLanguage, setLanguage: setAppLanguage } = useAppPreferences();
  const [history, setHistory] = useState<number[]>([]);
  const [activeTab, setActiveTab] = useState<ModalTab>("hazards");
  const [guide, setGuide] = useState<ErgGuide | null>(null);
  const [loading, setLoading] = useState(false);

  const activeLanguage: ContentLanguage = language ?? appLanguage;
  const isEn = activeLanguage === "en";
  const handleChangeLanguage = (next: ContentLanguage) => {
    if (onChangeLanguage) {
      onChangeLanguage(next);
    } else {
      setAppLanguage(next);
    }
  };

  // Sync modal history stack whenever the parent opens a guide number
  useEffect(() => {
    if (guideNumber !== null) {
      setHistory([guideNumber]);
      setActiveTab("hazards");
    } else {
      setHistory([]);
      setGuide(null);
    }
  }, [guideNumber]);

  const currentGuideNum = history.length > 0 ? history[history.length - 1] : null;

  useEffect(() => {
    if (currentGuideNum === null) {
      return;
    }
    let cancelled = false;
    setLoading(true);
    getErgGuideByNumber(currentGuideNum)
      .then((res) => {
        if (!cancelled) {
          setGuide(res);
          setLoading(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setGuide(null);
          setLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [currentGuideNum]);

  const handleOpenNestedGuide = (nextNum: number) => {
    if (nextNum === currentGuideNum) return;
    setHistory((prev) => [...prev, nextNum]);
    setActiveTab("hazards");
  };

  const handleBack = () => {
    if (history.length > 1) {
      setHistory((prev) => prev.slice(0, -1));
      setActiveTab("hazards");
    } else {
      onClose();
    }
  };

  const visible = guideNumber !== null;

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={handleBack}
    >
      <SafeAreaView
        style={[styles.modalRoot, { backgroundColor: palette.background }]}
        edges={["top", "bottom"]}
      >
        {/* Top Modal Header */}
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
            {history.length > 1 && (
              <Pressable
                onPress={handleBack}
                style={({ pressed }) => [
                  styles.backBtn,
                  {
                    backgroundColor: pressed
                      ? palette.surfacePressed
                      : palette.surfaceElevated,
                    borderColor: palette.borderStrong,
                  },
                ]}
                accessibilityRole="button"
                accessibilityLabel={isEn ? "Back to previous guide" : "Nazaj na prejšnji vodnik"}
              >
                <ArrowLeft size={20} color={palette.textPrimary} strokeWidth={2.5} />
              </Pressable>
            )}
            <View
              style={[
                styles.guideBadge,
                {
                  backgroundColor: palette.adrOrange,
                  borderColor: palette.adrPlateBorder,
                },
              ]}
            >
              <Text style={[styles.guideBadgeText, { color: palette.adrPlateText }]}>
                ERG {currentGuideNum ?? ""}
              </Text>
            </View>
            <View style={styles.headerTitles}>
              <Text
                style={[styles.headerTitle, { color: palette.textPrimary }]}
                numberOfLines={2}
              >
                {guide
                  ? pickLocalized(guide.title_sl, guide.title_en, activeLanguage)
                  : isEn
                    ? `ERG Guide ${currentGuideNum ?? ""}`
                    : `ERG Vodnik ${currentGuideNum ?? ""}`}
              </Text>
              <Text style={[styles.headerSub, { color: palette.textMuted }]}>
                {isEn
                  ? "Cross-referenced ERG 2024 Orange Guide (EN)"
                  : "Povezani oranžni vodnik ERG 2024"}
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
            accessibilityLabel={isEn ? "Close guide" : "Zapri vodnik"}
          >
            <XIcon size={22} color={palette.textPrimary} strokeWidth={2.6} />
          </Pressable>
        </View>

        {/* SL / EN Language Toggle + 3-Tab Switcher */}
        <View style={[styles.tabWrap, { backgroundColor: palette.background }]}>
          <LanguageToggle
            language={activeLanguage}
            onChange={handleChangeLanguage}
          />
          <View
            style={[
              styles.tabBar,
              {
                backgroundColor: palette.surface,
                borderColor: palette.borderStrong,
              },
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
                  label: isEn ? "Protection &\nDistances" : "Zaščita &\nRazdalje",
                  icon: Shield,
                },
                {
                  key: "response",
                  label: isEn ? "Response" : "Ukrepi",
                  icon: ShieldAlert,
                },
              ] as const
            ).map((tab) => {
              const active = activeTab === tab.key;
              const Icon = tab.icon;
              return (
                <Pressable
                  key={tab.key}
                  onPress={() => setActiveTab(tab.key)}
                  style={[
                    styles.tabBtn,
                    {
                      backgroundColor: active ? palette.accent : "transparent",
                    },
                  ]}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: active }}
                >
                  <Icon
                    size={17}
                    color={active ? palette.accentText : palette.textSecondary}
                    strokeWidth={2.4}
                  />
                  <Text
                    style={[
                      styles.tabBtnText,
                      {
                        color: active ? palette.accentText : palette.textSecondary,
                      },
                    ]}
                    numberOfLines={2}
                  >
                    {tab.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* Body */}
        {loading ? (
          <View style={styles.center}>
            <ActivityIndicator size="large" color={palette.accent} />
          </View>
        ) : !guide ? (
          <View style={styles.center}>
            <Text style={[styles.emptyText, { color: palette.textPrimary }]}>
              {isEn
                ? `ERG Guide ${currentGuideNum} is not available in the database.`
                : `Vodnik ERG ${currentGuideNum} ni na voljo v bazi.`}
            </Text>
          </View>
        ) : (
          <ScrollView
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator
          >
            {activeTab === "hazards" && (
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
                    activeLanguage
                  )}
                  language={activeLanguage}
                  onPressGuide={handleOpenNestedGuide}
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
                    activeLanguage
                  )}
                  language={activeLanguage}
                  onPressGuide={handleOpenNestedGuide}
                />
              </>
            )}

            {activeTab === "ppe" && (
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
                    activeLanguage
                  )}
                  language={activeLanguage}
                  onPressGuide={handleOpenNestedGuide}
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
                    activeLanguage
                  )}
                  language={activeLanguage}
                  onPressGuide={handleOpenNestedGuide}
                />
                <GuideSectionCard
                  title={isEn ? "Public Safety" : "Varnost ljudi"}
                  accentColor={palette.accent}
                  icon={<Users size={18} color={palette.accent} strokeWidth={2.5} />}
                  content={pickLocalized(
                    guide.public_safety_sl,
                    guide.public_safety_en,
                    activeLanguage
                  )}
                  language={activeLanguage}
                  onPressGuide={handleOpenNestedGuide}
                />
              </>
            )}

            {activeTab === "response" && (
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
                    activeLanguage
                  )}
                  language={activeLanguage}
                  onPressGuide={handleOpenNestedGuide}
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
                    activeLanguage
                  )}
                  language={activeLanguage}
                  onPressGuide={handleOpenNestedGuide}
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
                    activeLanguage
                  )}
                  language={activeLanguage}
                  onPressGuide={handleOpenNestedGuide}
                />
              </>
            )}

            {/* Bottom Glove-Friendly Close Button */}
            <Pressable
              onPress={onClose}
              style={({ pressed }) => [
                styles.bottomCloseBtn,
                {
                  backgroundColor: pressed
                    ? palette.surfacePressed
                    : palette.surfaceElevated,
                  borderColor: palette.borderStrong,
                },
              ]}
              accessibilityRole="button"
            >
              <Text style={[styles.bottomCloseText, { color: palette.textPrimary }]}>
                {isEn
                  ? `Close ERG Guide ${currentGuideNum}`
                  : `Zapri vodnik ERG ${currentGuideNum}`}
              </Text>
            </Pressable>
          </ScrollView>
        )}
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  modalRoot: {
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
  backBtn: {
    width: 44,
    height: 44,
    borderRadius: 10,
    borderWidth: 1.5,
    alignItems: "center",
    justifyContent: "center",
  },
  guideBadge: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 2.5,
  },
  guideBadgeText: {
    fontSize: 14,
    fontWeight: "900",
    letterSpacing: 0.4,
  },
  headerTitles: {
    flex: 1,
    gap: 2,
  },
  headerTitle: {
    fontSize: 15,
    fontWeight: "900",
    lineHeight: 19,
  },
  headerSub: {
    fontSize: 11,
    fontWeight: "600",
  },
  closeBtn: {
    width: 46,
    height: 46,
    borderRadius: 10,
    borderWidth: 1.5,
    alignItems: "center",
    justifyContent: "center",
  },
  tabWrap: {
    paddingHorizontal: 14,
    paddingTop: 10,
    paddingBottom: 6,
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
    gap: 3,
    paddingHorizontal: 6,
    paddingVertical: 6,
  },
  tabBtnText: {
    fontSize: 12,
    fontWeight: "900",
    textAlign: "center",
    lineHeight: 15,
  },
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
  },
  emptyText: {
    fontSize: 15,
    fontWeight: "700",
  },
  scrollContent: {
    padding: 14,
    gap: 12,
    paddingBottom: 28,
  },
  bottomCloseBtn: {
    minHeight: 50,
    borderRadius: 12,
    borderWidth: 1.5,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 4,
  },
  bottomCloseText: {
    fontSize: 15,
    fontWeight: "800",
  },
});
