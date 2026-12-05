/**
 * TypeScript models matching the offline SQLite schema (`assets/db/kemvodnik.db`).
 *
 * All UI text is in Slovenian. Database text prefers `*_sl` and gracefully falls
 * back to `*_en` whenever a Slovenian translation is empty or null.
 */

export interface Substance {
  id: number;
  un_number: string; // 4-char TEXT preserving leading zeros (e.g. '0004')
  name_en: string;
  name_sl: string;
  adr_class: string | null;
  classification_code: string | null;
  packing_group: string | null;
  labels: string | null;
  kemler_hin: string | null;
  tunnel_code: string | null;
  erg_guide_id: number;
  has_polymerization: number; // 0 | 1
  is_tih_green: number; // 0 | 1
}

export interface ErgGuide {
  guide_number: number;
  title_en: string;
  title_sl: string;
  hazards_fire_en: string;
  hazards_fire_sl: string;
  hazards_health_en: string;
  hazards_health_sl: string;
  public_safety_en: string;
  public_safety_sl: string;
  protective_clothing_en: string;
  protective_clothing_sl: string;
  evacuation_en: string;
  evacuation_sl: string;
  response_fire_en: string;
  response_fire_sl: string;
  response_spill_en: string;
  response_spill_sl: string;
  first_aid_en: string;
  first_aid_sl: string;
}

export interface ErgGreenDistance {
  id: number;
  un_number: string;
  material_name_en: string;
  material_name_sl: string;
  when_spilled_in_water: number; // 0 | 1
  small_isolate_m: number | null;
  small_day_km: number | null;
  small_night_km: number | null;
  large_isolate_m: number | null;
  large_day_km: number | null;
  large_night_km: number | null;
  generated_gases_en: string;
  generated_gases_sl: string;
}

export interface KemlerCode {
  code: string;
  description_en: string;
  description_sl: string;
  reacts_with_water: number; // 0 | 1
}

export interface SubstanceSearchResult extends Substance {
  kemler_reacts_with_water?: number | null;
}

export interface SubstanceDetail {
  substance: Substance;
  guide: ErgGuide | null;
  kemler: KemlerCode | null;
  greenDistances: ErgGreenDistance[];
}

export interface RecentLookup {
  id: number;
  un_number: string;
  kemler_hin: string | null;
  name_en: string;
  name_sl: string;
  adr_class: string | null;
  erg_guide_id: number;
  has_polymerization: number;
  is_tih_green: number;
  viewedAt: number;
}

export type ContentLanguage = "sl" | "en";

/**
 * Pick localized text for the requested content language (`sl` default, or `en` original ERG).
 * Gracefully falls back to the other language whenever the preferred translation is empty or null.
 */
export function pickLocalized(
  sl: string | null | undefined,
  en: string | null | undefined,
  lang: ContentLanguage = "sl"
): string {
  const slTrim = sl?.trim();
  const enTrim = en?.trim();
  if (lang === "en") {
    return enTrim || slTrim || "";
  }
  return slTrim || enTrim || "";
}

/**
 * Returns true if the Kemler/HIN code carries the 'X' dangerous water-reactivity prefix.
 */
export function hasKemlerWaterX(kemlerHin: string | null | undefined): boolean {
  if (!kemlerHin) {
    return false;
  }
  return kemlerHin.trim().toUpperCase().startsWith("X");
}

/**
 * Strip Slovenian/Latin diacritics (č, š, ž, ć, đ, etc.) for diacritic-insensitive matching.
 */
export function stripDiacritics(input: string): string {
  return input
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D");
}
