#!/usr/bin/env python3
"""Parse ERG 2024 Yellow Section (UN/ID Numerical Index) into structured JSON.

Extracts every UN/ID -> Guide No., Polymerization flag (`P`), Material Name, and
programmatic Green Highlight (`is_tih_green`) flag by decomposing PyMuPDF
drawing paths into individual cell rectangles.

Exports to data/processed/erg_yellow.json with `_en` and empty `_sl` fields.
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

LOGGER = get_error_logger("parse_erg_yellow")

UN_RE = re.compile(r"^\d{4}$")
GUIDE_RE = re.compile(r"^(1[1-7]\d)(P)?$")
DASH_ID_RE = re.compile(r"^[—–-]+$")


def clean_text(text: str) -> str:
    text = text.replace("\xa0", " ").replace("\t", " ")
    text = re.sub(r"[\x00-\x1f\x7f]", "", text)
    text = re.sub(r"\s+", " ", text)
    return text.strip()


def find_yellow_pages(doc: pymupdf.Document) -> list[int]:
    """Locate 0-based PDF page indices for ERG Yellow Section data tables."""
    pages: list[int] = []
    in_yellow = False
    for idx in range(len(doc)):
        txt = doc[idx].get_text("text")
        up = txt.upper()
        if "INTRODUCTION TO YELLOW SECTION" in up:
            in_yellow = True
            continue
        if in_yellow and "INTRODUCTION TO BLUE SECTION" in up:
            break
        if in_yellow and "ID" in txt and "Guide" in txt and "Name of Material" in txt:
            pages.append(idx)
    return pages


def extract_green_rects(page: pymupdf.Page) -> list[pymupdf.Rect]:
    """Decompose green-filled drawing paths into individual row/cell rectangles."""
    rects: list[pymupdf.Rect] = []
    for d in page.get_drawings():
        fill = d.get("fill")
        if not fill or len(fill) != 3:
            continue
        r, g, b = fill
        # ERG green highlight RGB is ~(0.552, 0.778, 0.247)
        if g > r + 0.10 and g > b + 0.10:
            found_sub_re = False
            for item in d.get("items", []):
                if item[0] == "re":
                    rects.append(pymupdf.Rect(item[1]))
                    found_sub_re = True
            if not found_sub_re and d.get("rect"):
                rects.append(pymupdf.Rect(d["rect"]))
    return rects


def point_in_any_rect(x: float, y: float, rects: list[pymupdf.Rect]) -> bool:
    pt = pymupdf.Point(x, y)
    return any(rect.contains(pt) for rect in rects)


def group_words_by_y(words: list[tuple], y_tol: float = 2.5) -> list[tuple[float, float, float, float, str]]:
    """Group word tuples (x0,y0,x1,y1,word,...) on similar y0 into sorted line tuples."""
    if not words:
        return []
    words_sorted = sorted(words, key=lambda w: (w[1], w[0]))
    groups: list[list[tuple]] = []
    for w in words_sorted:
        if not groups or abs(w[1] - groups[-1][0][1]) > y_tol:
            groups.append([w])
        else:
            groups[-1].append(w)

    lines: list[tuple[float, float, float, float, str]] = []
    for grp in groups:
        grp.sort(key=lambda w: w[0])
        x0 = min(w[0] for w in grp)
        y0 = min(w[1] for w in grp)
        x1 = max(w[2] for w in grp)
        y1 = max(w[3] for w in grp)
        txt = clean_text(" ".join(w[4] for w in grp))
        if txt:
            lines.append((y0, y1, x0, x1, txt))
    lines.sort(key=lambda item: item[0])
    return lines


def join_name_lines(name_lines: list[str]) -> str:
    """Join multi-line material names cleanly, preserving compound hyphens."""
    out = ""
    for part in name_lines:
        if not out:
            out = part
        elif out.endswith("-") and not out.endswith(" -"):
            out += part
        else:
            out += " " + part
    return clean_text(out)


def parse_panel(
    words: list[tuple],
    id_max_x: float,
    guide_max_x: float,
    green_rects: list[pymupdf.Rect],
    pdf_page_no: int,
    panel_name: str,
    anomalies: list[str],
) -> tuple[list[dict], list[dict]]:
    """Parse one vertical panel (Left or Right) of a Yellow section page."""
    id_words = [w for w in words if w[0] < id_max_x]
    guide_words = [w for w in words if id_max_x <= w[0] < guide_max_x]
    name_words = [w for w in words if w[0] >= guide_max_x]

    id_lines = group_words_by_y(id_words)
    guide_lines = group_words_by_y(guide_words)
    name_lines = group_words_by_y(name_words)

    if not id_lines and not guide_lines and not name_lines:
        return [], []

    # Pair each ID line with its Guide line at matching y0
    anchors: list[dict] = []
    used_guide_indices: set[int] = set()

    for id_y0, id_y1, id_x0, id_x1, id_txt in id_lines:
        best_gi: int | None = None
        best_dy = 999.0
        for gi, (g_y0, g_y1, g_x0, g_x1, g_txt) in enumerate(guide_lines):
            if gi in used_guide_indices:
                continue
            dy = abs(g_y0 - id_y0)
            if dy < best_dy and dy <= 3.5:
                best_dy = dy
                best_gi = gi

        if best_gi is None:
            msg = (
                f"Yellow PDF p.{pdf_page_no} ({panel_name}): ID {id_txt!r} at y={id_y0:.1f} "
                f"has no matching Guide No."
            )
            LOGGER.warning(msg)
            anomalies.append(msg)
            continue

        used_guide_indices.add(best_gi)
        g_y0, g_y1, g_x0, g_x1, g_txt = guide_lines[best_gi]
        anchors.append(
            {
                "y0": id_y0,
                "y1": max(id_y1, g_y1),
                "id_cx": (id_x0 + id_x1) / 2.0,
                "id_cy": (id_y0 + id_y1) / 2.0,
                "g_cx": (g_x0 + g_x1) / 2.0,
                "g_cy": (g_y0 + g_y1) / 2.0,
                "id_txt": id_txt,
                "guide_txt": g_txt,
            }
        )

    # Report any unmatched guide numbers
    for gi, (g_y0, _, _, _, g_txt) in enumerate(guide_lines):
        if gi not in used_guide_indices:
            msg = (
                f"Yellow PDF p.{pdf_page_no} ({panel_name}): orphan Guide {g_txt!r} at y={g_y0:.1f}"
            )
            LOGGER.warning(msg)
            anomalies.append(msg)

    anchors.sort(key=lambda a: a["y0"])

    records: list[dict] = []
    explosive_rules: list[dict] = []

    for idx_a, anc in enumerate(anchors):
        next_y0 = anchors[idx_a + 1]["y0"] - 2.5 if idx_a + 1 < len(anchors) else 525.0
        matched_names = [
            n_txt
            for n_y0, _, _, _, n_txt in name_lines
            if (anc["y0"] - 2.5) <= n_y0 < next_y0
        ]
        if not matched_names:
            msg = (
                f"Yellow PDF p.{pdf_page_no} ({panel_name}): ID {anc['id_txt']!r} "
                f"(Guide {anc['guide_txt']!r}) has empty Name of Material."
            )
            LOGGER.warning(msg)
            anomalies.append(msg)
            continue

        name_en = join_name_lines(matched_names)

        # Parse guide number & Polymerization (P)
        gm = GUIDE_RE.match(anc["guide_txt"])
        if not gm:
            msg = (
                f"Yellow PDF p.{pdf_page_no} ({panel_name}): malformed Guide No. "
                f"{anc['guide_txt']!r} for ID {anc['id_txt']!r}"
            )
            LOGGER.warning(msg)
            anomalies.append(msg)
            continue

        guide_num = int(gm.group(1))
        has_poly = bool(gm.group(2))

        # Programmatic green highlight detection (verify ID & Guide cells agree)
        id_green = point_in_any_rect(anc["id_cx"], anc["id_cy"], green_rects)
        guide_green = point_in_any_rect(anc["g_cx"], anc["g_cy"], green_rects)
        if id_green != guide_green:
            msg = (
                f"Yellow PDF p.{pdf_page_no} ({panel_name}): green highlight mismatch "
                f"ID={id_green} vs Guide={guide_green} for {anc['id_txt']!r} ({name_en})"
            )
            LOGGER.warning(msg)
            anomalies.append(msg)
        is_tih_green = id_green or guide_green

        id_clean = anc["id_txt"].replace(" ", "")
        if DASH_ID_RE.match(id_clean):
            explosive_rules.append(
                {
                    "un_number": None,
                    "erg_guide_id": guide_num,
                    "has_polymerization": has_poly,
                    "is_tih_green": is_tih_green,
                    "name_en": name_en,
                    "name_sl": "",
                }
            )
            continue

        if not UN_RE.match(id_clean):
            msg = (
                f"Yellow PDF p.{pdf_page_no} ({panel_name}): malformed UN/ID number "
                f"{anc['id_txt']!r} ({name_en})"
            )
            LOGGER.warning(msg)
            anomalies.append(msg)
            continue

        records.append(
            {
                "un_number": id_clean,
                "erg_guide_id": guide_num,
                "has_polymerization": has_poly,
                "is_tih_green": is_tih_green,
                "name_en": name_en,
                "name_sl": "",
            }
        )

    # Check for orphan name lines above first anchor
    if anchors:
        first_y0 = anchors[0]["y0"] - 2.5
        for n_y0, _, _, _, n_txt in name_lines:
            if n_y0 < first_y0:
                msg = (
                    f"Yellow PDF p.{pdf_page_no} ({panel_name}): orphan name text "
                    f"above first row at y={n_y0:.1f}: {n_txt!r}"
                )
                LOGGER.warning(msg)
                anomalies.append(msg)

    return records, explosive_rules


def parse_erg_yellow_pdf(pdf_path: Path) -> tuple[list[dict], list[dict], list[str]]:
    doc = pymupdf.open(pdf_path)
    all_records: list[dict] = []
    all_explosive_rules: list[dict] = []
    anomalies: list[str] = []

    try:
        yellow_pages = find_yellow_pages(doc)
        if not yellow_pages:
            raise RuntimeError("Could not locate ERG Yellow section pages.")

        for page_idx in yellow_pages:
            page = doc[page_idx]
            pdf_page_no = page_idx + 1
            green_rects = extract_green_rects(page)

            # Determine panel & column x-boundaries from page header ("ID", "Guide")
            words = page.get_text("words")
            # Body words sit strictly below header (y1 <= 34.1) and above footer (y0 >= 529)
            body_words = [w for w in words if 38.0 <= w[1] < 525.0]
            if not body_words:
                continue

            # Measure exact column thresholds from this page's odd/even parity
            if pdf_page_no % 2 == 1:
                split_x = 196.0
                left_id_max, left_guide_max = 48.5, 73.5
                right_id_max, right_guide_max = 222.5, 247.5
            else:
                split_x = 194.0
                left_id_max, left_guide_max = 46.0, 71.0
                right_id_max, right_guide_max = 220.0, 245.0

            left_words = [w for w in body_words if w[0] < split_x]
            right_words = [w for w in body_words if w[0] >= split_x]

            l_rec, l_exp = parse_panel(
                left_words, left_id_max, left_guide_max, green_rects, pdf_page_no, "L", anomalies
            )
            r_rec, r_exp = parse_panel(
                right_words, right_id_max, right_guide_max, green_rects, pdf_page_no, "R", anomalies
            )
            all_records.extend(l_rec)
            all_records.extend(r_rec)
            all_explosive_rules.extend(l_exp)
            all_explosive_rules.extend(r_exp)
    finally:
        doc.close()

    return all_records, all_explosive_rules, anomalies


def main() -> int:
    pdf_path = resolve_pdf_path(ERG_PDF_NAME)
    DATA_PROCESSED_DIR.mkdir(parents=True, exist_ok=True)
    out_path = DATA_PROCESSED_DIR / "erg_yellow.json"

    records, explosive_rules, anomalies = parse_erg_yellow_pdf(pdf_path)

    unique_uns = sorted({r["un_number"] for r in records})
    green_rows = [r for r in records if r["is_tih_green"]]
    green_uns = sorted({r["un_number"] for r in green_rows})
    poly_rows = [r for r in records if r["has_polymerization"]]

    payload = {
        "source": ERG_PDF_NAME,
        "count": len(records),
        "unique_un_count": len(unique_uns),
        "tih_green_row_count": len(green_rows),
        "tih_green_unique_un_count": len(green_uns),
        "polymerization_row_count": len(poly_rows),
        "explosive_rules": explosive_rules,
        "records": records,
    }
    out_path.write_text(json.dumps(payload, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")

    print(f"Wrote {len(records)} Yellow section rows ({len(unique_uns)} unique UN/IDs) to {out_path}")
    print(f"  - Green-highlighted TIH rows: {len(green_rows)} ({len(green_uns)} unique UN/IDs)")
    print(f"  - Polymerization (P) rows: {len(poly_rows)}")
    print(f"  - Class 1 explosive summary rules: {len(explosive_rules)}")
    print(f"  - Anomalies logged: {len(anomalies)}")
    print("  - Sample green rows:")
    for r in green_rows[:5]:
        print(f"      UN {r['un_number']} | Guide {r['erg_guide_id']}{'P' if r['has_polymerization'] else ''} | {r['name_en']}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
