-- NevSnov 2.0 Offline Safety-Critical Hazardous Materials Database Schema
-- SQLite 3 with Foreign Keys & FTS5 full-text search (Slovenian diacritic-insensitive)

PRAGMA foreign_keys = ON;
PRAGMA journal_mode = WAL;

-- =============================================================================
-- 1. ERG 2024 Orange Guides (Guides 111 - 174)
-- =============================================================================
CREATE TABLE IF NOT EXISTS erg_guides (
    guide_number            INTEGER PRIMARY KEY,
    title_en                TEXT NOT NULL,
    title_sl                TEXT NOT NULL DEFAULT '',
    hazards_fire_en         TEXT NOT NULL DEFAULT '',
    hazards_fire_sl         TEXT NOT NULL DEFAULT '',
    hazards_health_en       TEXT NOT NULL DEFAULT '',
    hazards_health_sl       TEXT NOT NULL DEFAULT '',
    public_safety_en        TEXT NOT NULL DEFAULT '',
    public_safety_sl        TEXT NOT NULL DEFAULT '',
    protective_clothing_en  TEXT NOT NULL DEFAULT '',
    protective_clothing_sl  TEXT NOT NULL DEFAULT '',
    evacuation_en           TEXT NOT NULL DEFAULT '',
    evacuation_sl           TEXT NOT NULL DEFAULT '',
    response_fire_en        TEXT NOT NULL DEFAULT '',
    response_fire_sl        TEXT NOT NULL DEFAULT '',
    response_spill_en       TEXT NOT NULL DEFAULT '',
    response_spill_sl       TEXT NOT NULL DEFAULT '',
    first_aid_en            TEXT NOT NULL DEFAULT '',
    first_aid_sl            TEXT NOT NULL DEFAULT ''
);

-- =============================================================================
-- 2. Kemler / Hazard Identification Numbers (HIN)
-- =============================================================================
CREATE TABLE IF NOT EXISTS kemler_codes (
    code                TEXT PRIMARY KEY,
    description_en      TEXT NOT NULL,
    description_sl      TEXT NOT NULL DEFAULT '',
    reacts_with_water   BOOLEAN NOT NULL DEFAULT 0 CHECK (reacts_with_water IN (0, 1))
);

-- =============================================================================
-- 3. Substances (Merged ADR 2025 Table A + ERG 2024 Yellow Section)
-- =============================================================================
CREATE TABLE IF NOT EXISTS substances (
    id                  INTEGER PRIMARY KEY AUTOINCREMENT,
    un_number           TEXT NOT NULL CHECK (length(un_number) = 4),
    name_en             TEXT NOT NULL,
    name_sl             TEXT NOT NULL DEFAULT '',
    adr_class           TEXT,
    classification_code TEXT,
    packing_group       TEXT,
    labels              TEXT,
    kemler_hin          TEXT,
    tunnel_code         TEXT,
    erg_guide_id        INTEGER NOT NULL,
    has_polymerization  BOOLEAN NOT NULL DEFAULT 0 CHECK (has_polymerization IN (0, 1)),
    is_tih_green        BOOLEAN NOT NULL DEFAULT 0 CHECK (is_tih_green IN (0, 1)),
    FOREIGN KEY (erg_guide_id) REFERENCES erg_guides(guide_number)
);

CREATE INDEX IF NOT EXISTS idx_substances_un_number ON substances(un_number);
CREATE INDEX IF NOT EXISTS idx_substances_kemler_hin ON substances(kemler_hin);
CREATE INDEX IF NOT EXISTS idx_substances_erg_guide_id ON substances(erg_guide_id);
CREATE INDEX IF NOT EXISTS idx_substances_is_tih_green ON substances(is_tih_green);

-- =============================================================================
-- 4. ERG 2024 Green Section (Table 1 Metric Distances & Table 2 Water-Reactive Gases)
-- =============================================================================
CREATE TABLE IF NOT EXISTS erg_green_distances (
    id                      INTEGER PRIMARY KEY AUTOINCREMENT,
    un_number               TEXT NOT NULL CHECK (length(un_number) = 4),
    material_name_en        TEXT NOT NULL,
    material_name_sl        TEXT NOT NULL DEFAULT '',
    when_spilled_in_water   BOOLEAN NOT NULL DEFAULT 0 CHECK (when_spilled_in_water IN (0, 1)),
    small_isolate_m         INTEGER,
    small_day_km            REAL,
    small_night_km          REAL,
    large_isolate_m         INTEGER,
    large_day_km            REAL,
    large_night_km          REAL,
    generated_gases_en      TEXT NOT NULL DEFAULT '',
    generated_gases_sl      TEXT NOT NULL DEFAULT ''
);

CREATE INDEX IF NOT EXISTS idx_erg_green_un_number ON erg_green_distances(un_number);

-- =============================================================================
-- 5. Full-Text Search (FTS5) over Substances
-- =============================================================================
CREATE VIRTUAL TABLE IF NOT EXISTS substances_fts USING fts5(
    un_number,
    name_en,
    name_sl,
    kemler_hin,
    content='substances',
    content_rowid='id',
    tokenize='unicode61 remove_diacritics 2'
);

-- Triggers to keep substances_fts synchronized with substances
CREATE TRIGGER IF NOT EXISTS substances_ai AFTER INSERT ON substances BEGIN
    INSERT INTO substances_fts(rowid, un_number, name_en, name_sl, kemler_hin)
    VALUES (new.id, new.un_number, new.name_en, new.name_sl, COALESCE(new.kemler_hin, ''));
END;

CREATE TRIGGER IF NOT EXISTS substances_ad AFTER DELETE ON substances BEGIN
    INSERT INTO substances_fts(substances_fts, rowid, un_number, name_en, name_sl, kemler_hin)
    VALUES ('delete', old.id, old.un_number, old.name_en, old.name_sl, COALESCE(old.kemler_hin, ''));
END;

CREATE TRIGGER IF NOT EXISTS substances_au AFTER UPDATE ON substances BEGIN
    INSERT INTO substances_fts(substances_fts, rowid, un_number, name_en, name_sl, kemler_hin)
    VALUES ('delete', old.id, old.un_number, old.name_en, old.name_sl, COALESCE(old.kemler_hin, ''));
    INSERT INTO substances_fts(rowid, un_number, name_en, name_sl, kemler_hin)
    VALUES (new.id, new.un_number, new.name_en, new.name_sl, COALESCE(new.kemler_hin, ''));
END;
