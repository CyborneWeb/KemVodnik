import React, { useEffect, useRef } from "react";
import {
  Animated,
  Easing,
  LayoutChangeEvent,
  StyleProp,
  StyleSheet,
  Text,
  View,
  ViewStyle,
} from "react-native";
import { Sparkles } from "lucide-react-native";
import { useAppPreferences } from "../preferences/AppPreferencesContext";
import { useTheme } from "../theme/ThemeContext";
import { useWalkthrough } from "../walkthrough/WalkthroughContext";
import type { WalkthroughTargetId } from "../walkthrough/walkthroughLogic";

interface WalkthroughSpotlightProps {
  /** Target identifier matched against `currentStep.targetId` */
  targetId: WalkthroughTargetId;
  /** Callback invoked with the target Y offset so the parent ScrollView/FlatList brings it into view */
  scrollToY?: (y: number) => void;
  /** Top breathing room (in px) preserved above the target when scrolling it into view */
  scrollOffsetTop?: number;
  /** Corner radius of the pulsing highlight ring */
  borderRadius?: number;
  /** Optional short label inside the focus badge */
  badgeLabelSl?: string;
  badgeLabelEn?: string;
  style?: StyleProp<ViewStyle>;
  children: React.ReactNode;
}

/**
 * Wraps a walkthrough-explained section so that when the active tour step
 * targets `targetId`:
 *  1. The parent ScrollView / FlatList smoothly scrolls this component into view.
 *  2. A non-blocking pulsing spotlight ring & small corner badge clearly emphasize it
 *     without shifting layout or intercepting touches.
 */
export function WalkthroughSpotlight({
  targetId,
  scrollToY,
  scrollOffsetTop = 18,
  borderRadius = 16,
  badgeLabelSl = "V FOKUSU",
  badgeLabelEn = "IN FOCUS",
  style,
  children,
}: WalkthroughSpotlightProps) {
  const { palette } = useTheme();
  const { language } = useAppPreferences();
  const { isActive, activeTourKind, currentStep } = useWalkthrough();
  const isEn = language === "en";

  const isHighlighted = isActive && currentStep?.targetId === targetId;
  const activeStepId = currentStep?.id ?? null;

  const layoutYRef = useRef<number | null>(null);
  const scrolledForStepRef = useRef<string | null>(null);
  const scrollTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const scrollToYRef = useRef(scrollToY);
  scrollToYRef.current = scrollToY;

  const pulseAnim = useRef(new Animated.Value(0)).current;

  const scheduleScroll = (stepId: string) => {
    if (!scrollToYRef.current || layoutYRef.current === null) return;
    if (scrolledForStepRef.current === stepId) return;
    scrolledForStepRef.current = stepId;
    if (scrollTimerRef.current) {
      clearTimeout(scrollTimerRef.current);
    }
    const targetY = Math.max(0, layoutYRef.current - scrollOffsetTop);
    scrollTimerRef.current = setTimeout(() => {
      try {
        scrollToYRef.current?.(targetY);
      } catch {
        // Ignore if parent ScrollView already unmounted during rapid transitions
      }
    }, 90);
  };

  useEffect(() => {
    if (!isHighlighted || !activeStepId) {
      scrolledForStepRef.current = null;
      if (scrollTimerRef.current) {
        clearTimeout(scrollTimerRef.current);
        scrollTimerRef.current = null;
      }
      pulseAnim.stopAnimation();
      pulseAnim.setValue(0);
      return;
    }

    scheduleScroll(activeStepId);

    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 1,
          duration: 750,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnim, {
          toValue: 0,
          duration: 750,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ])
    );
    loop.start();

    return () => {
      loop.stop();
      if (scrollTimerRef.current) {
        clearTimeout(scrollTimerRef.current);
        scrollTimerRef.current = null;
      }
    };
  }, [isHighlighted, activeStepId, scrollOffsetTop, pulseAnim]);

  const handleLayout = (event: LayoutChangeEvent) => {
    layoutYRef.current = event.nativeEvent.layout.y;
    if (isHighlighted && activeStepId) {
      scheduleScroll(activeStepId);
    }
  };

  const accentColor =
    activeTourKind === "whats-new" ? palette.infoBorder : palette.accent;
  const accentFill =
    activeTourKind === "whats-new"
      ? "rgba(56, 189, 248, 0.10)"
      : "rgba(255, 130, 0, 0.10)";
  const badgeTextColor =
    activeTourKind === "whats-new" ? "#FFFFFF" : palette.accentText;

  const ringOpacity = pulseAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0.52, 1],
  });

  const ringScale = pulseAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 1.008],
  });

  return (
    <View onLayout={handleLayout} style={[styles.wrap, style]}>
      {children}

      {isHighlighted && (
        <>
          <Animated.View
            pointerEvents="none"
            style={[
              styles.highlightRing,
              {
                borderRadius: borderRadius + 2,
                borderColor: accentColor,
                backgroundColor: accentFill,
                opacity: ringOpacity,
                transform: [{ scale: ringScale }],
              },
            ]}
          />
          <View
            pointerEvents="none"
            style={[
              styles.focusPill,
              {
                backgroundColor: accentColor,
              },
            ]}
          >
            <Sparkles size={10} color={badgeTextColor} strokeWidth={2.8} />
            <Text style={[styles.focusPillText, { color: badgeTextColor }]}>
              {isEn ? badgeLabelEn : badgeLabelSl}
            </Text>
          </View>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: "relative",
  },
  highlightRing: {
    position: "absolute",
    top: -4,
    left: -4,
    right: -4,
    bottom: -4,
    borderWidth: 2.6,
    zIndex: 15,
  },
  focusPill: {
    position: "absolute",
    top: -11,
    right: 10,
    zIndex: 16,
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 2.5,
    borderRadius: 999,
    shadowColor: "#000",
    shadowOpacity: 0.35,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
    elevation: 6,
  },
  focusPillText: {
    fontSize: 9.5,
    fontWeight: "900",
    letterSpacing: 0.7,
  },
});
