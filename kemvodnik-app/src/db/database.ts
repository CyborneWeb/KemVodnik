import AsyncStorage from "@react-native-async-storage/async-storage";
import * as SQLite from "expo-sqlite";

const DB_NAME = "kemvodnik.db";
const DB_VERSION_KEY = "kemvodnik:bundled_db_version";
// Bump this version whenever assets/db/kemvodnik.db is rebuilt with new data/translations
const DB_BUNDLED_VERSION = "2026.01-erg2024-adr2025-sl-v2";

// Static require so Metro bundles assets/db/kemvodnik.db (enabled via metro.config.js)
// eslint-disable-next-line @typescript-eslint/no-require-imports
const BUNDLED_DB_ASSET: number = require("../../assets/db/kemvodnik.db");

let dbInstance: SQLite.SQLiteDatabase | null = null;
let initPromise: Promise<SQLite.SQLiteDatabase> | null = null;

/**
 * Fallback runtime seed used ONLY if the bundled asset database is somehow empty
 * or unreadable (mirrors scripts/create_mock_db.py with 5 critical substances).
 */
async function ensureFallbackSeedIfEmpty(db: SQLite.SQLiteDatabase): Promise<void> {
  const tableCheck = await db.getFirstAsync<{ name: string }>(
    "SELECT name FROM sqlite_master WHERE type='table' AND name='substances';"
  );

  if (tableCheck) {
    const countRow = await db.getFirstAsync<{ cnt: number }>(
      "SELECT COUNT(*) AS cnt FROM substances;"
    );
    if (countRow && countRow.cnt > 0) {
      return;
    }
  }

  await db.execAsync(`
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS erg_guides (
      guide_number INTEGER PRIMARY KEY,
      title_en TEXT NOT NULL,
      title_sl TEXT NOT NULL DEFAULT '',
      hazards_fire_en TEXT NOT NULL DEFAULT '',
      hazards_fire_sl TEXT NOT NULL DEFAULT '',
      hazards_health_en TEXT NOT NULL DEFAULT '',
      hazards_health_sl TEXT NOT NULL DEFAULT '',
      public_safety_en TEXT NOT NULL DEFAULT '',
      public_safety_sl TEXT NOT NULL DEFAULT '',
      protective_clothing_en TEXT NOT NULL DEFAULT '',
      protective_clothing_sl TEXT NOT NULL DEFAULT '',
      evacuation_en TEXT NOT NULL DEFAULT '',
      evacuation_sl TEXT NOT NULL DEFAULT '',
      response_fire_en TEXT NOT NULL DEFAULT '',
      response_fire_sl TEXT NOT NULL DEFAULT '',
      response_spill_en TEXT NOT NULL DEFAULT '',
      response_spill_sl TEXT NOT NULL DEFAULT '',
      first_aid_en TEXT NOT NULL DEFAULT '',
      first_aid_sl TEXT NOT NULL DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS kemler_codes (
      code TEXT PRIMARY KEY,
      description_en TEXT NOT NULL,
      description_sl TEXT NOT NULL DEFAULT '',
      reacts_with_water BOOLEAN NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS substances (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      un_number TEXT NOT NULL,
      name_en TEXT NOT NULL,
      name_sl TEXT NOT NULL DEFAULT '',
      adr_class TEXT,
      classification_code TEXT,
      packing_group TEXT,
      labels TEXT,
      kemler_hin TEXT,
      tunnel_code TEXT,
      erg_guide_id INTEGER NOT NULL,
      has_polymerization BOOLEAN NOT NULL DEFAULT 0,
      is_tih_green BOOLEAN NOT NULL DEFAULT 0,
      FOREIGN KEY (erg_guide_id) REFERENCES erg_guides(guide_number)
    );

    CREATE TABLE IF NOT EXISTS erg_green_distances (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      un_number TEXT NOT NULL,
      material_name_en TEXT NOT NULL,
      material_name_sl TEXT NOT NULL DEFAULT '',
      when_spilled_in_water BOOLEAN NOT NULL DEFAULT 0,
      small_isolate_m INTEGER,
      small_day_km REAL,
      small_night_km REAL,
      large_isolate_m INTEGER,
      large_day_km REAL,
      large_night_km REAL,
      generated_gases_en TEXT NOT NULL DEFAULT '',
      generated_gases_sl TEXT NOT NULL DEFAULT ''
    );

    CREATE VIRTUAL TABLE IF NOT EXISTS substances_fts USING fts5(
      un_number,
      name_en,
      name_sl,
      kemler_hin,
      content='substances',
      content_rowid='id',
      tokenize='unicode61 remove_diacritics 2'
    );

    CREATE TRIGGER IF NOT EXISTS substances_ai AFTER INSERT ON substances BEGIN
      INSERT INTO substances_fts(rowid, un_number, name_en, name_sl, kemler_hin)
      VALUES (new.id, new.un_number, new.name_en, new.name_sl, COALESCE(new.kemler_hin, ''));
    END;

    INSERT OR IGNORE INTO erg_guides (guide_number, title_en, title_sl, hazards_fire_en, hazards_health_en, protective_clothing_en, evacuation_en, response_fire_en, response_spill_en, first_aid_en) VALUES
      (115, 'Gases - Flammable', 'Plini - Vnetljivi', '• EXTREMELY FLAMMABLE.', '• Vapors may cause dizziness or asphyxiation.', '• Wear positive pressure SCBA.', '• Isolate for 100 m; Fire: 1600 m.', '• Do not extinguish leaking gas fire unless leak can be stopped.', '• Eliminate all ignition sources.', '• Move victim to fresh air.'),
      (124, 'Gases - Toxic - Oxidizing', 'Plini - Strupeni - Oksidativni', '• Supports combustion.', '• TOXIC; may be fatal if inhaled.', '• Wear SCBA and chemical protective clothing.', '• See Table 1 distances.', '• Use suitable extinguishing agent.', '• Do not touch spilled material.', '• Move victim to fresh air.'),
      (125, 'Gases - Toxic and/or Corrosive', 'Plini - Strupeni in/ali jedki', '• Some may burn.', '• TOXIC; may be fatal if inhaled.', '• Wear SCBA and chemical protective clothing.', '• See Table 1 distances.', '• Cool containers with flooding water.', '• Use water spray to reduce vapors.', '• Flush eyes/skin with water.'),
      (128, 'Flammable Liquids (Water-Immiscible)', 'Vnetljive tekočine (netopne v vodi)', '• HIGHLY FLAMMABLE.', '• Irritates skin and eyes.', '• Wear positive pressure SCBA.', '• Isolate 50 m; Fire: 800 m.', '• Dry chemical, CO2, foam.', '• Eliminate ignition sources.', '• Move victim to fresh air.'),
      (137, 'Substances - Water-Reactive - Corrosive', 'Snovi - Vodoreaktivne - Jedke', '• Reacts violently with water.', '• Causes severe burns.', '• Wear SCBA and chemical protective clothing.', '• Isolate 50 m.', '• DO NOT USE WATER on material.', '• Do not get water inside containers.', '• Flush skin/eyes with water.');

    INSERT OR IGNORE INTO kemler_codes (code, description_en, description_sl, reacts_with_water) VALUES
      ('23', 'Flammable gas', 'Vnetljiv plin', 0),
      ('265', 'Toxic gas, oxidizing', 'Strupen plin, oksidativen', 0),
      ('268', 'Toxic gas, corrosive', 'Strupen plin, jedek', 0),
      ('33', 'Highly flammable liquid (flash-point below 23°C)', 'Lahko vnetljiva tekočina (plamenišče pod 23 °C)', 0),
      ('80', 'Corrosive or slightly corrosive substance', 'Jedka ali rahlo jedka snov', 0);

    INSERT INTO substances (un_number, name_en, name_sl, adr_class, classification_code, packing_group, labels, kemler_hin, tunnel_code, erg_guide_id, has_polymerization, is_tih_green) VALUES
      ('1203', 'MOTOR SPIRIT or GASOLINE or PETROL', 'MOTORNI BENCIN', '3', 'F1', 'II', '3', '33', '(D/E)', 128, 0, 0),
      ('1005', 'AMMONIA, ANHYDROUS', 'AMONIAK, BREZVODNI', '2', '2TC', NULL, '2.3+8', '268', '(C/D)', 125, 0, 1),
      ('1017', 'CHLORINE', 'KLOR', '2', '2TOC', NULL, '2.3+5.1+8', '265', '(C/D)', 124, 0, 1),
      ('1830', 'SULPHURIC ACID with more than 51% acid', 'ŽVEPLOVA KISLINA z več kot 51 % kisline', '8', 'C1', 'II', '8', '80', '(E)', 137, 0, 0),
      ('1075', 'PETROLEUM GASES, LIQUEFIED', 'NAFTNI PLINI, UTEKOČINJENI (UNP)', '2', '2F', NULL, '2.1', '23', '(B/D)', 115, 0, 0);

    INSERT INTO erg_green_distances (un_number, material_name_en, material_name_sl, when_spilled_in_water, small_isolate_m, small_day_km, small_night_km) VALUES
      ('1005', 'Ammonia, anhydrous', 'Amoniak, brezvoden', 0, 30, 0.1, 0.2),
      ('1017', 'Chlorine', 'Klor', 0, 60, 0.3, 1.5);
  `);
}

async function openAndVerifyDatabase(): Promise<SQLite.SQLiteDatabase> {
  const savedVersion = await AsyncStorage.getItem(DB_VERSION_KEY).catch(() => null);
  const needsOverwrite = savedVersion !== DB_BUNDLED_VERSION;

  try {
    await SQLite.importDatabaseFromAssetAsync(DB_NAME, {
      assetId: BUNDLED_DB_ASSET,
      forceOverwrite: needsOverwrite,
    });
  } catch (err) {
    // If asset copy fails (e.g., running without native asset loader), open & fallback seed below
    console.warn("[KemVodnik DB] Asset import fallback triggered:", err);
  }

  const db = await SQLite.openDatabaseAsync(DB_NAME);
  await db.execAsync("PRAGMA foreign_keys = ON;");
  await ensureFallbackSeedIfEmpty(db);

  if (needsOverwrite) {
    await AsyncStorage.setItem(DB_VERSION_KEY, DB_BUNDLED_VERSION).catch(() => {});
  }

  dbInstance = db;
  return db;
}

/**
 * Initialize (or return cached) offline SQLite database connection.
 */
export function getDatabase(): Promise<SQLite.SQLiteDatabase> {
  if (dbInstance) {
    return Promise.resolve(dbInstance);
  }
  if (!initPromise) {
    initPromise = openAndVerifyDatabase().catch((err) => {
      initPromise = null;
      throw err;
    });
  }
  return initPromise;
}

export interface DatabaseStats {
  substancesCount: number;
  uniqueUnCount: number;
  guidesCount: number;
  kemlerCount: number;
  greenDistancesCount: number;
}

export async function getDatabaseStats(): Promise<DatabaseStats> {
  const db = await getDatabase();
  const [sub, uniq, guides, kemler, green] = await Promise.all([
    db.getFirstAsync<{ cnt: number }>("SELECT COUNT(*) AS cnt FROM substances;"),
    db.getFirstAsync<{ cnt: number }>("SELECT COUNT(DISTINCT un_number) AS cnt FROM substances;"),
    db.getFirstAsync<{ cnt: number }>("SELECT COUNT(*) AS cnt FROM erg_guides;"),
    db.getFirstAsync<{ cnt: number }>("SELECT COUNT(*) AS cnt FROM kemler_codes;"),
    db.getFirstAsync<{ cnt: number }>("SELECT COUNT(*) AS cnt FROM erg_green_distances;"),
  ]);

  return {
    substancesCount: sub?.cnt ?? 0,
    uniqueUnCount: uniq?.cnt ?? 0,
    guidesCount: guides?.cnt ?? 0,
    kemlerCount: kemler?.cnt ?? 0,
    greenDistancesCount: green?.cnt ?? 0,
  };
}
