import AsyncStorage from "@react-native-async-storage/async-storage";
import { RecentLookup, Substance } from "../types/models";

const RECENTS_STORAGE_KEY = "kemvodnik:recent_lookups";
const MAX_RECENTS = 10;

export async function getRecentLookups(): Promise<RecentLookup[]> {
  try {
    const raw = await AsyncStorage.getItem(RECENTS_STORAGE_KEY);
    if (!raw) {
      return [];
    }
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return [];
    }
    return parsed.slice(0, MAX_RECENTS) as RecentLookup[];
  } catch {
    return [];
  }
}

export async function addRecentLookup(substance: Substance): Promise<RecentLookup[]> {
  const current = await getRecentLookups();
  const entry: RecentLookup = {
    id: substance.id,
    un_number: substance.un_number,
    kemler_hin: substance.kemler_hin,
    name_en: substance.name_en,
    name_sl: substance.name_sl,
    adr_class: substance.adr_class,
    erg_guide_id: substance.erg_guide_id,
    has_polymerization: substance.has_polymerization,
    is_tih_green: substance.is_tih_green,
    viewedAt: Date.now(),
  };

  const next = [entry, ...current.filter((item) => item.id !== substance.id)].slice(
    0,
    MAX_RECENTS
  );

  try {
    await AsyncStorage.setItem(RECENTS_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Non-fatal storage error
  }

  return next;
}

export async function clearRecentLookups(): Promise<void> {
  try {
    await AsyncStorage.removeItem(RECENTS_STORAGE_KEY);
  } catch {
    // Non-fatal storage error
  }
}
