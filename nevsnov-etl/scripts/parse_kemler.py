#!/usr/bin/env python3
"""Parse Kemler / Hazard Identification Numbers (HIN) from ERG 2024 (printed pp. 19-21).

Exports intermediate structured JSON to data/processed/kemler.json with both
English (`description_en`) and empty Slovenian (`description_sl`) fields ready
for safety-verified translation.
"""

from __future__ import annotations

import json
import re
import sys
from pathlib import Path

import pymupdf

from config import (
    DATA_PROCESSED_DIR,
    ERG_PDF_NAME,
    get_error_logger,
    resolve_pdf_path,
)

LOGGER = get_error_logger("parse_kemler")

KEMLER_CODE_RE = re.compile(r"^X?\d{2,3}$")
HEADER_TEXTS = {
    "HAZARD IDENTIFICATION NUMBERS",
    "DISPLAYED ON SOME INTERMODAL CONTAINERS",
    "The hazard identification numbers listed below have the following meanings:",
}
PAGE_FOOTER_RE = re.compile(r"^Page\s+\d+$", re.IGNORECASE)


def clean_text(text: str) -> str:
    """Normalize whitespace and strip non-printable control characters."""
    text = text.replace("\xa0", " ").replace("\t", " ")
    text = re.sub(r"[\x00-\x1f\x7f]", "", text)
    text = re.sub(r"\s+", " ", text)
    return text.strip()


def find_kemler_table_pages(doc: pymupdf.Document) -> list[int]:
    """Locate 0-based page indices containing the Kemler code definitions table."""
    start_idx: int | None = None
    for idx in range(len(doc)):
        text = doc[idx].get_text("text")
        if "The hazard identification numbers listed below have the following meanings:" in text:
            start_idx = idx
            break

    if start_idx is None:
        raise RuntimeError("Could not locate Kemler table start page in ERG PDF.")

    pages: list[int] = []
    for idx in range(start_idx, min(start_idx + 10, len(doc))):
        text = doc[idx].get_text("text")
        if "HAZARD IDENTIFICATION NUMBERS" in text.upper():
            pages.append(idx)
        else:
            break
    return pages


def parse_kemler_pdf(pdf_path: Path) -> tuple[list[dict], list[str]]:
    """Extract all Kemler codes and English descriptions from ERG 2024 PDF."""
    doc = pymupdf.open(pdf_path)
    anomalies: list[str] = []
    records: list[dict] = []
    seen_codes: set[str] = set()

    try:
        page_indices = find_kemler_table_pages(doc)
        if not page_indices:
            raise RuntimeError("No Kemler pages detected.")

        for page_idx in page_indices:
            page = doc[page_idx]
            pdf_page_no = page_idx + 1

            # Extract lines with bounding boxes sorted top-to-bottom, left-to-right
            raw_lines: list[tuple[float, float, str]] = []
            for block in page.get_text("dict")["blocks"]:
                if block["type"] != 0:
                    continue
                for line in block["lines"]:
                    txt = clean_text("".join(span["text"] for span in line["spans"]))
                    if not txt:
                        continue
                    x0, y0 = line["bbox"][0], line["bbox"][1]
                    raw_lines.append((y0, x0, txt))

            raw_lines.sort(key=lambda item: (round(item[0], 1), round(item[1], 1)))

            # Filter headers, footers, and intro sentence
            code_entries: list[tuple[float, str]] = []
            desc_entries: list[tuple[float, str]] = []

            for y0, x0, txt in raw_lines:
                if y0 < 40.0 or y0 > 520.0:
                    if txt not in HEADER_TEXTS and not PAGE_FOOTER_RE.match(txt):
                        msg = f"PDF p.{pdf_page_no}: unexpected margin text at y={y0:.1f}, x={x0:.1f}: {txt!r}"
                        LOGGER.warning(msg)
                        anomalies.append(msg)
                    continue
                if txt in HEADER_TEXTS or PAGE_FOOTER_RE.match(txt):
                    continue

                if x0 < 50.0:
                    if KEMLER_CODE_RE.match(txt):
                        code_entries.append((y0, txt))
                    else:
                        msg = f"PDF p.{pdf_page_no}: malformed code in left column at y={y0:.1f}: {txt!r}"
                        LOGGER.warning(msg)
                        anomalies.append(msg)
                else:
                    desc_entries.append((y0, txt))

            # Assign every description line to its corresponding Kemler code by y-band
            if not code_entries:
                msg = f"PDF p.{pdf_page_no}: no Kemler codes extracted."
                LOGGER.warning(msg)
                anomalies.append(msg)
                continue

            for idx_c, (code_y, code) in enumerate(code_entries):
                next_code_y = (
                    code_entries[idx_c + 1][0] - 2.0
                    if idx_c + 1 < len(code_entries)
                    else 520.0
                )
                matched_desc = [
                    d_txt
                    for d_y, d_txt in desc_entries
                    if (code_y - 2.5) <= d_y < next_code_y
                ]

                if not matched_desc:
                    msg = f"PDF p.{pdf_page_no}: code {code!r} at y={code_y:.1f} has empty description."
                    LOGGER.warning(msg)
                    anomalies.append(msg)
                    continue

                description_en = clean_text(" ".join(matched_desc))
                # Fix hyphenated line-breaks if any exist (e.g., "fire- intensifying")
                description_en = re.sub(r"-\s+", "-", description_en)

                if code in seen_codes:
                    msg = f"PDF p.{pdf_page_no}: duplicate Kemler code {code!r}."
                    LOGGER.warning(msg)
                    anomalies.append(msg)
                    continue

                seen_codes.add(code)
                reacts_with_water = code.startswith("X") or (
                    "reacts with water" in description_en.lower()
                    or "reacts dangerously with water" in description_en.lower()
                )
                records.append(
                    {
                        "code": code,
                        "description_en": description_en,
                        "description_sl": "",
                        "reacts_with_water": reacts_with_water,
                    }
                )

            # Check for orphan description lines above first code on page
            first_y = code_entries[0][0] - 2.5
            for d_y, d_txt in desc_entries:
                if d_y < first_y:
                    msg = (
                        f"PDF p.{pdf_page_no}: orphan description line above first code "
                        f"at y={d_y:.1f}: {d_txt!r}"
                    )
                    LOGGER.warning(msg)
                    anomalies.append(msg)
    finally:
        doc.close()

    return records, anomalies


def main() -> int:
    pdf_path = resolve_pdf_path(ERG_PDF_NAME)
    DATA_PROCESSED_DIR.mkdir(parents=True, exist_ok=True)
    out_path = DATA_PROCESSED_DIR / "kemler.json"

    records, anomalies = parse_kemler_pdf(pdf_path)

    payload = {
        "source": ERG_PDF_NAME,
        "count": len(records),
        "records": records,
    }
    out_path.write_text(json.dumps(payload, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")

    water_count = sum(1 for r in records if r["reacts_with_water"])
    x_count = sum(1 for r in records if r["code"].startswith("X"))
    non_x_water = water_count - x_count

    print(f"Wrote {len(records)} Kemler codes to {out_path}")
    print(f"  - Water-reactive (reacts_with_water=True): {water_count} ({x_count} X-prefixed + {non_x_water} non-X)")
    print(f"  - Anomalies logged: {len(anomalies)}")
    print("  - Sample records:")
    for sample in (records[0], records[15], records[-1]):
        print(f"      {sample['code']:>4s} | water={str(sample['reacts_with_water']):5s} | {sample['description_en']}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
