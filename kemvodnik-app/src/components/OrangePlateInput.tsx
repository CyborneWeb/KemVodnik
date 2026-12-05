import React, { useRef } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { RotateCcw } from "lucide-react-native";
import { useAppPreferences } from "../preferences/AppPreferencesContext";
import { useTheme } from "../theme/ThemeContext";
import { KemlerCode, hasKemlerWaterX, pickLocalized } from "../types/models";
import { HazardBadge } from "./HazardBadge";

interface OrangePlateInputProps {
  kemlerValue: string;
  unValue: string;
  onChangeKemler: (val: string) => void;
  onChangeUn: (val: string) => void;
  onClear: () => void;
  decodedKemler: KemlerCode | null;
}

/**
 * Interactive replica of the European ADR Orange Hazard Identification Plate.
 * - Top half: Hazard Identification Number (Kemler / HIN) with quick 'X' glove toggle
 * - Bottom half: 4-digit UN Number (preserving leading zeros like 0004)
 */
export function OrangePlateInput({
  kemlerValue,
  unValue,
  onChangeKemler,
  onChangeUn,
  onClear,
  decodedKemler,
}: OrangePlateInputProps) {
  const { palette } = useTheme();
  const { language } = useAppPreferences();
  const isEn = language === "en";
  const unInputRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  const kemlerInputRef = useRef<React.ComponentRef<typeof TextInput>>(null);

  const hasAnyInput = kemlerValue.length > 0 || unValue.length > 0;
  const hasXPrefix = hasKemlerWaterX(kemlerValue);
  const kemlerReactsWithWater =
    hasXPrefix || Boolean(decodedKemler && decodedKemler.reacts_with_water === 1);

  const handleKemlerChange = (raw: string) => {
    const cleaned = raw.toUpperCase().replace(/[^X0-9.A-Z]/g, "").slice(0, 5);
    onChangeKemler(cleaned);
  };

  const handleUnChange = (raw: string) => {
    const cleaned = raw.replace(/[^0-9]/g, "").slice(0, 4);
    onChangeUn(cleaned);
  };

  const handleToggleX = () => {
    if (hasXPrefix) {
      onChangeKemler(kemlerValue.slice(1));
    } else {
      onChangeKemler(`X${kemlerValue}`.slice(0, 5));
    }
    kemlerInputRef.current?.focus();
  };

  return (
    <View style={styles.wrapper}>
      {/* Plate Header Row */}
      <View style={styles.headerRow}>
        <Text style={[styles.sectionLabel, { color: palette.textSecondary }]}>
          {isEn ? "ADR ORANGE PLATE" : "ADR ORANŽNA TABLA"}
        </Text>
        {hasAnyInput ? (
          <Pressable
            onPress={onClear}
            style={({ pressed }) => [
              styles.clearBtn,
              {
                backgroundColor: pressed ? palette.surfacePressed : palette.surfaceElevated,
                borderColor: palette.borderStrong,
              },
            ]}
            accessibilityRole="button"
            accessibilityLabel={isEn ? "Clear ADR plate" : "Počisti ADR tablo"}
            hitSlop={6}
          >
            <RotateCcw size={15} color={palette.textPrimary} strokeWidth={2.4} />
            <Text style={[styles.clearBtnText, { color: palette.textPrimary }]}>
              {isEn ? "Clear" : "Počisti"}
            </Text>
          </Pressable>
        ) : (
          <Text style={[styles.hintLabel, { color: palette.textMuted }]}>
            {isEn ? "Tap field to enter" : "Tapni polje za vnos"}
          </Text>
        )}
      </View>

      {/* Authentic European ADR Orange Plate */}
      <View
        style={[
          styles.plateOuter,
          {
            backgroundColor: palette.adrOrange,
            borderColor: palette.adrPlateBorder,
          },
        ]}
      >
        {/* TOP HALF: Kemler / HIN */}
        <Pressable
          onPress={() => kemlerInputRef.current?.focus()}
          style={[
            styles.plateHalf,
            styles.plateTopHalf,
            { borderBottomColor: palette.adrPlateBorder },
          ]}
        >
          <Text style={[styles.fieldTag, { color: palette.adrPlatePlaceholder }]}>
            KEMLER / HIN
          </Text>

          <View style={styles.topInputRow}>
            {/* Glove-friendly 48x48dp 'X' prefix toggle for water-reactive HIN codes */}
            <Pressable
              onPress={handleToggleX}
              style={({ pressed }) => [
                styles.xToggleBtn,
                {
                  backgroundColor: hasXPrefix
                    ? palette.dangerSolid
                    : pressed
                      ? "rgba(0,0,0,0.28)"
                      : "rgba(0,0,0,0.14)",
                  borderColor: palette.adrPlateBorder,
                },
              ]}
              accessibilityRole="button"
              accessibilityLabel={
                isEn
                  ? "Toggle X prefix for water reaction"
                  : "Preklopi predpono X za reakcijo z vodo"
              }
              accessibilityState={{ selected: hasXPrefix }}
            >
              <Text
                style={[
                  styles.xToggleText,
                  { color: hasXPrefix ? "#FFFFFF" : palette.adrPlateText },
                ]}
              >
                X
              </Text>
            </Pressable>

            <TextInput
              ref={kemlerInputRef}
              value={kemlerValue}
              onChangeText={handleKemlerChange}
              placeholder="33"
              placeholderTextColor="rgba(9, 9, 9, 0.28)"
              autoCapitalize="characters"
              autoCorrect={false}
              keyboardType="default"
              returnKeyType="next"
              onSubmitEditing={() => unInputRef.current?.focus()}
              maxLength={5}
              style={[styles.plateInput, { color: palette.adrPlateText }]}
              accessibilityLabel={
                isEn
                  ? "Kemler or HIN hazard identification number"
                  : "Kemlerjeva ali HIN številka nevarnosti"
              }
            />

            {/* Right spacer to visually center text relative to the X button */}
            <View style={styles.xSpacer} />
          </View>
        </Pressable>

        {/* BOTTOM HALF: 4-Digit UN Number */}
        <Pressable
          onPress={() => unInputRef.current?.focus()}
          style={styles.plateHalf}
        >
          <Text style={[styles.fieldTag, { color: palette.adrPlatePlaceholder }]}>
            {isEn ? "UN NUMBER (4 DIGITS)" : "UN ŠTEVILO (4 ŠTEVKE)"}
          </Text>
          <TextInput
            ref={unInputRef}
            value={unValue}
            onChangeText={handleUnChange}
            placeholder="1203"
            placeholderTextColor="rgba(9, 9, 9, 0.28)"
            keyboardType="number-pad"
            autoCorrect={false}
            returnKeyType="search"
            maxLength={4}
            style={[styles.plateInput, { color: palette.adrPlateText }]}
            accessibilityLabel={isEn ? "4-digit UN number" : "Štirimestno UN število"}
          />
        </Pressable>
      </View>

      {/* Instant Live Kemler Code Decoding Strip */}
      {(decodedKemler || hasXPrefix) && (
        <View style={styles.kemlerFeedback}>
          {kemlerReactsWithWater && <HazardBadge variant="water" />}
          {decodedKemler && (
            <View
              style={[
                styles.kemlerCard,
                {
                  backgroundColor: palette.surface,
                  borderColor: kemlerReactsWithWater
                    ? palette.dangerBorder
                    : palette.borderStrong,
                },
              ]}
            >
              <Text style={[styles.kemlerCardTitle, { color: palette.accent }]}>
                Kemler {decodedKemler.code}:
              </Text>
              <Text style={[styles.kemlerCardDesc, { color: palette.textPrimary }]}>
                {pickLocalized(
                  decodedKemler.description_sl,
                  decodedKemler.description_en,
                  language
                )}
              </Text>
            </View>
          )}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    gap: 8,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    minHeight: 36,
  },
  sectionLabel: {
    fontSize: 12,
    fontWeight: "800",
    letterSpacing: 1.1,
  },
  hintLabel: {
    fontSize: 12,
    fontWeight: "600",
  },
  clearBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 12,
    minHeight: 36,
    borderRadius: 8,
    borderWidth: 1.5,
  },
  clearBtnText: {
    fontSize: 13,
    fontWeight: "700",
  },
  plateOuter: {
    borderWidth: 5,
    borderRadius: 12,
    overflow: "hidden",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 8,
    elevation: 6,
  },
  plateHalf: {
    minHeight: 82,
    paddingHorizontal: 12,
    paddingTop: 6,
    paddingBottom: 8,
    justifyContent: "center",
  },
  plateTopHalf: {
    borderBottomWidth: 5,
  },
  fieldTag: {
    fontSize: 10,
    fontWeight: "900",
    letterSpacing: 1,
    marginBottom: 2,
  },
  topInputRow: {
    flexDirection: "row",
    alignItems: "center",
  },
  xToggleBtn: {
    width: 48,
    height: 48,
    borderRadius: 8,
    borderWidth: 2,
    alignItems: "center",
    justifyContent: "center",
  },
  xToggleText: {
    fontSize: 22,
    fontWeight: "900",
  },
  xSpacer: {
    width: 48,
  },
  plateInput: {
    flex: 1,
    textAlign: "center",
    fontSize: 40,
    fontWeight: "900",
    letterSpacing: 4,
    paddingVertical: 0,
    minHeight: 52,
  },
  kemlerFeedback: {
    gap: 6,
    marginTop: 2,
  },
  kemlerCard: {
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1.5,
    gap: 2,
  },
  kemlerCardTitle: {
    fontSize: 12,
    fontWeight: "800",
    letterSpacing: 0.5,
    textTransform: "uppercase",
  },
  kemlerCardDesc: {
    fontSize: 14,
    fontWeight: "600",
    lineHeight: 20,
  },
});
