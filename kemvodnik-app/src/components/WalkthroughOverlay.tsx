import React, { useEffect, useState } from "react";
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Compass,
  Play,
  Sparkles,
  Wand2,
  X,
} from "lucide-react-native";
import { useAppPreferences } from "../preferences/AppPreferencesContext";
import { useTheme } from "../theme/ThemeContext";
import { useWalkthrough } from "../walkthrough/WalkthroughContext";

/**
 * Reusable non-blocking floating interactive coach card.
 * Mounted at the app root during normal screens, AND mounted inside ZoneMapCard's
 * native `<Modal>` while the zone sketch modal is open so the coach card stays
 * visible and interactive right above the live satellite map!
 */
export function WalkthroughCoachCard({
  insideModal = false,
}: {
  insideModal?: boolean;
}) {
  const { palette } = useTheme();
  const { language } = useAppPreferences();
  const insets = useSafeAreaInsets();
  const isEn = language === "en";

  const {
    isActive,
    activeTourKind,
    steps,
    stepIndex,
    currentStep,
    currentStepCompleted,
    nextStep,
    prevStep,
    skipTour,
    triggerStepDemo,
  } = useWalkthrough();

  const [positionOverride, setPositionOverride] = useState<"top" | "bottom" | null>(
    null
  );

  // Reset manual card flip whenever step changes
  useEffect(() => {
    setPositionOverride(null);
  }, [currentStep?.id]);

  if (!isActive || !currentStep) return null;

  const effectivePlacement = positionOverride ?? currentStep.placement;
  const isFirst = stepIndex === 0;
  const isLast = stepIndex === steps.length - 1;
  const hasInteractiveTask = Boolean(currentStep.tryPromptSl || currentStep.tryPromptEn);

  const topPadding = insideModal ? 64 : Math.max(insets.top + 56, 68);
  const bottomPadding = insideModal ? 14 : Math.max(insets.bottom + 14, 18);

  return (
    <View
      pointerEvents="box-none"
      style={[
        styles.coachOverlayRoot,
        effectivePlacement === "top"
          ? {
              justifyContent: "flex-start",
              paddingTop: topPadding,
            }
          : {
              justifyContent: "flex-end",
              paddingBottom: bottomPadding,
            },
      ]}
    >
      <View
        style={[
          styles.coachCard,
          {
            backgroundColor: palette.surface,
            borderColor:
              activeTourKind === "whats-new" ? palette.infoBorder : palette.accent,
          },
        ]}
      >
        {/* Top Row: Step Badge + Progress Counter + Flip + Skip */}
        <View style={styles.coachTopRow}>
          <View style={styles.coachBadgeWrap}>
            <Text
              style={[
                styles.coachBadge,
                {
                  color:
                    activeTourKind === "whats-new"
                      ? palette.infoText
                      : palette.accent,
                },
              ]}
              numberOfLines={1}
            >
              {`${stepIndex + 1}/${steps.length} · ${
                isEn ? currentStep.badgeEn : currentStep.badgeSl
              }`}
            </Text>
          </View>

          <View style={styles.coachTopActions}>
            <Pressable
              onPress={() =>
                setPositionOverride(effectivePlacement === "top" ? "bottom" : "top")
              }
              style={[
                styles.iconMiniBtn,
                {
                  backgroundColor: palette.surfaceElevated,
                  borderColor: palette.borderStrong,
                },
              ]}
              accessibilityLabel={
                effectivePlacement === "top"
                  ? isEn
                    ? "Move guide card to bottom"
                    : "Premakni vodnik na dno"
                  : isEn
                    ? "Move guide card to top"
                    : "Premakni vodnik na vrh"
              }
            >
              {effectivePlacement === "top" ? (
                <ArrowDown size={14} color={palette.textSecondary} strokeWidth={2.5} />
              ) : (
                <ArrowUp size={14} color={palette.textSecondary} strokeWidth={2.5} />
              )}
            </Pressable>

            <Pressable
              onPress={skipTour}
              style={[
                styles.skipMiniBtn,
                {
                  backgroundColor: palette.surfaceElevated,
                  borderColor: palette.borderStrong,
                },
              ]}
              accessibilityRole="button"
              accessibilityLabel={isEn ? "Skip walkthrough" : "Preskoči vodnik"}
            >
              <Text style={[styles.skipMiniText, { color: palette.textSecondary }]}>
                {isEn ? "Skip" : "Preskoči"}
              </Text>
              <X size={13} color={palette.textSecondary} strokeWidth={2.5} />
            </Pressable>
          </View>
        </View>

        {/* Progress Bar */}
        <View
          style={[
            styles.progressTrack,
            { backgroundColor: palette.surfaceElevated },
          ]}
        >
          <View
            style={[
              styles.progressFill,
              {
                backgroundColor:
                  activeTourKind === "whats-new"
                    ? palette.infoBorder
                    : palette.accent,
                width: `${((stepIndex + 1) / steps.length) * 100}%`,
              },
            ]}
          />
        </View>

        {/* Title & Explanation */}
        <Text style={[styles.coachTitle, { color: palette.textPrimary }]}>
          {isEn ? currentStep.titleEn : currentStep.titleSl}
        </Text>
        <Text style={[styles.coachBody, { color: palette.textSecondary }]}>
          {isEn ? currentStep.bodyEn : currentStep.bodySl}
        </Text>

        {/* Interactive Challenge Box + Optional One-Tap Auto-Demo */}
        {hasInteractiveTask && (
          <View
            style={[
              styles.tryBox,
              {
                backgroundColor: currentStepCompleted
                  ? palette.tihGreenBg
                  : palette.warningBg,
                borderColor: currentStepCompleted
                  ? palette.tihGreenBorder
                  : palette.warningBorder,
              },
            ]}
          >
            <View style={styles.tryTextRow}>
              {currentStepCompleted ? (
                <CheckCircle2
                  size={16}
                  color={palette.tihGreenText}
                  strokeWidth={2.6}
                />
              ) : (
                <Wand2 size={15} color={palette.accent} strokeWidth={2.5} />
              )}
              <Text
                style={[
                  styles.tryText,
                  {
                    color: currentStepCompleted
                      ? palette.tihGreenText
                      : palette.warningText,
                  },
                ]}
              >
                {currentStepCompleted
                  ? isEn
                    ? "Great! Tap Next to continue."
                    : "Odlično! Tapnite Naprej za nadaljevanje."
                  : isEn
                    ? currentStep.tryPromptEn
                    : currentStep.tryPromptSl}
              </Text>
            </View>

            {!currentStepCompleted && currentStep.demoCommand && (
              <Pressable
                onPress={triggerStepDemo}
                style={({ pressed }) => [
                  styles.demoBtn,
                  {
                    backgroundColor: pressed
                      ? palette.surfacePressed
                      : palette.surface,
                    borderColor: palette.accent,
                  },
                ]}
                accessibilityRole="button"
              >
                <Text style={[styles.demoBtnText, { color: palette.accent }]}>
                  {isEn ? currentStep.demoButtonEn : currentStep.demoButtonSl}
                </Text>
              </Pressable>
            )}
          </View>
        )}

        {/* Footer Controls: Back + Next / Finish */}
        <View style={styles.coachFooterRow}>
          <Pressable
            onPress={prevStep}
            disabled={isFirst}
            style={[
              styles.navBackBtn,
              {
                backgroundColor: palette.surfaceElevated,
                borderColor: palette.borderStrong,
                opacity: isFirst ? 0.45 : 1,
              },
            ]}
            accessibilityRole="button"
          >
            <ChevronLeft size={16} color={palette.textPrimary} strokeWidth={2.6} />
            <Text style={[styles.navBackText, { color: palette.textPrimary }]}>
              {isEn ? "Back" : "Nazaj"}
            </Text>
          </Pressable>

          <Pressable
            onPress={nextStep}
            style={({ pressed }) => [
              styles.navNextBtn,
              {
                backgroundColor: isLast ? palette.tihGreenBorder : palette.accent,
                opacity: pressed ? 0.85 : 1,
              },
            ]}
            accessibilityRole="button"
          >
            <Text
              style={[
                styles.navNextText,
                { color: isLast ? "#FFFFFF" : palette.accentText },
              ]}
            >
              {isLast
                ? isEn
                  ? "Finish Tour"
                  : "Zaključi vodnik"
                : isEn
                  ? "Next"
                  : "Naprej"}
            </Text>
            {isLast ? (
              <CheckCircle2 size={16} color="#FFFFFF" strokeWidth={2.6} />
            ) : (
              <ChevronRight
                size={17}
                color={palette.accentText}
                strokeWidth={2.8}
              />
            )}
          </Pressable>
        </View>
      </View>
    </View>
  );
}

/**
 * Global non-blocking interactive walkthrough coach card & opt-in prompt.
 *
 * - Before starting (first launch or major update), shows a clean opt-in/opt-out modal
 *   so users can either start the guided tour or skip immediately.
 * - During an active tour, renders `<WalkthroughCoachCard />` at the root (except while
 *   ZoneMapCard's native `<Modal>` is open, which renders `<WalkthroughCoachCard insideModal />`
 *   directly inside the modal window so it stays on top of the satellite map).
 */
export function WalkthroughOverlay() {
  const { palette } = useTheme();
  const { language } = useAppPreferences();
  const isEn = language === "en";

  const {
    isActive,
    pendingPrompt,
    zoneMapModalOpen,
    startFullTour,
    startWhatsNewTour,
    dismissPendingPrompt,
  } = useWalkthrough();

  // 1. Pre-start opt-in / opt-out invite modal (First-run OR Major Update What's New)
  if (!isActive && pendingPrompt.kind !== "none") {
    const isWhatsNew = pendingPrompt.kind === "whats-new";
    const tour = isWhatsNew ? pendingPrompt.tour : null;

    return (
      <Modal
        visible
        transparent
        animationType="fade"
        onRequestClose={dismissPendingPrompt}
      >
        <View style={styles.modalBackdrop}>
          <View
            style={[
              styles.promptCard,
              {
                backgroundColor: palette.surface,
                borderColor: palette.accent,
              },
            ]}
          >
            <View style={styles.promptHeaderRow}>
              <View
                style={[
                  styles.promptIconCircle,
                  {
                    backgroundColor: palette.warningBg,
                    borderColor: palette.accent,
                  },
                ]}
              >
                {isWhatsNew ? (
                  <Sparkles size={22} color={palette.accent} strokeWidth={2.4} />
                ) : (
                  <Compass size={22} color={palette.accent} strokeWidth={2.4} />
                )}
              </View>
              <Pressable
                onPress={dismissPendingPrompt}
                style={[
                  styles.closeMiniBtn,
                  {
                    backgroundColor: palette.surfaceElevated,
                    borderColor: palette.borderStrong,
                  },
                ]}
                accessibilityLabel={isEn ? "Skip tour" : "Preskoči vodnik"}
              >
                <X size={18} color={palette.textSecondary} strokeWidth={2.5} />
              </Pressable>
            </View>

            <Text style={[styles.promptKicker, { color: palette.accent }]}>
              {isWhatsNew && tour
                ? isEn
                  ? `NEW UPDATE · v${tour.version}`
                  : `NOVA POSODOBITEV · v${tour.version}`
                : isEn
                  ? "QUICK INTERACTIVE GUIDE"
                  : "KRATEK INTERAKTIVNI VODNIK"}
            </Text>

            <Text style={[styles.promptTitle, { color: palette.textPrimary }]}>
              {isWhatsNew && tour
                ? isEn
                  ? tour.titleEn
                  : tour.titleSl
                : isEn
                  ? "Take a quick tour of KemVodnik?"
                  : "Želite kratek vodnik po aplikaciji KemVodnik?"}
            </Text>

            <Text style={[styles.promptBody, { color: palette.textSecondary }]}>
              {isWhatsNew && tour
                ? isEn
                  ? tour.summaryEn
                  : tour.summarySl
                : isEn
                  ? "We'll walk you through the live ADR orange plate, Crisis Summary, satellite safety zone map, Kemler decoder, emergency contacts, and Settings in about 1 minute. You can skip at any time."
                  : "V približno minuti vas interaktivno popeljemo skozi ADR oranžno tablo, krizni povzetek, satelitsko skico con, Kemler dekodirnik, nujne številke in Nastavitve. Vodnik lahko kadarkoli preskočite."}
            </Text>

            {isWhatsNew && tour && (
              <ScrollView
                style={styles.highlightsScroll}
                contentContainerStyle={styles.highlightsList}
              >
                {(isEn ? tour.highlightsEn : tour.highlightsSl).map((item, idx) => (
                  <View key={idx} style={styles.highlightRow}>
                    <CheckCircle2
                      size={15}
                      color={palette.tihGreenText}
                      strokeWidth={2.5}
                    />
                    <Text
                      style={[
                        styles.highlightText,
                        { color: palette.textPrimary },
                      ]}
                    >
                      {item}
                    </Text>
                  </View>
                ))}
              </ScrollView>
            )}

            <View style={styles.promptActions}>
              <Pressable
                onPress={() => {
                  if (isWhatsNew && tour) {
                    startWhatsNewTour(tour);
                  } else {
                    startFullTour();
                  }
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
                <Play size={16} color={palette.accentText} strokeWidth={2.6} />
                <Text
                  style={[
                    styles.primaryBtnText,
                    { color: palette.accentText },
                  ]}
                >
                  {isWhatsNew
                    ? isEn
                      ? "Show Where New Features Are"
                      : "Pokaži novosti v aplikaciji"
                    : isEn
                      ? "Start Interactive Tour"
                      : "Začni interaktivni vodnik"}
                </Text>
              </Pressable>

              <Pressable
                onPress={dismissPendingPrompt}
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
                    { color: palette.textSecondary },
                  ]}
                >
                  {isEn
                    ? "Skip (relaunch anytime in Settings)"
                    : "Preskoči (kadarkoli v Nastavitvah)"}
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    );
  }

  // 2. Render root coach card only when ZoneMapCard's native modal isn't hosting it
  if (!isActive || zoneMapModalOpen) return null;

  return <WalkthroughCoachCard />;
}

const styles = StyleSheet.create({
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(5, 9, 15, 0.78)",
    alignItems: "center",
    justifyContent: "center",
    padding: 18,
  },
  promptCard: {
    width: "100%",
    maxWidth: 420,
    borderRadius: 16,
    borderWidth: 2,
    padding: 18,
    gap: 10,
  },
  promptHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  promptIconCircle: {
    width: 44,
    height: 44,
    borderRadius: 12,
    borderWidth: 1.5,
    alignItems: "center",
    justifyContent: "center",
  },
  closeMiniBtn: {
    width: 34,
    height: 34,
    borderRadius: 9,
    borderWidth: 1.2,
    alignItems: "center",
    justifyContent: "center",
  },
  promptKicker: {
    fontSize: 11,
    fontWeight: "900",
    letterSpacing: 0.7,
  },
  promptTitle: {
    fontSize: 20,
    fontWeight: "900",
    lineHeight: 25,
  },
  promptBody: {
    fontSize: 13.5,
    fontWeight: "500",
    lineHeight: 19,
  },
  highlightsScroll: {
    maxHeight: 180,
  },
  highlightsList: {
    gap: 7,
    paddingVertical: 4,
  },
  highlightRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
  },
  highlightText: {
    flex: 1,
    fontSize: 12.5,
    fontWeight: "700",
    lineHeight: 17,
  },
  promptActions: {
    gap: 8,
    marginTop: 6,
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
    fontSize: 15,
    fontWeight: "900",
  },
  secondaryBtn: {
    minHeight: 44,
    borderRadius: 11,
    borderWidth: 1.2,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 12,
  },
  secondaryBtnText: {
    fontSize: 13,
    fontWeight: "800",
  },
  coachOverlayRoot: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: 12,
    zIndex: 1000,
    elevation: 20,
  },
  coachCard: {
    borderRadius: 15,
    borderWidth: 2,
    padding: 13,
    gap: 8,
    shadowColor: "#000000",
    shadowOpacity: 0.45,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 16,
  },
  coachTopRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  coachBadgeWrap: {
    flex: 1,
  },
  coachBadge: {
    fontSize: 11,
    fontWeight: "900",
    letterSpacing: 0.6,
  },
  coachTopActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  iconMiniBtn: {
    width: 30,
    height: 30,
    borderRadius: 8,
    borderWidth: 1.2,
    alignItems: "center",
    justifyContent: "center",
  },
  skipMiniBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    height: 30,
    borderRadius: 8,
    borderWidth: 1.2,
    paddingHorizontal: 9,
  },
  skipMiniText: {
    fontSize: 11.5,
    fontWeight: "800",
  },
  progressTrack: {
    height: 4,
    borderRadius: 2,
    overflow: "hidden",
  },
  progressFill: {
    height: "100%",
    borderRadius: 2,
  },
  coachTitle: {
    fontSize: 16,
    fontWeight: "900",
    lineHeight: 21,
  },
  coachBody: {
    fontSize: 12.8,
    fontWeight: "500",
    lineHeight: 18,
  },
  tryBox: {
    borderRadius: 10,
    borderWidth: 1.2,
    padding: 9,
    gap: 7,
  },
  tryTextRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 7,
  },
  tryText: {
    flex: 1,
    fontSize: 12,
    fontWeight: "800",
    lineHeight: 16,
  },
  demoBtn: {
    alignSelf: "flex-start",
    minHeight: 32,
    borderRadius: 8,
    borderWidth: 1.2,
    paddingHorizontal: 11,
    alignItems: "center",
    justifyContent: "center",
  },
  demoBtnText: {
    fontSize: 12,
    fontWeight: "900",
  },
  coachFooterRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginTop: 2,
  },
  navBackBtn: {
    minHeight: 42,
    borderRadius: 10,
    borderWidth: 1.2,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
    paddingHorizontal: 13,
  },
  navBackText: {
    fontSize: 13,
    fontWeight: "800",
  },
  navNextBtn: {
    flex: 1,
    minHeight: 42,
    borderRadius: 10,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingHorizontal: 14,
  },
  navNextText: {
    fontSize: 14,
    fontWeight: "900",
  },
});
