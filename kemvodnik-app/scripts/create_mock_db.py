#!/usr/bin/env python3
"""Fallback seed script: creates a minimal mock assets/db/kemvodnik.db with 5 sample substances.

Use this ONLY if the full ETL database from kemvodnik-etl/db/kemvodnik.db is unavailable.
Includes UN 1203 (Petrol), UN 1005 (Ammonia), UN 1017 (Chlorine), UN 1830 (Sulfuric acid),
and UN 1075 (LPG) matching the exact production schema + FTS5 index.
"""

from __future__ import annotations

import sqlite3
import sys
from pathlib import Path

APP_ROOT = Path(__file__).resolve().parent.parent
DB_PATH = APP_ROOT / "assets" / "db" / "kemvodnik.db"

SCHEMA_SQL = """
PRAGMA foreign_keys = ON;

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

CREATE TABLE IF NOT EXISTS kemler_codes (
    code                TEXT PRIMARY KEY,
    description_en      TEXT NOT NULL,
    description_sl      TEXT NOT NULL DEFAULT '',
    reacts_with_water   BOOLEAN NOT NULL DEFAULT 0 CHECK (reacts_with_water IN (0, 1))
);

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
"""


def main() -> int:
    DB_PATH.parent.mkdir(parents=True, exist_ok=True)
    if DB_PATH.exists():
        DB_PATH.unlink()

    conn = sqlite3.connect(DB_PATH)
    try:
        conn.executescript(SCHEMA_SQL)
        conn.executemany(
            """INSERT INTO erg_guides (
                guide_number, title_en, title_sl,
                hazards_fire_en, hazards_health_en, public_safety_en,
                protective_clothing_en, evacuation_en,
                response_fire_en, response_spill_en, first_aid_en
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
            [
                (115, "Gases - Flammable (Including Refrigerated Liquids)", "Plini - Vnetljivi",
                 "• EXTREMELY FLAMMABLE.\n• Will form explosive mixtures with air.",
                 "• Vapors may cause dizziness or asphyxiation without warning.",
                 "• Keep unauthorized personnel away.\n• Stay upwind, uphill and/or upstream.",
                 "• Wear positive pressure SCBA.",
                 "• Isolate spill or leak area for at least 100 meters in all directions.\n• Fire: ISOLATE for 1600 meters.",
                 "• DO NOT EXTINGUISH A LEAKING GAS FIRE UNLESS LEAK CAN BE STOPPED.",
                 "• ELIMINATE all ignition sources.",
                 "• Move victim to fresh air."),
                (124, "Gases - Toxic and/or Corrosive - Oxidizing", "Plini - Strupeni in/ali jedki - Oksidativni",
                 "• Substance does not burn but will support combustion.",
                 "• TOXIC; may be fatal if inhaled or absorbed through skin.",
                 "• Keep unauthorized personnel away.\n• Stay upwind, uphill and/or upstream.",
                 "• Wear positive pressure SCBA and chemical protective clothing.",
                 "• See Table 1 - Initial Isolation and Protective Action Distances.",
                 "• Use extinguishing agent suitable for type of surrounding fire.",
                 "• Do not touch or walk through spilled material.",
                 "• Move victim to fresh air and call 112."),
                (125, "Gases - Toxic and/or Corrosive", "Plini - Strupeni in/ali jedki",
                 "• Some may burn but none ignite readily.",
                 "• TOXIC; may be fatal if inhaled or absorbed through skin.",
                 "• Keep unauthorized personnel away.\n• Stay upwind, uphill and/or upstream.",
                 "• Wear positive pressure SCBA and chemical protective clothing.",
                 "• See Table 1 - Initial Isolation and Protective Action Distances.",
                 "• Cool containers with flooding quantities of water.",
                 "• Use water spray to reduce vapors or divert vapor cloud drift.",
                 "• Move victim to fresh air and flush eyes/skin with water."),
                (128, "Flammable Liquids (Water-Immiscible)", "Vnetljive tekočine (netopne v vodi)",
                 "• HIGHLY FLAMMABLE: Will be easily ignited by heat, sparks or flames.",
                 "• Inhalation or contact with material may irritate or burn skin and eyes.",
                 "• Keep unauthorized personnel away.\n• Stay upwind, uphill and/or upstream.",
                 "• Wear positive pressure SCBA.",
                 "• Isolate spill or leak area for at least 50 meters in all directions.\n• Fire: ISOLATE for 800 meters.",
                 "• Small Fire: Dry chemical, CO2, water spray or regular foam.",
                 "• ELIMINATE all ignition sources.",
                 "• Move victim to fresh air."),
                (137, "Substances - Water-Reactive - Corrosive", "Snovi - Vodoreaktivne - Jedke",
                 "• Reacts violently with water, generating heat and toxic/corrosive gases.",
                 "• Contact causes severe burns to skin and eyes.",
                 "• Keep unauthorized personnel away.\n• Stay upwind, uphill and/or upstream.",
                 "• Wear positive pressure SCBA and chemical protective clothing.",
                 "• Isolate spill or leak area for at least 50 meters in all directions.",
                 "• DO NOT USE WATER OR FOAM on material itself.",
                 "• Do not get water inside containers.",
                 "• Immediately flush skin or eyes with running water for at least 20 minutes."),
            ],
        )
        conn.executemany(
            "INSERT INTO kemler_codes (code, description_en, description_sl, reacts_with_water) VALUES (?, ?, ?, ?)",
            [
                ("23", "Flammable gas", "Vnetljiv plin", 0),
                ("268", "Toxic gas, corrosive", "Strupen plin, jedek", 0),
                ("265", "Toxic gas, oxidizing (fire-intensifying)", "Strupen plin, oksidativen", 0),
                ("33", "Highly flammable liquid (flash-point below 23°C)", "Lahko vnetljiva tekočina (plamenišče pod 23 °C)", 0),
                ("80", "Corrosive or slightly corrosive substance", "Jedka ali rahlo jedka snov", 0),
                ("X80", "Corrosive or slightly corrosive substance which reacts dangerously with water", "Jedka snov, ki nevarno reagira z vodo", 1),
            ],
        )
        conn.executemany(
            """INSERT INTO substances (
                un_number, name_en, name_sl, adr_class, classification_code,
                packing_group, labels, kemler_hin, tunnel_code,
                erg_guide_id, has_polymerization, is_tih_green
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
            [
                ("1203", "MOTOR SPIRIT or GASOLINE or PETROL", "MOTORNl BENCIN", "3", "F1", "II", "3", "33", "(D/E)", 128, 0, 0),
                ("1005", "AMMONIA, ANHYDROUS", "AMONIAK, BREZVODNI", "2", "2TC", None, "2.3+8", "268", "(C/D)", 125, 0, 1),
                ("1017", "CHLORINE", "KLOR", "2", "2TOC", None, "2.3+5.1+8", "265", "(C/D)", 124, 0, 1),
                ("1830", "SULPHURIC ACID with more than 51% acid", "ŽVEPLOVA KISLINA z več kot 51 % kisline", "8", "C1", "II", "8", "80", "(E)", 137, 0, 0),
                ("1075", "PETROLEUM GASES, LIQUEFIED", "NAFTNI PLINI, UTEKOČINJENI (UNP)", "2", "2F", None, "2.1", "23", "(B/D)", 115, 0, 0),
            ],
        )
        conn.executemany(
            """INSERT INTO erg_green_distances (
                un_number, material_name_en, material_name_sl, when_spilled_in_water,
                small_isolate_m, small_day_km, small_night_km,
                large_isolate_m, large_day_km, large_night_km,
                generated_gases_en, generated_gases_sl
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
            [
                ("1005", "Ammonia, anhydrous", "Amoniak, brezvoden", 0, 30, 0.1, 0.2, None, None, None, "", ""),
                ("1017", "Chlorine", "Klor", 0, 60, 0.3, 1.5, None, None, None, "", ""),
            ],
        )
        conn.commit()
    finally:
        conn.close()
    print(f"Created mock SQLite database at {DB_PATH}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
