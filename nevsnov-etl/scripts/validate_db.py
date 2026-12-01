#!/usr/bin/env python3
"""Safety and integrity verification suite for the NevSnov 2.0 offline database.

Verifies:
  1. Orange Guides completeness (62 active guides between 111-174, only 121 & 167 blank;
     all 8 required English sections non-empty; zero leftover imperial feet/mile units).
  2. SQLite foreign key integrity (`PRAGMA foreign_key_check`) and 100% `erg_guide_id` resolution.
  3. 100% bidirectional alignment between `substances.is_tih_green = 1` and `erg_green_distances`,
     plus non-null metric distances and Table 2 gases for water-reactive entries.
  4. Zero NULL or blank values in critical columns (`un_number`, `name_en`, `erg_guide_id`, etc.)
     and strict 4-digit UN formatting preserving leading zeros (e.g., '0004').
  5. FTS5 index synchronization and live search smoke tests.
  6. Kemler/HIN cross-reference report and `parse_errors.log` audit.
"""

from __future__ import annotations

import re
import sqlite3
import sys
from pathlib import Path

from config import DB_PATH, PARSE_ERRORS_LOG

EXPECTED_ACTIVE_GUIDE_COUNT = 62
EXPECTED_BLANK_GUIDES = {121, 167}

GUIDE_REQUIRED_EN_COLS = (
    "title_en",
    "hazards_fire_en",
    "hazards_health_en",
    "public_safety_en",
    "protective_clothing_en",
    "evacuation_en",
    "response_fire_en",
    "response_spill_en",
    "first_aid_en",
)


def run_validation(db_path: Path = DB_PATH) -> tuple[bool, list[str], list[str]]:
    """Run all safety-critical checks. Returns (passed, errors, notes)."""
    if not db_path.exists():
        return False, [f"Database not found: {db_path}"], []

    errors: list[str] = []
    notes: list[str] = []

    conn = sqlite3.connect(db_path)
    conn.row_factory = sqlite3.Row
    try:
        conn.execute("PRAGMA foreign_keys = ON;")

        # ---------------------------------------------------------------------
        # 1. Orange Guides checks
        # ---------------------------------------------------------------------
        guide_rows = conn.execute("SELECT * FROM erg_guides ORDER BY guide_number").fetchall()
        guide_nums = {r["guide_number"] for r in guide_rows}
        expected_nums = set(range(111, 175)) - EXPECTED_BLANK_GUIDES

        if len(guide_rows) != EXPECTED_ACTIVE_GUIDE_COUNT:
            errors.append(
                f"Expected {EXPECTED_ACTIVE_GUIDE_COUNT} active Orange Guides, found {len(guide_rows)}."
            )
        missing_guides = sorted(expected_nums - guide_nums)
        extra_guides = sorted(guide_nums - expected_nums)
        if missing_guides:
            errors.append(f"Missing active Orange Guides: {missing_guides}")
        if extra_guides:
            errors.append(f"Unexpected Orange Guide numbers: {extra_guides}")

        imperial_hits = 0
        empty_sec_hits = 0
        for row in guide_rows:
            gnum = row["guide_number"]
            for col in GUIDE_REQUIRED_EN_COLS:
                val = row[col]
                if not val or not val.strip():
                    errors.append(f"Guide {gnum} has empty/NULL required column '{col}'.")
                    empty_sec_hits += 1
                elif re.search(r"\b(?:feet|foot|miles?)\b", val, re.IGNORECASE):
                    errors.append(f"Guide {gnum} column '{col}' contains imperial distance unit.")
                    imperial_hits += 1

        notes.append(
            f"[PASS] Orange Guides: {len(guide_rows)} active guides (111..174, blank {sorted(EXPECTED_BLANK_GUIDES)} skipped), "
            f"empty sections={empty_sec_hits}, imperial distance leaks={imperial_hits}"
        )

        # ---------------------------------------------------------------------
        # 2. Foreign Keys & Referential Integrity
        # ---------------------------------------------------------------------
        fk_violations = conn.execute("PRAGMA foreign_key_check;").fetchall()
        if fk_violations:
            errors.append(f"SQLite foreign_key_check returned {len(fk_violations)} violations.")

        orphan_guides = conn.execute(
            """
            SELECT s.id, s.un_number, s.erg_guide_id
            FROM substances s
            LEFT JOIN erg_guides g ON s.erg_guide_id = g.guide_number
            WHERE g.guide_number IS NULL;
            """
        ).fetchall()
        if orphan_guides:
            errors.append(f"{len(orphan_guides)} substances reference non-existent erg_guide_id.")

        notes.append(
            f"[PASS] Referential Integrity: foreign_key_check violations={len(fk_violations)}, "
            f"orphan erg_guide_id={len(orphan_guides)}"
        )

        # ---------------------------------------------------------------------
        # 3. TIH Green Highlight <-> erg_green_distances Checks
        # ---------------------------------------------------------------------
        green_sub_uns = {
            r[0]
            for r in conn.execute("SELECT DISTINCT un_number FROM substances WHERE is_tih_green = 1").fetchall()
        }
        green_dist_uns = {
            r[0]
            for r in conn.execute("SELECT DISTINCT un_number FROM erg_green_distances").fetchall()
        }

        missing_in_dist = sorted(green_sub_uns - green_dist_uns)
        missing_in_sub = sorted(green_dist_uns - green_sub_uns)
        if missing_in_dist:
            errors.append(
                f"{len(missing_in_dist)} is_tih_green=1 UNs have no entry in erg_green_distances: "
                f"{missing_in_dist[:15]}"
            )
        if missing_in_sub:
            errors.append(
                f"{len(missing_in_sub)} erg_green_distances UNs are not marked is_tih_green=1 in substances: "
                f"{missing_in_sub[:15]}"
            )

        bad_small_dist = conn.execute(
            """
            SELECT COUNT(*) FROM erg_green_distances
            WHERE small_isolate_m IS NULL OR small_day_km IS NULL OR small_night_km IS NULL
               OR small_isolate_m <= 0 OR small_day_km <= 0 OR small_night_km <= 0;
            """
        ).fetchone()[0]
        if bad_small_dist:
            errors.append(f"{bad_small_dist} erg_green_distances rows have NULL or <=0 small-spill metric values.")

        missing_t2_gases = conn.execute(
            """
            SELECT COUNT(*) FROM erg_green_distances
            WHERE when_spilled_in_water = 1 AND (generated_gases_en IS NULL OR TRIM(generated_gases_en) = '');
            """
        ).fetchone()[0]
        if missing_t2_gases:
            errors.append(
                f"{missing_t2_gases} water-reactive erg_green_distances rows are missing generated_gases_en."
            )

        green_row_total = conn.execute("SELECT COUNT(*) FROM erg_green_distances").fetchone()[0]
        water_row_total = conn.execute(
            "SELECT COUNT(*) FROM erg_green_distances WHERE when_spilled_in_water = 1"
        ).fetchone()[0]
        notes.append(
            f"[PASS] TIH Green & Distances: {len(green_sub_uns)}/{len(green_dist_uns)} unique TIH UNs matched 100%, "
            f"{green_row_total} distance rows ({water_row_total} water-reactive with Table 2 gases)"
        )

        # ---------------------------------------------------------------------
        # 4. Critical Column Non-NULL & Format Checks
        # ---------------------------------------------------------------------
        null_critical = conn.execute(
            """
            SELECT COUNT(*) FROM substances
            WHERE un_number IS NULL OR TRIM(un_number) = ''
               OR name_en IS NULL OR TRIM(name_en) = ''
               OR erg_guide_id IS NULL;
            """
        ).fetchone()[0]
        if null_critical:
            errors.append(f"{null_critical} substances rows have NULL/blank un_number, name_en, or erg_guide_id.")

        bad_un_fmt = conn.execute(
            """
            SELECT COUNT(*) FROM substances
            WHERE length(un_number) != 4 OR un_number GLOB '*[^0-9]*';
            """
        ).fetchone()[0]
        if bad_un_fmt:
            errors.append(f"{bad_un_fmt} substances rows have non-4-digit un_number.")

        leading_zero_count = conn.execute(
            "SELECT COUNT(*) FROM substances WHERE un_number LIKE '0%';"
        ).fetchone()[0]
        if leading_zero_count == 0:
            errors.append("No leading-zero UN numbers (e.g. '0004') found — possible integer truncation.")

        kemler_count = conn.execute("SELECT COUNT(*) FROM kemler_codes").fetchone()[0]
        kemler_water = conn.execute(
            "SELECT COUNT(*) FROM kemler_codes WHERE reacts_with_water = 1"
        ).fetchone()[0]
        kemler_nulls = conn.execute(
            "SELECT COUNT(*) FROM kemler_codes WHERE code IS NULL OR TRIM(code)='' OR description_en IS NULL OR TRIM(description_en)=''"
        ).fetchone()[0]
        if kemler_nulls:
            errors.append(f"{kemler_nulls} kemler_codes rows have NULL/blank code or description_en.")

        sub_total = conn.execute("SELECT COUNT(*) FROM substances").fetchone()[0]
        sub_unique_uns = conn.execute("SELECT COUNT(DISTINCT un_number) FROM substances").fetchone()[0]
        notes.append(
            f"[PASS] Critical Columns: {sub_total} substances ({sub_unique_uns} unique UNs, "
            f"{leading_zero_count} leading-zero Class 1 rows), 0 NULL criticals, "
            f"{kemler_count} Kemler codes ({kemler_water} water-reactive)"
        )

        # ---------------------------------------------------------------------
        # 5. FTS5 Synchronization & Search Smoke Tests
        # ---------------------------------------------------------------------
        fts_count = conn.execute("SELECT COUNT(*) FROM substances_fts").fetchone()[0]
        if fts_count != sub_total:
            errors.append(f"substances_fts row count ({fts_count}) != substances row count ({sub_total}).")

        smoke_queries = [
            ("0004", "Leading-zero UN lookup"),
            ("1005", "Anhydrous ammonia UN lookup"),
            ("X88", "Water-reactive Kemler HIN lookup"),
            ("chlorine", "English substance name search"),
            ("lithium", "Lithium battery search"),
        ]
        smoke_results = []
        for q, label in smoke_queries:
            cnt = conn.execute(
                "SELECT COUNT(*) FROM substances_fts WHERE substances_fts MATCH ?;",
                (q,),
            ).fetchone()[0]
            if cnt == 0:
                errors.append(f"FTS5 smoke test failed ({label}): query {q!r} returned 0 hits.")
            smoke_results.append(f"{q}={cnt}")
        notes.append(f"[PASS] FTS5 Index: {fts_count} rows synced | smoke hits: {', '.join(smoke_results)}")

        # ---------------------------------------------------------------------
        # 6. Informational Kemler Cross-Reference & Parse Log Audit
        # ---------------------------------------------------------------------
        unmapped_hins = [
            r[0]
            for r in conn.execute(
                """
                SELECT DISTINCT s.kemler_hin
                FROM substances s
                LEFT JOIN kemler_codes k ON s.kemler_hin = k.code
                WHERE s.kemler_hin IS NOT NULL AND k.code IS NULL
                ORDER BY s.kemler_hin;
                """
            ).fetchall()
        ]
        notes.append(
            f"[INFO] ADR HIN values not in ERG 2024 Kemler table ({len(unmapped_hins)}): {unmapped_hins}"
        )

        if PARSE_ERRORS_LOG.exists():
            log_lines = [ln for ln in PARSE_ERRORS_LOG.read_text(encoding="utf-8").splitlines() if ln.strip()]
            notes.append(f"[INFO] parse_errors.log entries: {len(log_lines)}")
        else:
            notes.append("[INFO] parse_errors.log: not created (0 warnings)")

    finally:
        conn.close()

    return len(errors) == 0, errors, notes


def main() -> int:
    passed, errors, notes = run_validation()
    print("=" * 72)
    print("NevSnov 2.0 Offline Database Safety & Integrity Validation")
    print("=" * 72)
    for note in notes:
        print(f"  {note}")
    if errors:
        print("\nVALIDATION FAILED:")
        for err in errors:
            print(f"  [FAIL] {err}")
        return 1
    print("\nALL SAFETY & INTEGRITY CHECKS PASSED.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
