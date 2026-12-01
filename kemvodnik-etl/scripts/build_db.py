#!/usr/bin/env python3
"""Merge processed JSON datasets and populate the offline SQLite database (db/kemvodnik.db).

Reads:
  - data/processed/erg_guides.json
  - data/processed/kemler.json
  - data/processed/erg_yellow.json
  - data/processed/erg_green.json
  - data/processed/adr_table_a.json

Populates:
  - erg_guides
  - kemler_codes
  - erg_green_distances
  - substances (and automatically updates substances_fts via SQLite triggers)
"""

from __future__ import annotations

import json
import re
import sqlite3
import sys
from collections import defaultdict
from pathlib import Path

from config import (
    DATA_PROCESSED_DIR,
    DB_PATH,
    SCHEMA_PATH,
    get_error_logger,
)
from init_db import init_db

LOGGER = get_error_logger("build_db")

# Explicit disambiguation for ADR rows whose UN has multiple guides in ERG Yellow
MULTI_GUIDE_OVERRIDES: dict[str, int] = {
    "1057": 115,  # ADR: LIGHTERS or LIGHTER REFILLS containing flammable gas (Class 2, 6F)
    "3166": 128,  # ADR: VEHICLE, FLAMMABLE GAS/LIQUID POWERED -> primary ERG guide 128
    "3171": 154,  # ADR 2025: BATTERY POWERED VEHICLE/EQUIPMENT (wet battery; Li-ion moved to 3556-3558)
    "3536": 147,  # ADR: LITHIUM BATTERIES INSTALLED IN CARGO TRANSPORT UNIT -> Guide 147
}


def load_json(name: str) -> dict:
    path = DATA_PROCESSED_DIR / name
    if not path.exists():
        raise FileNotFoundError(f"Required processed JSON not found: {path}")
    return json.loads(path.read_text(encoding="utf-8"))


def tokenize(text: str) -> set[str]:
    return set(re.findall(r"[a-z0-9]+", text.lower()))


def resolve_erg_metadata_for_adr_row(
    adr_row: dict,
    yellow_by_un: dict[str, list[dict]],
) -> tuple[int, bool, bool]:
    """Return (erg_guide_id, has_polymerization, is_tih_green) for an ADR Table A row."""
    un = adr_row["un_number"]
    y_entries = yellow_by_un.get(un)

    if y_entries:
        distinct_guides = sorted({e["erg_guide_id"] for e in y_entries})
        if len(distinct_guides) == 1:
            guide_id = distinct_guides[0]
            matched = y_entries
        elif un in MULTI_GUIDE_OVERRIDES:
            guide_id = MULTI_GUIDE_OVERRIDES[un]
            matched = [e for e in y_entries if e["erg_guide_id"] == guide_id] or y_entries
        else:
            # Score by token overlap with ADR name
            adr_tokens = tokenize(adr_row["name_en"])
            best = max(
                y_entries,
                key=lambda e: len(adr_tokens & tokenize(e["name_en"])),
            )
            guide_id = best["erg_guide_id"]
            matched = [best]
            LOGGER.warning(
                "UN %s has multiple ERG guides %s; auto-selected Guide %d for %r",
                un,
                distinct_guides,
                guide_id,
                adr_row["name_en"],
            )

        # Conservative safety rule: flag polymerization or TIH green if any matching entry has it
        has_poly = any(e["has_polymerization"] for e in matched)
        is_tih_green = any(e["is_tih_green"] for e in y_entries)
        return guide_id, has_poly, is_tih_green

    # Official ERG 2024 Yellow Section p.29 rule for Class 1 Explosives (not listed by UN)
    if adr_row.get("adr_class") == "1":
        cc = (adr_row.get("classification_code") or "").strip()
        if cc.startswith(("1.4", "1.6")):
            return 114, False, False
        # Divisions 1.1, 1.2, 1.3, 1.5, and unclassified explosive samples (UN 0190) -> Guide 112
        return 112, False, False

    raise ValueError(
        f"Cannot resolve ERG guide for ADR UN {un} ({adr_row['name_en']}): "
        f"not in ERG Yellow and not Class 1."
    )


def build_database(db_path: Path = DB_PATH, schema_path: Path = SCHEMA_PATH) -> dict[str, int]:
    """Build db/kemvodnik.db from all 5 intermediate JSON files."""
    erg_guides_data = load_json("erg_guides.json")
    kemler_data = load_json("kemler.json")
    erg_yellow_data = load_json("erg_yellow.json")
    erg_green_data = load_json("erg_green.json")
    adr_data = load_json("adr_table_a.json")

    # Reset and recreate schema cleanly
    init_db(db_path=db_path, schema_path=schema_path, reset=True)

    # Index Yellow rows by UN
    yellow_by_un: dict[str, list[dict]] = defaultdict(list)
    for row in erg_yellow_data["records"]:
        yellow_by_un[row["un_number"]].append(row)

    conn = sqlite3.connect(db_path)
    try:
        conn.execute("PRAGMA foreign_keys = ON;")

        with conn:
            # 1. Insert Orange Guides
            conn.executemany(
                """
                INSERT INTO erg_guides (
                    guide_number, title_en, title_sl,
                    hazards_fire_en, hazards_fire_sl,
                    hazards_health_en, hazards_health_sl,
                    public_safety_en, public_safety_sl,
                    protective_clothing_en, protective_clothing_sl,
                    evacuation_en, evacuation_sl,
                    response_fire_en, response_fire_sl,
                    response_spill_en, response_spill_sl,
                    first_aid_en, first_aid_sl
                ) VALUES (
                    :guide_number, :title_en, :title_sl,
                    :hazards_fire_en, :hazards_fire_sl,
                    :hazards_health_en, :hazards_health_sl,
                    :public_safety_en, :public_safety_sl,
                    :protective_clothing_en, :protective_clothing_sl,
                    :evacuation_en, :evacuation_sl,
                    :response_fire_en, :response_fire_sl,
                    :response_spill_en, :response_spill_sl,
                    :first_aid_en, :first_aid_sl
                );
                """,
                erg_guides_data["records"],
            )

            # 2. Insert Kemler / HIN Codes
            conn.executemany(
                """
                INSERT INTO kemler_codes (code, description_en, description_sl, reacts_with_water)
                VALUES (:code, :description_en, :description_sl, :reacts_with_water);
                """,
                [
                    {
                        "code": r["code"],
                        "description_en": r["description_en"],
                        "description_sl": r.get("description_sl", ""),
                        "reacts_with_water": 1 if r["reacts_with_water"] else 0,
                    }
                    for r in kemler_data["records"]
                ],
            )

            # 3. Insert ERG Green Table 1 + Table 2 Distances
            conn.executemany(
                """
                INSERT INTO erg_green_distances (
                    un_number, material_name_en, material_name_sl,
                    when_spilled_in_water,
                    small_isolate_m, small_day_km, small_night_km,
                    large_isolate_m, large_day_km, large_night_km,
                    generated_gases_en, generated_gases_sl
                ) VALUES (
                    :un_number, :material_name_en, :material_name_sl,
                    :when_spilled_in_water,
                    :small_isolate_m, :small_day_km, :small_night_km,
                    :large_isolate_m, :large_day_km, :large_night_km,
                    :generated_gases_en, :generated_gases_sl
                );
                """,
                [
                    {
                        "un_number": r["un_number"],
                        "material_name_en": r["material_name_en"],
                        "material_name_sl": r.get("material_name_sl", ""),
                        "when_spilled_in_water": 1 if r["when_spilled_in_water"] else 0,
                        "small_isolate_m": r["small_isolate_m"],
                        "small_day_km": r["small_day_km"],
                        "small_night_km": r["small_night_km"],
                        "large_isolate_m": r["large_isolate_m"],
                        "large_day_km": r["large_day_km"],
                        "large_night_km": r["large_night_km"],
                        "generated_gases_en": r.get("generated_gases_en", ""),
                        "generated_gases_sl": r.get("generated_gases_sl", ""),
                    }
                    for r in erg_green_data["records"]
                ],
            )

            # 4. Merge ADR 2025 Table A + ERG 2024 Yellow -> substances
            substance_rows: list[dict] = []
            adr_uns: set[str] = set()

            for adr_row in adr_data["records"]:
                adr_uns.add(adr_row["un_number"])
                guide_id, has_poly, is_tih_green = resolve_erg_metadata_for_adr_row(
                    adr_row, yellow_by_un
                )
                substance_rows.append(
                    {
                        "un_number": adr_row["un_number"],
                        "name_en": adr_row["name_en"],
                        "name_sl": adr_row.get("name_sl", ""),
                        "adr_class": adr_row.get("adr_class"),
                        "classification_code": adr_row.get("classification_code"),
                        "packing_group": adr_row.get("packing_group"),
                        "labels": adr_row.get("labels"),
                        "kemler_hin": adr_row.get("kemler_hin"),
                        "tunnel_code": adr_row.get("tunnel_code"),
                        "erg_guide_id": guide_id,
                        "has_polymerization": 1 if has_poly else 0,
                        "is_tih_green": 1 if is_tih_green else 0,
                    }
                )

            # Include ERG-Yellow-only UN/IDs (e.g. NA9xxx, ID8000, UN3492/3493) for 100% ERG coverage
            erg_only_count = 0
            for un in sorted(set(yellow_by_un.keys()) - adr_uns):
                entries = yellow_by_un[un]
                # Deduplicate synonyms by (erg_guide_id), keeping primary first-listed name
                seen_guides: set[int] = set()
                for e in entries:
                    if e["erg_guide_id"] in seen_guides:
                        continue
                    seen_guides.add(e["erg_guide_id"])
                    substance_rows.append(
                        {
                            "un_number": un,
                            "name_en": e["name_en"],
                            "name_sl": e.get("name_sl", ""),
                            "adr_class": None,
                            "classification_code": None,
                            "packing_group": None,
                            "labels": None,
                            "kemler_hin": None,
                            "tunnel_code": None,
                            "erg_guide_id": e["erg_guide_id"],
                            "has_polymerization": 1 if e["has_polymerization"] else 0,
                            "is_tih_green": 1 if e["is_tih_green"] else 0,
                        }
                    )
                    erg_only_count += 1

            conn.executemany(
                """
                INSERT INTO substances (
                    un_number, name_en, name_sl,
                    adr_class, classification_code, packing_group,
                    labels, kemler_hin, tunnel_code,
                    erg_guide_id, has_polymerization, is_tih_green
                ) VALUES (
                    :un_number, :name_en, :name_sl,
                    :adr_class, :classification_code, :packing_group,
                    :labels, :kemler_hin, :tunnel_code,
                    :erg_guide_id, :has_polymerization, :is_tih_green
                );
                """,
                substance_rows,
            )

        # Optimize FTS5 index & SQLite stats, and switch back to DELETE journal for single-file portability
        conn.execute("INSERT INTO substances_fts(substances_fts) VALUES('optimize');")
        conn.execute("ANALYZE;")
        conn.commit()
        conn.execute("PRAGMA journal_mode = DELETE;")
        conn.execute("VACUUM;")

        counts = {
            "erg_guides": conn.execute("SELECT COUNT(*) FROM erg_guides").fetchone()[0],
            "kemler_codes": conn.execute("SELECT COUNT(*) FROM kemler_codes").fetchone()[0],
            "erg_green_distances": conn.execute("SELECT COUNT(*) FROM erg_green_distances").fetchone()[0],
            "substances": conn.execute("SELECT COUNT(*) FROM substances").fetchone()[0],
            "substances_unique_un": conn.execute("SELECT COUNT(DISTINCT un_number) FROM substances").fetchone()[0],
            "substances_erg_only": erg_only_count,
            "substances_fts": conn.execute("SELECT COUNT(*) FROM substances_fts").fetchone()[0],
        }
    finally:
        conn.close()

    return counts


def main() -> int:
    counts = build_database()
    db_size_kb = DB_PATH.stat().st_size / 1024.0
    print(f"\nBuilt offline database: {DB_PATH} ({db_size_kb:.1f} KB)")
    for k, v in counts.items():
        print(f"  - {k}: {v}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
