import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  FlatList,
  Keyboard,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useFocusEffect, useRouter } from "expo-router";
import {
  Clock,
  Search,
  Trash2,
  X as XIcon,
  Zap,
} from "lucide-react-native";
import { OrangePlateInput } from "../../src/components/OrangePlateInput";
import {
  SubstanceCardItem,
  SubstanceRowCard,
} from "../../src/components/SubstanceRowCard";
import { WalkthroughSpotlight } from "../../src/components/WalkthroughSpotlight";
import { getKemlerCode, searchSubstances } from "../../src/db/queries";
import {
  addRecentLookup,
  clearRecentLookups,
  getRecentLookups,
} from "../../src/db/recents";
import { useAppPreferences } from "../../src/preferences/AppPreferencesContext";
import { useTheme } from "../../src/theme/ThemeContext";
import { KemlerCode, RecentLookup, SubstanceSearchResult } from "../../src/types/models";
import { useWalkthrough } from "../../src/walkthrough/WalkthroughContext";

const QUICK_UN_PRESETS = [
  { un: "1202", labelSl: "1202 · Dizel/Kurilno olje", labelEn: "1202 · Diesel / Fuel Oil" },
  { un: "1203", labelSl: "1203 · Bencin", labelEn: "1203 · Gasoline / Petrol" },
  { un: "1075", labelSl: "1075 · UNP / Plin", labelEn: "1075 · LPG / Petroleum Gases" },
  { un: "1005", labelSl: "1005 · Amoniak", labelEn: "1005 · Ammonia" },
  { un: "1017", labelSl: "1017 · Klor", labelEn: "1017 · Chlorine" },
  { un: "1830", labelSl: "1830 · Žveplova kislina", labelEn: "1830 · Sulfuric Acid" },
];

export default function HomeSearchScreen() {
  const { palette } = useTheme();
  const { language } = useAppPreferences();
  const {
    isActive: tourActive,
    currentStep: tourStep,
    demoCommand,
    notifyAction,
  } = useWalkthrough();
  const isEn = language === "en";
  const router = useRouter();
  const flatListRef = useRef<FlatList<SubstanceCardItem>>(null);

  const scrollHomeToY = useCallback((y: number) => {
    flatListRef.current?.scrollToOffset({
      offset: Math.max(0, y),
      animated: true,
    });
  }, []);

  useEffect(() => {
    if (tourActive && tourStep?.id === "home-welcome") {
      flatListRef.current?.scrollToOffset({ offset: 0, animated: true });
    }
  }, [tourActive, tourStep?.id]);

  // ADR Orange Plate state
  const [kemlerQuery, setKemlerQuery] = useState("");
  const [unQuery, setUnQuery] = useState("");
  const [decodedKemler, setDecodedKemler] = useState<KemlerCode | null>(null);

  // Text FTS5 search state
  const [textQuery, setTextQuery] = useState("");

  // Results & recents
  const [results, setResults] = useState<SubstanceSearchResult[]>([]);
  const [recents, setRecents] = useState<RecentLookup[]>([]);
  const [isSearching, setIsSearching] = useState(false);

  const searchTokenRef = useRef(0);

  // Walkthrough interactive hooks: support auto-demo fill & detect manual UN input
  useEffect(() => {
    if (demoCommand?.command === "fill-un-1202") {
      setKemlerQuery("");
      setTextQuery("");
      setUnQuery("1202");
    }
  }, [demoCommand]);

  useEffect(() => {
    if (unQuery.trim().length >= 3) {
      notifyAction("home-un-entered");
    }
  }, [unQuery, notifyAction]);

  const hasActiveQuery =
    unQuery.trim().length > 0 ||
    kemlerQuery.trim().length > 0 ||
    textQuery.trim().length > 0;

  // Reload recent lookups whenever the Home tab regains focus
  useFocusEffect(
    useCallback(() => {
      getRecentLookups().then(setRecents);
    }, [])
  );

  // Instant Kemler decoding whenever top Orange Plate box changes
  useEffect(() => {
    const cleaned = kemlerQuery.trim().toUpperCase();
    if (cleaned.length < 2) {
      setDecodedKemler(null);
      return;
    }
    let cancelled = false;
    getKemlerCode(cleaned)
      .then((found) => {
        if (!cancelled) {
          setDecodedKemler(found);
        }
      })
      .catch(() => {
        if (!cancelled) setDecodedKemler(null);
      });
    return () => {
      cancelled = true;
    };
  }, [kemlerQuery]);

  // Debounced zero-latency offline SQLite / FTS5 search (80ms debounce)
  useEffect(() => {
    if (!hasActiveQuery) {
      setResults([]);
      setIsSearching(false);
      return;
    }

    const token = ++searchTokenRef.current;
    setIsSearching(true);

    const timer = setTimeout(async () => {
      try {
        const rows = await searchSubstances({
          unQuery,
          kemlerQuery,
          textQuery,
          limit: 50,
        });
        if (searchTokenRef.current === token) {
          setResults(rows);
        }
      } catch (err) {
        console.warn("[KemVodnik Search] Query failed:", err);
        if (searchTokenRef.current === token) {
          setResults([]);
        }
      } finally {
        if (searchTokenRef.current === token) {
          setIsSearching(false);
        }
      }
    }, 80);

    return () => clearTimeout(timer);
  }, [unQuery, kemlerQuery, textQuery, hasActiveQuery]);

  const handleOpenSubstance = useCallback(
    (item: SubstanceCardItem) => {
      Keyboard.dismiss();
      notifyAction("home-substance-opened");
      // Persist into recent lookups asynchronously (don't block navigation)
      addRecentLookup({
        id: item.id,
        un_number: item.un_number,
        name_en: item.name_en,
        name_sl: item.name_sl,
        adr_class: item.adr_class,
        classification_code: null,
        packing_group: item.packing_group ?? null,
        labels: null,
        kemler_hin: item.kemler_hin,
        tunnel_code: item.tunnel_code ?? null,
        erg_guide_id: item.erg_guide_id,
        has_polymerization: item.has_polymerization,
        is_tih_green: item.is_tih_green,
      }).then(setRecents);

      router.push({
        pathname: "/substance/[id]",
        params: { id: String(item.id) },
      });
    },
    [router, notifyAction]
  );

  const handleClearPlate = useCallback(() => {
    setKemlerQuery("");
    setUnQuery("");
    setDecodedKemler(null);
  }, []);

  const handleClearAll = useCallback(() => {
    setKemlerQuery("");
    setUnQuery("");
    setTextQuery("");
    setDecodedKemler(null);
  }, []);

  const handleClearRecents = useCallback(async () => {
    await clearRecentLookups();
    setRecents([]);
  }, []);

  const handleQuickPreset = useCallback((un: string) => {
    setKemlerQuery("");
    setTextQuery("");
    setUnQuery(un);
  }, []);

  const listData: SubstanceCardItem[] = hasActiveQuery ? results : recents;

  const renderHeader = () => (
    <View style={styles.headerContainer}>
      {/* Interactive ADR Orange Plate Input */}
      <WalkthroughSpotlight
        targetId="home-adr-plate"
        scrollToY={scrollHomeToY}
        scrollOffsetTop={10}
        borderRadius={16}
        badgeLabelSl="ADR TABLA"
        badgeLabelEn="ADR PLATE"
      >
        <OrangePlateInput
          kemlerValue={kemlerQuery}
          unValue={unQuery}
          onChangeKemler={(val) => {
            setKemlerQuery(val);
          }}
          onChangeUn={(val) => {
            setUnQuery(val);
          }}
          onClear={handleClearPlate}
          decodedKemler={decodedKemler}
        />
      </WalkthroughSpotlight>

      {/* Glove-Friendly FTS5 Text Search Bar */}
      <WalkthroughSpotlight
        targetId="home-search"
        scrollToY={scrollHomeToY}
        scrollOffsetTop={10}
        borderRadius={14}
        badgeLabelSl="ISKANJE"
        badgeLabelEn="SEARCH"
      >
      <View style={styles.searchSection}>
        <Text style={[styles.sectionLabel, { color: palette.textSecondary }]}>
          {isEn
            ? "SEARCH BY SUBSTANCE NAME OR NUMBER"
            : "ISKANJE PO IMENU SNOVI ALI ŠTEVILKI"}
        </Text>
        <View
          style={[
            styles.searchBar,
            {
              backgroundColor: palette.surface,
              borderColor: textQuery ? palette.accent : palette.borderStrong,
            },
          ]}
        >
          <Search size={22} color={palette.textMuted} strokeWidth={2.4} />
          <TextInput
            value={textQuery}
            onChangeText={setTextQuery}
            placeholder={
              isEn
                ? "e.g. ammonia, chlorine, sulfuric acid, diesel, 1203..."
                : "npr. amoniak, klor, zveplova, kurilno olje, 1203..."
            }
            placeholderTextColor={palette.textMuted}
            autoCorrect={false}
            autoCapitalize="none"
            returnKeyType="search"
            style={[styles.searchInput, { color: palette.textPrimary }]}
            accessibilityLabel={
              isEn
                ? "Search hazardous substance by name or UN number"
                : "Iskanje nevarne snovi po imenu ali UN številu"
            }
          />
          {textQuery.length > 0 && (
            <Pressable
              onPress={() => setTextQuery("")}
              style={[
                styles.clearSearchBtn,
                { backgroundColor: palette.surfaceElevated },
              ]}
              accessibilityRole="button"
              accessibilityLabel={isEn ? "Clear search input" : "Počisti iskalno polje"}
              hitSlop={6}
            >
              <XIcon size={18} color={palette.textPrimary} strokeWidth={2.5} />
            </Pressable>
          )}
        </View>
      </View>
      </WalkthroughSpotlight>

      {/* Quick Field Presets when idle */}
      {!hasActiveQuery && (
        <View style={styles.presetsSection}>
          <View style={styles.sectionHeaderRow}>
            <View style={styles.sectionTitleWithIcon}>
              <Zap size={14} color={palette.accent} strokeWidth={2.5} />
              <Text style={[styles.sectionLabel, { color: palette.textSecondary }]}>
                {isEn ? "COMMON INCIDENTS" : "POGOSTE INTERVENCIJE"}
              </Text>
            </View>
          </View>
          <View style={styles.presetGrid}>
            {QUICK_UN_PRESETS.map((preset) => (
              <Pressable
                key={preset.un}
                onPress={() => handleQuickPreset(preset.un)}
                style={({ pressed }) => [
                  styles.presetChip,
                  {
                    backgroundColor: pressed
                      ? palette.surfacePressed
                      : palette.surface,
                    borderColor: palette.borderStrong,
                  },
                ]}
                accessibilityRole="button"
              >
                <Text
                  style={[styles.presetChipText, { color: palette.textPrimary }]}
                  numberOfLines={1}
                >
                  {isEn ? preset.labelEn : preset.labelSl}
                </Text>
              </Pressable>
            ))}
          </View>
        </View>
      )}

      {/* Results / Recents Section Header */}
      <View style={styles.sectionHeaderRow}>
        {hasActiveQuery ? (
          <Text style={[styles.sectionLabel, { color: palette.textSecondary }]}>
            {isSearching
              ? isEn
                ? "SEARCHING..."
                : "ISKANJE..."
              : `${isEn ? "RESULTS" : "REZULTATI"} (${results.length}${
                  results.length === 50 ? "+" : ""
                })`}
          </Text>
        ) : (
          <>
            <View style={styles.sectionTitleWithIcon}>
              <Clock size={14} color={palette.textMuted} strokeWidth={2.4} />
              <Text style={[styles.sectionLabel, { color: palette.textSecondary }]}>
                {isEn
                  ? `RECENT LOOKUPS (${recents.length})`
                  : `ZADNJI OGLEDI (${recents.length})`}
              </Text>
            </View>
            {recents.length > 0 && (
              <Pressable
                onPress={handleClearRecents}
                style={({ pressed }) => [
                  styles.clearRecentsBtn,
                  {
                    backgroundColor: pressed
                      ? palette.surfacePressed
                      : "transparent",
                  },
                ]}
                accessibilityRole="button"
                accessibilityLabel={isEn ? "Clear recent lookups" : "Počisti zadnje oglede"}
                hitSlop={6}
              >
                <Trash2 size={14} color={palette.textMuted} strokeWidth={2.2} />
                <Text style={[styles.clearRecentsText, { color: palette.textMuted }]}>
                  {isEn ? "Clear" : "Počisti"}
                </Text>
              </Pressable>
            )}
          </>
        )}
      </View>
    </View>
  );

  const renderEmpty = () => {
    if (hasActiveQuery && !isSearching) {
      return (
        <View
          style={[
            styles.emptyCard,
            { backgroundColor: palette.surface, borderColor: palette.border },
          ]}
        >
          <Text style={[styles.emptyTitle, { color: palette.textPrimary }]}>
            {isEn ? "No substances found" : "Ni najdenih snovi"}
          </Text>
          <Text style={[styles.emptySubtitle, { color: palette.textMuted }]}>
            {isEn
              ? "Check the UN number, Kemler code, or try searching with the Slovenian or English name."
              : "Preverite UN število, Kemler kodo ali poskusite z angleškim imenom snovi."}
          </Text>
          <Pressable
            onPress={handleClearAll}
            style={[styles.resetBtn, { backgroundColor: palette.accent }]}
            accessibilityRole="button"
          >
            <Text style={[styles.resetBtnText, { color: palette.accentText }]}>
              {isEn ? "Clear all filters" : "Počisti vse filtre"}
            </Text>
          </Pressable>
        </View>
      );
    }

    if (!hasActiveQuery && recents.length === 0) {
      return (
        <View
          style={[
            styles.emptyCard,
            { backgroundColor: palette.surface, borderColor: palette.border },
          ]}
        >
          <Text style={[styles.emptyTitle, { color: palette.textPrimary }]}>
            {isEn ? "No recent lookups yet" : "Še nimate zadnjih ogledov"}
          </Text>
          <Text style={[styles.emptySubtitle, { color: palette.textMuted }]}>
            {isEn
              ? "Enter a Kemler code or 4-digit UN number on the orange plate, or search by substance name."
              : "Vnesite Kemler ali 4-mestno UN število na oranžni tabli ali poiščite snov po imenu."}
          </Text>
        </View>
      );
    }

    return null;
  };

  return (
    <FlatList
      ref={flatListRef}
      data={listData}
      keyExtractor={(item) => `${hasActiveQuery ? "res" : "rec"}-${item.id}`}
      renderItem={({ item }) => (
        <SubstanceRowCard
          item={item}
          onPress={() => handleOpenSubstance(item)}
        />
      )}
      ListHeaderComponent={renderHeader()}
      ListEmptyComponent={renderEmpty() ?? undefined}
      ItemSeparatorComponent={() => <View style={styles.separator} />}
      contentContainerStyle={[
        styles.listContent,
        { backgroundColor: palette.background },
        tourActive && { paddingBottom: 260 },
      ]}
      style={{ backgroundColor: palette.background }}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      initialNumToRender={12}
      maxToRenderPerBatch={15}
      windowSize={7}
    />
  );
}

const styles = StyleSheet.create({
  listContent: {
    paddingHorizontal: 14,
    paddingTop: 12,
    paddingBottom: 32,
    flexGrow: 1,
  },
  headerContainer: {
    gap: 14,
    marginBottom: 10,
  },
  searchSection: {
    gap: 6,
  },
  sectionLabel: {
    fontSize: 12,
    fontWeight: "800",
    letterSpacing: 1,
  },
  searchBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingLeft: 14,
    paddingRight: 8,
    minHeight: 54,
    borderRadius: 12,
    borderWidth: 2,
  },
  searchInput: {
    flex: 1,
    fontSize: 16,
    fontWeight: "600",
    paddingVertical: 10,
  },
  clearSearchBtn: {
    width: 38,
    height: 38,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  presetsSection: {
    gap: 8,
  },
  presetGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  presetChip: {
    minHeight: 42,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1.5,
    justifyContent: "center",
  },
  presetChipText: {
    fontSize: 13,
    fontWeight: "700",
  },
  sectionHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 2,
  },
  sectionTitleWithIcon: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  clearRecentsBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 6,
    borderRadius: 6,
  },
  clearRecentsText: {
    fontSize: 12,
    fontWeight: "700",
  },
  separator: {
    height: 10,
  },
  emptyCard: {
    borderRadius: 12,
    borderWidth: 1.5,
    padding: 20,
    alignItems: "center",
    gap: 8,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: "800",
    textAlign: "center",
  },
  emptySubtitle: {
    fontSize: 13,
    fontWeight: "500",
    textAlign: "center",
    lineHeight: 19,
  },
  resetBtn: {
    marginTop: 6,
    minHeight: 48,
    paddingHorizontal: 20,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  resetBtnText: {
    fontSize: 14,
    fontWeight: "800",
  },
});
