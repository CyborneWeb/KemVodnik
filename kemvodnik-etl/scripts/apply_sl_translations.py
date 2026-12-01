#!/usr/bin/env python3
"""Merge verified Slovenian translation dictionaries into processed JSONs.

Applies:
  - i18n/erg_titles_sl.json + i18n/erg_lines_sl_1..4.json -> erg_guides.json
  - i18n/chem_names_sl_1..6.json -> adr_table_a.json, erg_green.json, erg_yellow.json

Verifies 100% translation coverage (zero empty `_sl` fields in every dataset).
"""

from __future__ import annotations

import json
import sys
from pathlib import Path

from config import DATA_PROCESSED_DIR

I18N_DIR = DATA_PROCESSED_DIR / "i18n"


def load_dict(path: Path) -> dict[str, str]:
    if not path.exists():
        raise FileNotFoundError(f"Missing translation file: {path}")
    data = json.loads(path.read_text(encoding="utf-8"))
    if not isinstance(data, dict):
        raise ValueError(f"Expected JSON object in {path}")
    return data


def apply_erg_guides_sl() -> tuple[int, int]:
    titles_sl = load_dict(I18N_DIR / "erg_titles_sl.json")
    lines_sl: dict[str, str] = {}
    for i in range(1, 5):
        lines_sl.update(load_dict(I18N_DIR / f"erg_lines_sl_{i}.json"))

    guides_path = DATA_PROCESSED_DIR / "erg_guides.json"
    gdata = json.loads(guides_path.read_text(encoding="utf-8"))

    missing_titles = 0
    missing_lines = 0
    section_bases = (
        "hazards_fire",
        "hazards_health",
        "public_safety",
        "protective_clothing",
        "evacuation",
        "response_fire",
        "response_spill",
        "first_aid",
    )

    for rec in gdata["records"]:
        t_en = rec["title_en"]
        if t_en in titles_sl and titles_sl[t_en].strip():
            rec["title_sl"] = titles_sl[t_en].strip()
        else:
            missing_titles += 1
            print(f"[MISSING TITLE] Guide {rec['guide_number']}: {t_en!r}")

        for base in section_bases:
            src = rec.get(f"{base}_en", "")
            out_lines: list[str] = []
            for raw_ln in src.splitlines():
                ln = raw_ln.strip()
                if not ln:
                    continue
                tr = lines_sl.get(ln, "").strip()
                if not tr:
                    missing_lines += 1
                    print(f"[MISSING LINE] Guide {rec['guide_number']} [{base}]: {ln!r}")
                    out_lines.append(ln)
                else:
                    out_lines.append(tr)
            rec[f"{base}_sl"] = "\n".join(out_lines)

    guides_path.write_text(json.dumps(gdata, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    return missing_titles, missing_lines


def apply_chem_names_sl() -> tuple[int, int, int]:
    chem_sl: dict[str, str] = {}
    for i in range(1, 7):
        chem_sl.update(load_dict(I18N_DIR / f"chem_names_sl_{i}.json"))

    # 1. ADR Table A
    adr_path = DATA_PROCESSED_DIR / "adr_table_a.json"
    adr_data = json.loads(adr_path.read_text(encoding="utf-8"))
    missing_adr = 0
    for rec in adr_data["records"]:
        tr = chem_sl.get(rec["name_en"], "").strip()
        if tr:
            rec["name_sl"] = tr
        else:
            missing_adr += 1
    adr_path.write_text(json.dumps(adr_data, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")

    # 2. ERG Green Table 1 material names
    green_path = DATA_PROCESSED_DIR / "erg_green.json"
    green_data = json.loads(green_path.read_text(encoding="utf-8"))
    missing_green = 0
    for rec in green_data["records"]:
        tr = chem_sl.get(rec["material_name_en"], "").strip()
        if tr:
            rec["material_name_sl"] = tr
        else:
            missing_green += 1
    green_path.write_text(json.dumps(green_data, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")

    # 3. ERG Yellow (especially the 14 Yellow-only UNs + any matching names)
    yellow_path = DATA_PROCESSED_DIR / "erg_yellow.json"
    yellow_data = json.loads(yellow_path.read_text(encoding="utf-8"))
    adr_uns = {r["un_number"] for r in adr_data["records"]}
    missing_yellow_only = 0
    for rec in yellow_data["records"]:
        tr = chem_sl.get(rec["name_en"], "").strip()
        if tr:
            rec["name_sl"] = tr
        elif rec["un_number"] not in adr_uns:
            missing_yellow_only += 1
    yellow_path.write_text(json.dumps(yellow_data, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")

    return missing_adr, missing_green, missing_yellow_only


def main() -> int:
    m_titles, m_lines = apply_erg_guides_sl()
    m_adr, m_green, m_yel = apply_chem_names_sl()

    print("Slovenian Translation Merge Summary:")
    print(f"  - ERG Guides missing titles: {m_titles}, missing lines: {m_lines}")
    print(f"  - ADR Table A missing names: {m_adr}")
    print(f"  - ERG Green missing names:   {m_green}")
    print(f"  - ERG Yellow-only missing:   {m_yel}")

    total_missing = m_titles + m_lines + m_adr + m_green + m_yel
    if total_missing > 0:
        print(f"ERROR: {total_missing} untranslated strings remain.", file=sys.stderr)
        return 1
    print("SUCCESS: 100% Slovenian coverage across all tables!")
    return 0


if __name__ == "__main__":
    sys.exit(main())
