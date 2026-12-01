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
  Database,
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
import { DatabaseStats, getDatabaseStats } from "../../src/db/database";
import { getKemlerCode, searchSubstances } from "../../src/db/queries";
import {
  addRecentLookup,
  clearRecentLookups,
  getRecentLookups,
} from "../../src/db/recents";
import { useTheme } from "../../src/theme/ThemeContext";
import { KemlerCode, RecentLookup, SubstanceSearchResult } from "../../src/types/models";

const QUICK_UN_PRESETS = [
  { un: "1202", label: "1202 · Dizel/Kurilno olje" },
  { un: "1203", label: "1203 · Bencin" },
  { un: "1075", label: "1075 · UNP / Plin" },
  { un: "1005", label: "1005 · Amoniak (TIH)" },
  { un: "1017", label: "1017 · Klor (TIH)" },
  { un: "1830", label: "1830 · Žveplova kislina" },
];

export default function HomeSearchScreen() {
  const { palette } = useTheme();
  const router = useRouter();

  // ADR Orange Plate state
  const [kemlerQuery, setKemlerQuery] = useState("");
  const [unQuery, setUnQuery] = useState("");
  const [decodedKemler, setDecodedKemler] = useState<KemlerCode | null>(null);

  // Text FTS5 search state
  const [textQuery, setTextQuery] = useState("");

  // Results & recents
  const [results, setResults] = useState<SubstanceSearchResult[]>([]);
  const [recents, setRecents] = useState<RecentLookup[]>([]);
  const [searchLatencyMs, setSearchLatencyMs] = useState<number | null>(null);
  const [isSearching, setIsSearching] = useState(false);
  const [dbStats, setDbStats] = useState<DatabaseStats | null>(null);

  const searchTokenRef = useRef(0);

  const hasActiveQuery =
    unQuery.trim().length > 0 ||
    kemlerQuery.trim().length > 0 ||
    textQuery.trim().length > 0;

  // Load offline DB statistics once
  useEffect(() => {
    getDatabaseStats()
      .then(setDbStats)
      .catch(() => {});
  }, []);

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
      setSearchLatencyMs(null);
      setIsSearching(false);
      return;
    }

    const token = ++searchTokenRef.current;
    setIsSearching(true);

    const timer = setTimeout(async () => {
      const started = Date.now();
      try {
        const rows = await searchSubstances({
          unQuery,
          kemlerQuery,
          textQuery,
          limit: 50,
        });
        if (searchTokenRef.current === token) {
          setResults(rows);
          setSearchLatencyMs(Date.now() - started);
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
    [router]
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
      {/* Offline Status Pill */}
      <View
        style={[
          styles.offlineBar,
          { backgroundColor: palette.surface, borderColor: palette.border },
        ]}
      >
        <Database size={14} color={palette.tihGreenBorder} strokeWidth={2.4} />
        <Text style={[styles.offlineText, { color: palette.textSecondary }]}>
          {dbStats
            ? `Baza brez povezave · ${dbStats.substancesCount} vnosov (${dbStats.uniqueUnCount} UN) · ${dbStats.guidesCount} ERG vodičev`
            : "Baza brez povezave pripravljena"}
        </Text>
      </View>

      {/* Interactive ADR Orange Plate Input */}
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

      {/* Glove-Friendly FTS5 Text Search Bar */}
      <View style={styles.searchSection}>
        <Text style={[styles.sectionLabel, { color: palette.textSecondary }]}>
          ISKANJE PO IMENU SNOVI ALI ŠTEVILKI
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
            placeholder="npr. amoniak, klor, zveplova, kurilno olje, 1203..."
            placeholderTextColor={palette.textMuted}
            autoCorrect={false}
            autoCapitalize="none"
            returnKeyType="search"
            style={[styles.searchInput, { color: palette.textPrimary }]}
            accessibilityLabel="Iskanje nevarne snovi po imenu ali UN številu"
          />
          {textQuery.length > 0 && (
            <Pressable
              onPress={() => setTextQuery("")}
              style={[
                styles.clearSearchBtn,
                { backgroundColor: palette.surfaceElevated },
              ]}
              accessibilityRole="button"
              accessibilityLabel="Počisti iskalno polje"
              hitSlop={6}
            >
              <XIcon size={18} color={palette.textPrimary} strokeWidth={2.5} />
            </Pressable>
          )}
        </View>
      </View>

      {/* Quick Field Presets when idle */}
      {!hasActiveQuery && (
        <View style={styles.presetsSection}>
          <View style={styles.sectionHeaderRow}>
            <View style={styles.sectionTitleWithIcon}>
              <Zap size={14} color={palette.accent} strokeWidth={2.5} />
              <Text style={[styles.sectionLabel, { color: palette.textSecondary }]}>
                POGOSTE INTERVENCIJE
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
                  {preset.label}
                </Text>
              </Pressable>
            ))}
          </View>
        </View>
      )}

      {/* Results / Recents Section Header */}
      <View style={styles.sectionHeaderRow}>
        {hasActiveQuery ? (
          <>
            <Text style={[styles.sectionLabel, { color: palette.textSecondary }]}>
              {isSearching
                ? "ISKANJE..."
                : `REZULTATI (${results.length}${results.length === 50 ? "+" : ""})`}
            </Text>
            {searchLatencyMs !== null && !isSearching && (
              <Text style={[styles.latencyText, { color: palette.textMuted }]}>
                {searchLatencyMs} ms · brez povezave
              </Text>
            )}
          </>
        ) : (
          <>
            <View style={styles.sectionTitleWithIcon}>
              <Clock size={14} color={palette.textMuted} strokeWidth={2.4} />
              <Text style={[styles.sectionLabel, { color: palette.textSecondary }]}>
                ZADNJI OGLEDI ({recents.length})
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
                accessibilityLabel="Počisti zadnje oglede"
                hitSlop={6}
              >
                <Trash2 size={14} color={palette.textMuted} strokeWidth={2.2} />
                <Text style={[styles.clearRecentsText, { color: palette.textMuted }]}>
                  Počisti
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
            Ni najdenih snovi
          </Text>
          <Text style={[styles.emptySubtitle, { color: palette.textMuted }]}>
            Preverite UN število, Kemler kodo ali poskusite z angleškim imenom snovi.
          </Text>
          <Pressable
            onPress={handleClearAll}
            style={[styles.resetBtn, { backgroundColor: palette.accent }]}
            accessibilityRole="button"
          >
            <Text style={[styles.resetBtnText, { color: palette.accentText }]}>
              Počisti vse filtre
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
            Še nimate zadnjih ogledov
          </Text>
          <Text style={[styles.emptySubtitle, { color: palette.textMuted }]}>
            Vnesite Kemler ali 4-mestno UN število na oranžni tabli ali poiščite snov po imenu.
          </Text>
        </View>
      );
    }

    return null;
  };

  return (
    <FlatList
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
  offlineBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
  },
  offlineText: {
    fontSize: 12,
    fontWeight: "700",
    flex: 1,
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
  latencyText: {
    fontSize: 11,
    fontWeight: "600",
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
