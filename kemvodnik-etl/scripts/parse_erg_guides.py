#!/usr/bin/env python3
"""Parse ERG 2024 Orange Guides (Guides 111-174) into structured JSON.

Extracts all active Orange Guides from ERG2024-Eng-Web-a.pdf into
data/processed/erg_guides.json with both English (`*_en`) and empty Slovenian
(`*_sl`) fields ready for safety-verified translation.

Safety rules enforced:
- Spatial sorting via PyMuPDF text dict (fixes out-of-order PDF content streams).
- Dynamic section boundary detection (handles varying order of FIRE OR EXPLOSION vs HEALTH).
- Metric-only distance normalization (strips parenthetical imperial feet/mile conversions).
- Zero silent failures: any unexpected text, blank guide, empty bullet, or missing section
  is logged to data/processed/parse_errors.log.
"""

from __future__ import annotations

import json
import re
import sys
from dataclasses import dataclass
from pathlib import Path

import pymupdf

from config import (
    DATA_PROCESSED_DIR,
    ERG_PDF_NAME,
    get_error_logger,
    resolve_pdf_path,
)

LOGGER = get_error_logger("parse_erg_guides")

GUIDE_NUM_RE = re.compile(r"^(1[1-7]\d)$")
PAGE_FOOTER_RE = re.compile(r"^Page\s+\d+$", re.IGNORECASE)
IMPERIAL_DIST_PAREN_RE = re.compile(
    r"\s*\(\s*\d+(?:[.,/]\d+)?\s*(?:feet|foot|miles?)\s*\)",
    re.IGNORECASE,
)

# Mapping from PDF section headers to output schema base field names
LEFT_SECTION_MAP = {
    "FIRE OR EXPLOSION": "hazards_fire",
    "HEALTH": "hazards_health",
    "PUBLIC SAFETY": "public_safety",
    "PROTECTIVE CLOTHING": "protective_clothing",
    "EVACUATION": "evacuation",
}

RIGHT_SECTION_MAP = {
    "FIRE": "response_fire",
    "SPILL OR LEAK": "response_spill",
    "FIRST AID": "first_aid",
}

CONTAINER_BANNERS = {"POTENTIAL HAZARDS", "EMERGENCY RESPONSE"}

REQUIRED_SECTION_BASES = (
    "hazards_fire",
    "hazards_health",
    "public_safety",
    "protective_clothing",
    "evacuation",
    "response_fire",
    "response_spill",
    "first_aid",
)

# Standalone bold subheadings (e.g., "Small Fire") whose next line starts a new block
SUBHEADING_PREFIXES = (
    "Specific First Aid",
    "Immediate precautionary measure",
    "Small Fire",
    "Large Fire",
    "Fire Involving",
    "CARGO Fire",
    "TIRE or VEHICLE Fire",
    "Small Spill",
    "Large Spill",
    "Small Dry Spill",
    "Small Liquid Spill",
    "Small Spill or Leak",
    "Large Spill or Leak",
    "Spill",
    "Fire",
    "Dry Spill",
    "Liquid Spill",
    "Tank Car",
)


@dataclass
class TextLine:
    y0: float
    x0: float
    y1: float
    x1: float
    max_size: float
    all_bold: bool
    has_bold: bool
    fonts: tuple[str, ...]
    colors: tuple[int, ...]
    text: str


def clean_raw_text(text: str) -> str:
    """Normalize NBSP/tabs, strip control chars, collapse internal whitespace."""
    text = text.replace("\xa0", " ").replace("\t", " ")
    text = re.sub(r"[\x00-\x1f\x7f]", "", text)
    text = re.sub(r"\s+", " ", text)
    return text.strip()


def extract_sorted_lines(page: pymupdf.Page) -> list[TextLine]:
    """Extract visually ordered text lines with font/style metadata."""
    lines: list[TextLine] = []
    for block in page.get_text("dict")["blocks"]:
        if block["type"] != 0:
            continue
        for line in block["lines"]:
            spans = [s for s in line["spans"] if s["text"].strip()]
            if not spans:
                continue
            raw_text = "".join(s["text"] for s in line["spans"])
            txt = clean_raw_text(raw_text)
            if not txt:
                continue
            x0, y0, x1, y1 = line["bbox"]
            max_size = max(round(s["size"], 1) for s in spans)
            fonts = tuple(sorted({s["font"] for s in spans}))
            colors = tuple(sorted({int(s["color"]) for s in spans}))
            all_bold = all("Bold" in s["font"] or "Demi" in s["font"] for s in spans)
            has_bold = any("Bold" in s["font"] or "Demi" in s["font"] for s in spans)
            lines.append(
                TextLine(
                    y0=y0,
                    x0=x0,
                    y1=y1,
                    x1=x1,
                    max_size=max_size,
                    all_bold=all_bold,
                    has_bold=has_bold,
                    fonts=fonts,
                    colors=colors,
                    text=txt,
                )
            )
    lines.sort(key=lambda ln: (round(ln.y0, 1), round(ln.x0, 1)))
    return lines


def find_orange_guide_pairs(doc: pymupdf.Document) -> list[tuple[int, int, int]]:
    """Locate (guide_number, left_page_idx, right_page_idx) pairs for Guides 111-174."""
    pages_by_guide: dict[int, list[int]] = {}
    for idx in range(len(doc)):
        page = doc[idx]
        # Fast filter: look only at top header region (y < 52)
        header_rect = pymupdf.Rect(0, 0, page.rect.width, 55)
        header_text = page.get_text("text", clip=header_rect)
        if "GUIDE" not in header_text:
            continue
        # Confirm 16pt GUIDE + 3-digit guide number in header
        found_guide_label = False
        found_num: int | None = None
        for block in page.get_text("dict", clip=header_rect)["blocks"]:
            if block["type"] != 0:
                continue
            for line in block["lines"]:
                txt = clean_raw_text("".join(s["text"] for s in line["spans"]))
                max_sz = max((round(s["size"], 1) for s in line["spans"] if s["text"].strip()), default=0.0)
                if max_sz >= 15.0 and txt == "GUIDE":
                    found_guide_label = True
                elif max_sz >= 15.0 and GUIDE_NUM_RE.match(txt):
                    found_num = int(txt)
        if found_guide_label and found_num is not None:
            pages_by_guide.setdefault(found_num, []).append(idx)

    pairs: list[tuple[int, int, int]] = []
    for gnum in sorted(pages_by_guide):
        pidxs = pages_by_guide[gnum]
        if len(pidxs) != 2:
            LOGGER.warning("Guide %d expected 2 pages, found %s", gnum, [p + 1 for p in pidxs])
            continue
        pairs.append((gnum, pidxs[0], pidxs[1]))
    return pairs


def is_blank_guide(lines: list[TextLine]) -> bool:
    """Return True if guide page is explicitly 'Intentionally left blank'."""
    joined = " ".join(ln.text.lower() for ln in lines)
    return "intentionally left blank" in joined and "no materials that refer to this guide" in joined


def extract_title(lines: list[TextLine]) -> str:
    """Extract guide title from the top orange banner (y < 52, white 11pt AvantGarde)."""
    title_parts = [
        ln.text
        for ln in lines
        if ln.y0 < 52.0
        and 16777215 in ln.colors
        and ln.text != "GUIDE"
        and not GUIDE_NUM_RE.match(ln.text)
    ]
    joined = ""
    for part in title_parts:
        if not joined:
            joined = part
        elif joined.endswith("/") or (joined.endswith("-") and not joined.endswith(" -")):
            joined += part
        else:
            joined += " " + part
    return clean_raw_text(joined)


def is_erap_or_footer(ln: TextLine) -> bool:
    """Detect page footers, Canadian ERAP box, and side tab markers."""
    if ln.y0 >= 525.0:
        return True
    if ln.y0 < 52.0:
        return True
    if PAGE_FOOTER_RE.match(ln.text) or ln.text == "ERG 2024":
        return True
    if ln.text.lower() == "guides (orange section)":
        return True
    # Canadian ERAP disclaimer box at bottom of right pages (y >= 498, 8pt)
    if ln.y0 >= 498.0 and ln.max_size <= 8.2:
        low = ln.text.lower()
        if "in canada" in low or "erap" in low or "emergency response assistance plan" in low:
            return True
    return False


def is_title_footnote(ln: TextLine) -> bool:
    """Detect bottom-of-page title footnotes (11pt AvantGardeSC-Demi, y >= 494)."""
    return ln.y0 >= 493.0 and ln.max_size >= 10.5 and any("AvantGarde" in f for f in ln.fonts)


def format_section_lines(lines: list[TextLine], base_x: float) -> str:
    """Reassemble visually wrapped PDF lines into clean logical bullets & paragraphs."""
    paragraphs: list[str] = []
    prev_was_bold_subheading = False

    for ln in lines:
        txt = ln.text
        # Handle bullet prefix normalization
        if txt == "•":
            # Dangling empty bullet (e.g. ERG 2024 Guide 174 p.281)
            continue

        is_bullet = txt.startswith("•")
        if is_bullet:
            body = txt[1:].strip()
            if not body:
                continue
            paragraphs.append(f"• {body}")
            prev_was_bold_subheading = False
            continue

        # Detect standalone bold subheadings (e.g., "Small Fire", "Large Spill", "Fire")
        is_callout = any(txt.startswith(pfx) for pfx in ("CAUTION:", "NOTE:", "WARNING:"))
        is_subheading = (
            not is_callout
            and ln.all_bold
            and ln.x0 <= base_x + 2.5
            and (
                len(txt) <= 65
                or any(txt.startswith(pfx) for pfx in SUBHEADING_PREFIXES)
            )
            and not txt.endswith(".")
        )
        # Note: some bold lines like "CARGO." or "NO RISK OF FIRE." are bold continuations
        # of an ALL-CAPS bold bullet (like Guide 112); those are indented (x0 > base_x + 4)
        # or end with a period, so `ln.x0 <= base_x + 2.5` and `not txt.endswith(".")` protects them!

        starts_new_block = (
            not paragraphs
            or prev_was_bold_subheading
            or is_subheading
            or any(txt.startswith(pfx) for pfx in ("CAUTION:", "NOTE:", "WARNING:", "Refer to ", "Specific First Aid"))
        )

        if starts_new_block:
            paragraphs.append(txt)
            prev_was_bold_subheading = is_subheading
        else:
            # Join wrapped continuation line onto current bullet/paragraph
            prev = paragraphs[-1]
            if prev.endswith("-") and not prev.endswith(" -"):
                paragraphs[-1] = prev + txt
            else:
                paragraphs[-1] = f"{prev} {txt}"
            prev_was_bold_subheading = False

    joined = "\n".join(paragraphs)
    # Strip parenthetical imperial distance equivalents (metric only)
    joined = IMPERIAL_DIST_PAREN_RE.sub("", joined)
    # Clean any stray double spaces before punctuation caused by parenthetical removal
    joined = re.sub(r" {2,}", " ", joined)
    joined = re.sub(r" ([.,;:])", r"\1", joined)
    return joined.strip()


def parse_guide_page(
    lines: list[TextLine],
    section_map: dict[str, str],
    guide_number: int,
    side_label: str,
    anomalies: list[str],
) -> tuple[dict[str, str], list[str]]:
    """Split a single Orange Guide page into its structured sections."""
    buckets: dict[str, list[TextLine]] = {}
    footnotes: list[str] = []
    current_key: str | None = None

    # Base left margin differs slightly between Left (even) and Right (odd) pages
    base_x = 27.2 if side_label == "L" else 35.8

    for ln in lines:
        if is_erap_or_footer(ln):
            continue
        if is_title_footnote(ln):
            footnotes.append(ln.text)
            continue

        # Detect top-level section banners and subsection headings
        if ln.all_bold and ln.max_size >= 9.0:
            if ln.text in CONTAINER_BANNERS:
                current_key = None
                continue
            if ln.text in section_map:
                current_key = section_map[ln.text]
                buckets.setdefault(current_key, [])
                continue

        if current_key is None:
            msg = (
                f"Guide {guide_number} ({side_label}): text outside recognized section "
                f"at y={ln.y0:.1f}: {ln.text!r}"
            )
            LOGGER.warning(msg)
            anomalies.append(msg)
            continue

        if ln.text == "•":
            msg = (
                f"Guide {guide_number} ({side_label}) [{current_key}]: "
                f"stripped dangling empty bullet at y={ln.y0:.1f}"
            )
            LOGGER.warning(msg)
            anomalies.append(msg)
            continue

        buckets[current_key].append(ln)

    formatted: dict[str, str] = {}
    for key, sec_lines in buckets.items():
        formatted[key] = format_section_lines(sec_lines, base_x=base_x)

    return formatted, footnotes


def parse_erg_guides_pdf(pdf_path: Path) -> tuple[list[dict], list[int], list[str]]:
    """Parse all active ERG 2024 Orange Guides."""
    doc = pymupdf.open(pdf_path)
    anomalies: list[str] = []
    blank_guides: list[int] = []
    guides: list[dict] = []

    try:
        pairs = find_orange_guide_pairs(doc)
        if not pairs:
            raise RuntimeError("No Orange Guides found in ERG PDF.")

        for gnum, left_idx, right_idx in pairs:
            left_lines = extract_sorted_lines(doc[left_idx])
            right_lines = extract_sorted_lines(doc[right_idx])

            if is_blank_guide(left_lines) and is_blank_guide(right_lines):
                blank_guides.append(gnum)
                continue

            title_l = extract_title(left_lines)
            title_r = extract_title(right_lines)
            if not title_l and not title_r:
                msg = f"Guide {gnum}: missing title on both pages."
                LOGGER.warning(msg)
                anomalies.append(msg)
            elif title_l and title_r and title_l != title_r:
                msg = f"Guide {gnum}: title mismatch L={title_l!r} vs R={title_r!r}"
                LOGGER.warning(msg)
                anomalies.append(msg)
            title_en = title_l or title_r

            left_sections, left_footnotes = parse_guide_page(
                left_lines, LEFT_SECTION_MAP, gnum, "L", anomalies
            )
            right_sections, right_footnotes = parse_guide_page(
                right_lines, RIGHT_SECTION_MAP, gnum, "R", anomalies
            )

            merged_sections = {**left_sections, **right_sections}

            # If a guide has a title "*" footnote (e.g. Guide 112, 114, 173), append cleanly
            # to public_safety or keep title exact and log? For Guide 173 ("* Some substances may
            # also be flammable, corrosive and/or oxidizing"), keeping it attached to title_en
            # preserves safety info without losing it; for 112/114 ("Compatibility Group" Glossary ref)
            # it explains the "*" in "Explosives*".
            all_footnotes = left_footnotes + right_footnotes
            if all_footnotes:
                fn_text = clean_raw_text(" ".join(all_footnotes))
                fn_text = re.sub(r"^\*\s*", "", fn_text)
                if "*" in title_en:
                    title_en = f"{title_en} [{fn_text}]"

            # Verify every required section exists and is non-empty
            for base in REQUIRED_SECTION_BASES:
                if not merged_sections.get(base):
                    msg = f"Guide {gnum}: empty or missing section '{base}'."
                    LOGGER.warning(msg)
                    anomalies.append(msg)

            record = {
                "guide_number": gnum,
                "title_en": title_en,
                "title_sl": "",
                "hazards_fire_en": merged_sections.get("hazards_fire", ""),
                "hazards_fire_sl": "",
                "hazards_health_en": merged_sections.get("hazards_health", ""),
                "hazards_health_sl": "",
                "public_safety_en": merged_sections.get("public_safety", ""),
                "public_safety_sl": "",
                "protective_clothing_en": merged_sections.get("protective_clothing", ""),
                "protective_clothing_sl": "",
                "evacuation_en": merged_sections.get("evacuation", ""),
                "evacuation_sl": "",
                "response_fire_en": merged_sections.get("response_fire", ""),
                "response_fire_sl": "",
                "response_spill_en": merged_sections.get("response_spill", ""),
                "response_spill_sl": "",
                "first_aid_en": merged_sections.get("first_aid", ""),
                "first_aid_sl": "",
            }
            guides.append(record)
    finally:
        doc.close()

    return guides, blank_guides, anomalies


def main() -> int:
    pdf_path = resolve_pdf_path(ERG_PDF_NAME)
    DATA_PROCESSED_DIR.mkdir(parents=True, exist_ok=True)
    out_path = DATA_PROCESSED_DIR / "erg_guides.json"

    guides, blank_guides, anomalies = parse_erg_guides_pdf(pdf_path)

    payload = {
        "source": ERG_PDF_NAME,
        "count": len(guides),
        "blank_guides": blank_guides,
        "records": guides,
    }
    out_path.write_text(json.dumps(payload, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")

    # Sanity check for any leftover imperial distance units
    leftover_imperial = []
    for g in guides:
        for k, v in g.items():
            if isinstance(v, str) and re.search(r"\b(?:feet|foot|miles?)\b", v, re.IGNORECASE):
                leftover_imperial.append((g["guide_number"], k, v))

    print(f"Wrote {len(guides)} active Orange Guides to {out_path}")
    print(f"  - Guide range: {guides[0]['guide_number']}..{guides[-1]['guide_number']}")
    print(f"  - Intentionally blank guides skipped: {blank_guides}")
    print(f"  - Anomalies logged: {len(anomalies)}")
    print(f"  - Leftover feet/mile references: {len(leftover_imperial)}")
    if leftover_imperial:
        for item in leftover_imperial[:5]:
            print(f"      Guide {item[0]} [{item[1]}]: {item[2][:120]}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
