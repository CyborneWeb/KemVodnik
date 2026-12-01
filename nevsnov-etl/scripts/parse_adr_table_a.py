#!/usr/bin/env python3
"""Parse ADR 2025 Volume I Chapter 3.2 Table A (Dangerous Goods List).

ADR Table A spans 126 paired two-page spreads (even PDF pages = Columns 1-11,
odd PDF pages = Columns 12-20 + repeated UN No. & Name). For every row, this
parser verifies 1-to-1 UN alignment between the left and right pages and extracts:
  - un_number (4-char TEXT preserving leading zeros)
  - name_en (plus empty name_sl)
  - adr_class (Col 3a)
  - classification_code (Col 3b)
  - packing_group (Col 4)
  - labels (Col 5)
  - tunnel_code (Col 15 parenthesized tunnel restriction code)
  - kemler_hin (Col 20 Hazard Identification Number)

Exports intermediate structured JSON to data/processed/adr_table_a.json.
"""

from __future__ import annotations

import json
import re
import sys
from pathlib import Path

import pymupdf

from config import (
    ADR_VOL1_PDF_NAME,
    DATA_PROCESSED_DIR,
    get_error_logger,
    resolve_pdf_path,
)

LOGGER = get_error_logger("parse_adr_table_a")

UN_RE = re.compile(r"^\d{4}$")
TUNNEL_RE = re.compile(r"\(([^)]+)\)")


def clean_cell(val: str | None) -> str:
    """Normalize a single table cell string."""
    if not val:
        return ""
    s = val.replace("\xa0", " ").replace("\t", " ").replace("\u2011", "-")
    s = re.sub(r"[\x00-\x09\x0b-\x1f\x7f]", "", s)
    lines = [re.sub(r"\s+", " ", ln).strip() for ln in s.splitlines()]
    lines = [ln for ln in lines if ln]
    if not lines:
        return ""
    out = ""
    for part in lines:
        if not out:
            out = part
        elif out.endswith("-") and not out.endswith(" -"):
            out += part
        else:
            out += " " + part
    return out.strip()


def clean_labels(val: str | None) -> str:
    """Format ADR Column (5) Labels cleanly (e.g., '3 + 6.1 + 8' -> '3+6.1+8')."""
    s = clean_cell(val)
    if not s:
        return ""
    # Normalize spacing around '+' while preserving annotations like '(+13)'
    s = re.sub(r"\s*\+\s*", "+", s)
    return s


def extract_tunnel_code(col15_val: str | None) -> str:
    """Extract tunnel restriction code from ADR Column (15), e.g. '1 (B1000C)' -> '(B1000C)'."""
    s = clean_cell(col15_val)
    if not s:
        return ""
    m = TUNNEL_RE.search(s)
    if m:
        return f"({m.group(1).strip()})"
    return ""


def find_table_a_spreads(doc: pymupdf.Document) -> list[tuple[int, int]]:
    """Locate paired (left_idx, right_idx) 0-based PDF page indices for ADR Table A."""
    start_idx: int | None = None
    end_idx: int | None = None

    for idx in range(len(doc)):
        txt = doc[idx].get_text("text")
        if start_idx is None:
            if "TABLE A" in txt and "DANGEROUS GOODS LIST" in txt and "Copyright" in txt:
                # Data starts on the immediately following page
                start_idx = idx + 1
        else:
            if "3.2.2" in txt and "Table B" in txt:
                end_idx = idx - 1
                break

    if start_idx is None or end_idx is None:
        raise RuntimeError(f"Could not locate ADR Table A page bounds (start={start_idx}, end={end_idx}).")

    if (end_idx - start_idx + 1) % 2 != 0:
        LOGGER.warning(
            "ADR Table A page count is odd (%d..%d); pairing sequentially.",
            start_idx + 1,
            end_idx + 1,
        )

    spreads: list[tuple[int, int]] = []
    for idx in range(start_idx, end_idx, 2):
        spreads.append((idx, idx + 1))
    return spreads


def extract_table_rows(page: pymupdf.Page, pdf_page_no: int, anomalies: list[str]) -> list[list[str | None]]:
    """Run PyMuPDF find_tables on one ADR Table A page and strip header rows."""
    tabs = page.find_tables()
    if not tabs.tables:
        msg = f"ADR Table A PDF p.{pdf_page_no}: no table detected."
        LOGGER.warning(msg)
        anomalies.append(msg)
        return []

    # Pick the largest table on the page
    table = max(tabs.tables, key=lambda t: len(t.extract()))
    rows = table.extract()

    # Locate the column-number header row containing '(1)'
    header_end = 0
    for i, r in enumerate(rows[:6]):
        cells = [clean_cell(c) for c in r]
        if "(1)" in cells and ("(2)" in cells or "(20)" in cells):
            header_end = i + 1
            break
    if header_end == 0:
        msg = f"ADR Table A PDF p.{pdf_page_no}: could not find '(1)' column header row."
        LOGGER.warning(msg)
        anomalies.append(msg)
        return rows

    return rows[header_end:]


def parse_adr_table_a_pdf(pdf_path: Path) -> tuple[list[dict], list[str]]:
    doc = pymupdf.open(pdf_path)
    records: list[dict] = []
    anomalies: list[str] = []

    try:
        spreads = find_table_a_spreads(doc)
        if not spreads:
            raise RuntimeError("No ADR Table A spreads found.")

        for left_idx, right_idx in spreads:
            l_pno = left_idx + 1
            r_pno = right_idx + 1

            left_rows = extract_table_rows(doc[left_idx], l_pno, anomalies)
            right_rows = extract_table_rows(doc[right_idx], r_pno, anomalies)

            # Filter out completely empty rows (if any)
            left_data = [r for r in left_rows if any(clean_cell(c) for c in r)]
            right_data = [r for r in right_rows if any(clean_cell(c) for c in r)]

            if len(left_data) != len(right_data):
                msg = (
                    f"ADR Table A spread pp.{l_pno}-{r_pno}: row count mismatch "
                    f"(left={len(left_data)} vs right={len(right_data)})."
                )
                LOGGER.warning(msg)
                anomalies.append(msg)

            # Determine column indices dynamically from header width if needed
            pair_count = min(len(left_data), len(right_data))
            for ri in range(pair_count):
                lr = left_data[ri]
                rr = right_data[ri]

                # Left page standard 14 cols: [0]=UN, [1]=Name, [2]=Class, [3]=ClassCode, [4]=PG, [5]=Labels
                if len(lr) < 6 or len(rr) < 11:
                    msg = (
                        f"ADR Table A spread pp.{l_pno}-{r_pno} row {ri}: unexpected column count "
                        f"left={len(lr)}, right={len(rr)}"
                    )
                    LOGGER.warning(msg)
                    anomalies.append(msg)
                    continue

                un_left = clean_cell(lr[0])
                name_left = clean_cell(lr[1])
                un_right = clean_cell(rr[-2])
                name_right = clean_cell(rr[-1])

                # Handle continuation rows if a single entry ever split into two rows
                if not un_left and not un_right:
                    msg = (
                        f"ADR Table A spread pp.{l_pno}-{r_pno} row {ri}: empty UN No. "
                        f"(left={lr[:4]}, right={rr[-3:]})"
                    )
                    LOGGER.warning(msg)
                    anomalies.append(msg)
                    continue

                un_num = un_left or un_right
                if un_left and un_right and un_left != un_right:
                    msg = (
                        f"ADR Table A spread pp.{l_pno}-{r_pno} row {ri}: UN mismatch "
                        f"left={un_left!r} vs right={un_right!r}"
                    )
                    LOGGER.warning(msg)
                    anomalies.append(msg)

                if not UN_RE.match(un_num):
                    msg = (
                        f"ADR Table A spread pp.{l_pno}-{r_pno} row {ri}: malformed UN {un_num!r} "
                        f"({name_left})"
                    )
                    LOGGER.warning(msg)
                    anomalies.append(msg)
                    continue

                name_en = name_left or name_right
                if not name_en:
                    msg = f"ADR Table A spread pp.{l_pno}-{r_pno} UN {un_num}: empty Name."
                    LOGGER.warning(msg)
                    anomalies.append(msg)
                    continue

                adr_class = clean_cell(lr[2])
                class_code = clean_cell(lr[3])
                packing_group = clean_cell(lr[4])
                labels = clean_labels(lr[5])

                # Right page standard 11 cols: [3]=Col(15) Transport cat/Tunnel, [8]=Col(20) HIN
                col15_raw = clean_cell(rr[3])
                tunnel_code = extract_tunnel_code(col15_raw)
                kemler_hin = clean_cell(rr[-3])

                # Detect special ADR rows ("CARRIAGE PROHIBITED" / "NOT SUBJECT TO ADR")
                row_text_upper = " ".join(clean_cell(c) for c in lr[2:] + rr[:-2]).upper()
                is_prohibited = "CARRIAGE PROHIBITED" in row_text_upper
                is_not_subject = "NOT SUBJECT TO ADR" in row_text_upper

                # Prevent merged status banner text from leaking into class/PG/labels/HIN
                for special_phrase in ("CARRIAGE PROHIBITED", "NOT SUBJECT TO ADR"):
                    if special_phrase in adr_class.upper():
                        adr_class = ""
                    if special_phrase in class_code.upper():
                        class_code = ""
                    if special_phrase in packing_group.upper():
                        packing_group = ""
                    if special_phrase in labels.upper():
                        labels = ""
                    if special_phrase in kemler_hin.upper():
                        kemler_hin = ""

                records.append(
                    {
                        "un_number": un_num,
                        "name_en": name_en,
                        "name_sl": "",
                        "adr_class": adr_class or None,
                        "classification_code": class_code or None,
                        "packing_group": packing_group or None,
                        "labels": labels or None,
                        "kemler_hin": kemler_hin or None,
                        "tunnel_code": tunnel_code or None,
                        "carriage_prohibited": is_prohibited,
                        "not_subject_to_adr": is_not_subject,
                    }
                )
    finally:
        doc.close()

    return records, anomalies


def main() -> int:
    pdf_path = resolve_pdf_path(ADR_VOL1_PDF_NAME)
    DATA_PROCESSED_DIR.mkdir(parents=True, exist_ok=True)
    out_path = DATA_PROCESSED_DIR / "adr_table_a.json"

    records, anomalies = parse_adr_table_a_pdf(pdf_path)

    unique_uns = sorted({r["un_number"] for r in records})
    with_hin = sum(1 for r in records if r["kemler_hin"])
    with_tunnel = sum(1 for r in records if r["tunnel_code"])
    prohibited = sum(1 for r in records if r["carriage_prohibited"])
    not_subject = sum(1 for r in records if r["not_subject_to_adr"])

    payload = {
        "source": ADR_VOL1_PDF_NAME,
        "count": len(records),
        "unique_un_count": len(unique_uns),
        "with_kemler_hin_count": with_hin,
        "with_tunnel_code_count": with_tunnel,
        "carriage_prohibited_count": prohibited,
        "not_subject_to_adr_count": not_subject,
        "records": records,
    }
    out_path.write_text(json.dumps(payload, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")

    print(f"Wrote {len(records)} ADR 2025 Table A rows ({len(unique_uns)} unique UNs) to {out_path}")
    print(f"  - Rows with Kemler/HIN: {with_hin}")
    print(f"  - Rows with Tunnel code: {with_tunnel}")
    print(f"  - Carriage prohibited rows: {prohibited}")
    print(f"  - Not subject to ADR rows: {not_subject}")
    print(f"  - Anomalies logged: {len(anomalies)}")
    print("  - Sample records:")
    for sample in (records[0], records[500], records[-1]):
        print(
            f"      UN {sample['un_number']} | cls={sample['adr_class']} ({sample['classification_code']}) "
            f"| PG={sample['packing_group']} | HIN={sample['kemler_hin']} | tun={sample['tunnel_code']} "
            f"| {sample['name_en'][:55]}"
        )
    return 0


if __name__ == "__main__":
    sys.exit(main())
