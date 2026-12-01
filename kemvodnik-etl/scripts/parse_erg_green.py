#!/usr/bin/env python3
"""Parse ERG 2024 Green Section: Table 1 (Metric Distances) & Table 2 (Water-Reactive Gases).

- Table 1 (rotated 90 deg CCW on PDF pp. 292-335): extracts metric-only
  Small/Large Spill isolation (m) and Day/Night protective action distances (km),
  ignoring all imperial (ft/mi) values.
- Table 2 (upright on PDF pp. 337-341): extracts toxic gases produced when
  water-reactive materials are spilled in water and joins them onto the
  corresponding `when_spilled_in_water=True` entries from Table 1.

Exports intermediate structured JSON to data/processed/erg_green.json with
`_en` and empty `_sl` fields ready for translation.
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

LOGGER = get_error_logger("parse_erg_green")

UN_RE = re.compile(r"^\d{4}$")
GUIDE_RE = re.compile(r"^(1[1-7]\d)P?$")
METRIC_TOKEN_RE = re.compile(r"(\d+(?:\.\d+)?)(\+)?\s*(km|m)\b", re.IGNORECASE)

# Official ERG 2024 Table 2 gas symbol legend
GAS_SYMBOL_NAMES = {
    "Br2": "Bromine",
    "Cl2": "Chlorine",
    "HBr": "Hydrogen bromide",
    "HCl": "Hydrogen chloride",
    "HCN": "Hydrogen cyanide",
    "HF": "Hydrogen fluoride",
    "HI": "Hydrogen iodide",
    "H2S": "Hydrogen sulfide",
    "NH3": "Ammonia",
    "NO2": "Nitrogen dioxide",
    "PH3": "Phosphine",
    "SO2": "Sulfur dioxide",
}


def clean_text(text: str) -> str:
    text = text.replace("\xa0", " ").replace("\t", " ").replace("\u2011", "-")
    text = re.sub(r"[\x00-\x1f\x7f]", "", text)
    text = re.sub(r"\s+", " ", text)
    return text.strip()


def normalize_name_key(name: str) -> str:
    """Normalize material name for matching Table 1 <-> Table 2 entries."""
    s = re.sub(r"\(when spilled in water\)", "", name, flags=re.IGNORECASE)
    s = s.lower().replace("sulph", "sulf")
    s = re.sub(r"[^a-z0-9]+", " ", s).strip()
    return s


def find_table1_pages(doc: pymupdf.Document) -> list[int]:
    """Locate 0-based page indices for ERG Green Table 1."""
    pages: list[int] = []
    started = False
    for idx in range(280, len(doc)):
        txt = doc[idx].get_text("text")
        up = txt.upper()
        if "HOW TO USE TABLE 2" in up:
            break
        if "TABLE 1 - INITIAL ISOLATION AND PROTECTIVE ACTION DISTANCES" in up and "SMALL SPILLS" in up:
            started = True
        if started:
            pages.append(idx)
    return pages


def find_table2_pages(doc: pymupdf.Document) -> list[int]:
    """Locate 0-based page indices for ERG Green Table 2."""
    pages: list[int] = []
    started = False
    for idx in range(330, len(doc)):
        txt = doc[idx].get_text("text")
        up = txt.upper()
        if "HOW TO USE TABLE 3" in up:
            break
        if "TABLE 2 - WATER-REACTIVE MATERIALS WHICH PRODUCE TOXIC GASES" in up and "ID" in txt and "TIH GAS" in up:
            started = True
        if started:
            pages.append(idx)
    return pages


def get_table1_row_x_bands(page: pymupdf.Page, is_header_page: bool) -> list[tuple[float, float]]:
    """Extract sorted (x_start, x_end) bands for each Table 1 row-group from vertical borders."""
    xs_raw: list[float] = []
    for d in page.get_drawings():
        for it in d.get("items", []):
            if it[0] == "l":
                p1, p2 = it[1], it[2]
                if abs(p1.x - p2.x) < 0.5 and abs(p1.y - p2.y) > 10:
                    y_lo, y_hi = min(p1.y, p2.y), max(p1.y, p2.y)
                    # Vertical dividers inside the distance area (y < 375)
                    if y_lo < 375 and y_hi > 20 and 20.0 < p1.x < 375.0:
                        xs_raw.append(p1.x)

    # Deduplicate close x coordinates (within 1.5pt)
    xs_sorted = sorted(xs_raw)
    xs: list[float] = []
    for x in xs_sorted:
        if not xs or (x - xs[-1]) > 1.5:
            xs.append(x)

    # On even pages (with the column header block on the left x=22..93), data starts after x >= 94
    min_x = 94.0 if is_header_page else 34.0
    xs = [x for x in xs if x >= min_x]

    # Build consecutive intervals that are at least 8pt wide
    bands: list[tuple[float, float]] = []
    for i in range(len(xs) - 1):
        if xs[i + 1] - xs[i] >= 8.0:
            bands.append((xs[i], xs[i + 1]))
    return bands


def parse_table1_pdf(doc: pymupdf.Document, anomalies: list[str]) -> list[dict]:
    """Extract all Table 1 metric isolation/evacuation rows."""
    pages = find_table1_pages(doc)
    if not pages:
        raise RuntimeError("Could not locate ERG Green Table 1 pages.")

    records: list[dict] = []

    for page_idx in pages:
        page = doc[page_idx]
        pdf_page_no = page_idx + 1
        page_txt = page.get_text("text")
        is_header_page = "SMALL SPILLS" in page_txt and "LARGE SPILLS" in page_txt

        # Collect all rotated (dir=(0,-1)) text spans inside the table area.
        # Iterating spans (rather than lines) prevents long names like UN 2190
        # from fusing with the adjacent "300 m (1000 ft)" cell.
        tlines: list[dict] = []
        for b in page.get_text("dict")["blocks"]:
            if b["type"] != 0:
                continue
            for l in b["lines"]:
                # Table 1 data lines are rotated 90 deg CCW: dir ~ (0, -1)
                if abs(l["dir"][1] + 1.0) > 0.1:
                    continue
                for s in l["spans"]:
                    txt = clean_text(s["text"])
                    if not txt:
                        continue
                    x0, y0, x1, y1 = s["bbox"]
                    # Skip top title / header block on even pages and outer margin notes
                    if is_header_page and x0 < 94.0:
                        continue
                    if not is_header_page and x0 < 34.0:
                        continue
                    if x0 > 372.0:
                        continue
                    if txt in ("TABLE 1", "See Next Page for Table 2 - Water-Reactive Materials Which Produce Toxic Gases"):
                        continue
                    if txt.startswith('"+" means distance') or "atmospheric conditions" in txt:
                        continue
                    tlines.append(
                        {
                            "x0": x0,
                            "x1": x1,
                            "xc": (x0 + x1) / 2.0,
                            "y0": y0,
                            "y1": y1,
                            "yc": (y0 + y1) / 2.0,
                            "text": txt,
                        }
                    )

        bands = get_table1_row_x_bands(page, is_header_page)
        if not bands:
            msg = f"Green Table 1 PDF p.{pdf_page_no}: no row x-bands detected."
            LOGGER.warning(msg)
            anomalies.append(msg)
            continue

        # Also check if any UN lines fall past the last divider band
        if bands and any(tl["xc"] > bands[-1][1] and tl["yc"] >= 498 for tl in tlines):
            bands.append((bands[-1][1], 372.0))

        for x_lo, x_hi in bands:
            band_lines = [tl for tl in tlines if (x_lo - 1.0) <= tl["xc"] <= (x_hi + 1.0)]
            if not band_lines:
                continue

            # Partition band lines by Y column
            id_lines = sorted([tl for tl in band_lines if tl["yc"] >= 498.0], key=lambda t: t["x0"])
            guide_lines = sorted([tl for tl in band_lines if 476.0 <= tl["yc"] < 498.0], key=lambda t: t["x0"])
            name_lines = sorted([tl for tl in band_lines if 380.0 <= tl["yc"] < 476.0], key=lambda t: t["x0"])

            if not id_lines:
                # Could be empty trailing column band (e.g. end of Table 1 on p.335)
                non_empty_txts = [tl["text"] for tl in band_lines]
                if not any("See Next Page" in t or "Table 2" in t for t in non_empty_txts):
                    msg = (
                        f"Green Table 1 PDF p.{pdf_page_no} x=[{x_lo:.1f},{x_hi:.1f}]: "
                        f"band has text without ID No.: {non_empty_txts[:5]}"
                    )
                    LOGGER.warning(msg)
                    anomalies.append(msg)
                continue

            # Extract ordered metric tokens from the distance region (y < 380) reading
            # bottom-to-top (highest y -> lowest y = Small Iso, Day, Night, Large Iso, Day, Night).
            # Because rotated text reads in direction (0, -1), within a single span text already
            # runs high-y -> low-y; sorting spans by y1 descending preserves exact column order
            # even when wide values like "1000 m" or "11.0+ km" fuse two adjacent cells into one span.
            dist_spans = sorted(
                [tl for tl in band_lines if tl["yc"] < 380.0],
                key=lambda t: -t["y1"],
            )
            dist_stream = " ".join(tl["text"] for tl in dist_spans)
            refer_to_table_3 = "table 3" in dist_stream.lower()
            metric_matches = list(METRIC_TOKEN_RE.finditer(dist_stream))
            units_seq = [m.group(3).lower() for m in metric_matches]
            has_plus = any(bool(m.group(2)) for m in metric_matches)

            small_isolate_m: int | None = None
            small_day_km: float | None = None
            small_night_km: float | None = None
            large_isolate_m: int | None = None
            large_day_km: float | None = None
            large_night_km: float | None = None

            if refer_to_table_3 and units_seq == ["m", "km", "km"]:
                small_isolate_m = int(float(metric_matches[0].group(1)))
                small_day_km = float(metric_matches[1].group(1))
                small_night_km = float(metric_matches[2].group(1))
            elif not refer_to_table_3 and units_seq == ["m", "km", "km", "m", "km", "km"]:
                small_isolate_m = int(float(metric_matches[0].group(1)))
                small_day_km = float(metric_matches[1].group(1))
                small_night_km = float(metric_matches[2].group(1))
                large_isolate_m = int(float(metric_matches[3].group(1)))
                large_day_km = float(metric_matches[4].group(1))
                large_night_km = float(metric_matches[5].group(1))
            else:
                msg = (
                    f"Green Table 1 PDF p.{pdf_page_no} x=[{x_lo:.1f},{x_hi:.1f}]: "
                    f"unexpected metric distance sequence {units_seq} (t3={refer_to_table_3}) "
                    f"for IDs {[i['text'] for i in id_lines]} | raw={dist_stream!r}"
                )
                LOGGER.warning(msg)
                anomalies.append(msg)

            # Pair each ID line inside this band with its Guide and Name sub-lines
            for idx_id, id_tl in enumerate(id_lines):
                un_str = id_tl["text"]
                if not UN_RE.match(un_str):
                    msg = f"Green Table 1 PDF p.{pdf_page_no}: malformed UN {un_str!r}"
                    LOGGER.warning(msg)
                    anomalies.append(msg)
                    continue

                sub_x_lo = id_tl["x0"] - 2.0
                sub_x_hi = id_lines[idx_id + 1]["x0"] - 2.0 if idx_id + 1 < len(id_lines) else x_hi + 2.0

                matched_guides = [
                    g["text"] for g in guide_lines if sub_x_lo <= g["x0"] < sub_x_hi
                ]
                matched_names = [
                    n["text"] for n in name_lines if sub_x_lo <= n["x0"] < sub_x_hi
                ]

                guide_num: int | None = None
                if matched_guides:
                    gm = GUIDE_RE.match(matched_guides[0])
                    if gm:
                        guide_num = int(gm.group(1))
                    else:
                        msg = (
                            f"Green Table 1 PDF p.{pdf_page_no}: malformed Guide "
                            f"{matched_guides[0]!r} for UN {un_str}"
                        )
                        LOGGER.warning(msg)
                        anomalies.append(msg)

                if not matched_names:
                    msg = f"Green Table 1 PDF p.{pdf_page_no}: empty material name for UN {un_str}"
                    LOGGER.warning(msg)
                    anomalies.append(msg)
                    continue

                # Join multi-line material names cleanly
                name_en = ""
                for part in matched_names:
                    if not name_en:
                        name_en = part
                    elif name_en.endswith("-") and not name_en.endswith(" -"):
                        name_en += part
                    else:
                        name_en += " " + part
                name_en = clean_text(name_en)

                when_spilled_in_water = "(when spilled in water)" in name_en.lower()

                records.append(
                    {
                        "un_number": un_str,
                        "erg_guide_id": guide_num,
                        "material_name_en": name_en,
                        "material_name_sl": "",
                        "when_spilled_in_water": when_spilled_in_water,
                        "small_isolate_m": small_isolate_m,
                        "small_day_km": small_day_km,
                        "small_night_km": small_night_km,
                        "large_isolate_m": large_isolate_m,
                        "large_day_km": large_day_km,
                        "large_night_km": large_night_km,
                        "refer_to_table_3": refer_to_table_3,
                        "has_plus_distance": has_plus,
                        "generated_gases_en": "",
                        "generated_gases_sl": "",
                    }
                )

    return records


def format_gases(raw_gas_str: str, pdf_page_no: int, un_str: str, anomalies: list[str]) -> str:
    """Expand ERG Table 2 gas symbols into readable English with chemical formulas."""
    tokens = raw_gas_str.split()
    formatted: list[str] = []
    for tok in tokens:
        if tok in GAS_SYMBOL_NAMES:
            formatted.append(f"{tok} ({GAS_SYMBOL_NAMES[tok]})")
        else:
            msg = f"Green Table 2 PDF p.{pdf_page_no}: unknown gas symbol {tok!r} for UN {un_str}"
            LOGGER.warning(msg)
            anomalies.append(msg)
            formatted.append(tok)
    return ", ".join(formatted)


def parse_table2_pdf(doc: pymupdf.Document, anomalies: list[str]) -> list[dict]:
    """Extract all Table 2 water-reactive materials and their generated TIH gases."""
    pages = find_table2_pages(doc)
    if not pages:
        raise RuntimeError("Could not locate ERG Green Table 2 pages.")

    t2_rows: list[dict] = []

    for page_idx in pages:
        page = doc[page_idx]
        pdf_page_no = page_idx + 1
        # Even pages shift left by ~12.9pt relative to odd pages
        is_odd = pdf_page_no % 2 == 1
        id_max_x = 60.0 if is_odd else 48.0
        guide_max_x = 85.0 if is_odd else 72.0
        gas_min_x = 300.0 if is_odd else 288.0

        # Extract upright body lines between header (y>=95) and legend (y<460)
        id_lines: list[tuple[float, str]] = []
        name_lines: list[tuple[float, str]] = []
        gas_lines: list[tuple[float, str]] = []

        for b in page.get_text("dict")["blocks"]:
            if b["type"] != 0:
                continue
            for l in b["lines"]:
                if abs(l["dir"][0] - 1.0) > 0.1:
                    continue  # skip rotated 'TABLE 2' tab
                # Keep full line text so subscript spans (H + 2 + S -> H2S) stay fused;
                # only split ID + Guide if fused at x0 < id_max_x (e.g. '2011 139').
                txt = clean_text("".join(s["text"] for s in l["spans"]))
                if not txt:
                    continue
                x0, y0 = l["bbox"][0], l["bbox"][1]
                if y0 < 95.0 or y0 >= 460.0:
                    continue
                if x0 < id_max_x:
                    # Extract leading 4-digit UN if fused with guide number
                    first_tok = txt.split()[0]
                    id_lines.append((y0, first_tok))
                elif x0 < guide_max_x:
                    continue  # guide number column
                elif x0 < gas_min_x:
                    name_lines.append((y0, txt))
                else:
                    gas_lines.append((y0, txt))

        id_lines.sort()
        name_lines.sort()
        gas_lines.sort()

        for i, (y0, un_str) in enumerate(id_lines):
            if not UN_RE.match(un_str):
                msg = f"Green Table 2 PDF p.{pdf_page_no}: malformed UN {un_str!r} at y={y0:.1f}"
                LOGGER.warning(msg)
                anomalies.append(msg)
                continue
            next_y = id_lines[i + 1][0] - 2.5 if i + 1 < len(id_lines) else 460.0
            n_parts = [txt for ny, txt in name_lines if (y0 - 2.5) <= ny < next_y]
            g_parts = [txt for gy, txt in gas_lines if (y0 - 2.5) <= gy < next_y]

            name_en = ""
            for p in n_parts:
                if not name_en:
                    name_en = p
                elif name_en.endswith("-") and not name_en.endswith(" -"):
                    name_en += p
                else:
                    name_en += " " + p
            name_en = clean_text(name_en)

            raw_gases = clean_text(" ".join(g_parts))
            if not raw_gases:
                msg = f"Green Table 2 PDF p.{pdf_page_no}: empty TIH Gas(es) for UN {un_str} ({name_en})"
                LOGGER.warning(msg)
                anomalies.append(msg)
                continue

            t2_rows.append(
                {
                    "un_number": un_str,
                    "material_name_en": name_en,
                    "name_key": normalize_name_key(name_en),
                    "gas_symbols": raw_gases,
                    "generated_gases_en": format_gases(raw_gases, pdf_page_no, un_str, anomalies),
                }
            )

    return t2_rows


def merge_table1_and_table2(
    t1_records: list[dict], t2_rows: list[dict], anomalies: list[str]
) -> None:
    """Attach Table 2 generated gases to matching Table 1 water-reactive entries."""
    by_un_and_name: dict[tuple[str, str], str] = {}
    by_un: dict[str, set[str]] = {}
    matched_t2_keys: set[tuple[str, str]] = set()

    for r2 in t2_rows:
        key = (r2["un_number"], r2["name_key"])
        by_un_and_name[key] = r2["generated_gases_en"]
        by_un.setdefault(r2["un_number"], set()).add(r2["generated_gases_en"])

    for r1 in t1_records:
        if not r1["when_spilled_in_water"]:
            continue
        un = r1["un_number"]
        nkey = normalize_name_key(r1["material_name_en"])
        exact = by_un_and_name.get((un, nkey))
        if exact:
            r1["generated_gases_en"] = exact
            matched_t2_keys.add((un, nkey))
        elif un in by_un:
            # Fallback to UN-level match when minor naming variation exists
            gases_list = sorted(by_un[un])
            r1["generated_gases_en"] = "; ".join(gases_list) if len(gases_list) > 1 else gases_list[0]
            for k in by_un_and_name:
                if k[0] == un:
                    matched_t2_keys.add(k)
        else:
            msg = (
                f"Green Table 1 water-reactive entry UN {un} ({r1['material_name_en']}) "
                f"has no matching Table 2 gas entry."
            )
            LOGGER.warning(msg)
            anomalies.append(msg)

    # Check for any Table 2 UN not matched to any Table 1 water-reactive entry
    t1_water_uns = {r["un_number"] for r in t1_records if r["when_spilled_in_water"]}
    for r2 in t2_rows:
        if r2["un_number"] not in t1_water_uns:
            msg = (
                f"Green Table 2 entry UN {r2['un_number']} ({r2['material_name_en']}) "
                f"not found as '(when spilled in water)' in Table 1."
            )
            LOGGER.warning(msg)
            anomalies.append(msg)


def main() -> int:
    pdf_path = resolve_pdf_path(ERG_PDF_NAME)
    DATA_PROCESSED_DIR.mkdir(parents=True, exist_ok=True)
    out_path = DATA_PROCESSED_DIR / "erg_green.json"

    anomalies: list[str] = []
    doc = pymupdf.open(pdf_path)
    try:
        t1_records = parse_table1_pdf(doc, anomalies)
        t2_rows = parse_table2_pdf(doc, anomalies)
    finally:
        doc.close()

    merge_table1_and_table2(t1_records, t2_rows, anomalies)

    unique_uns = sorted({r["un_number"] for r in t1_records})
    water_rows = [r for r in t1_records if r["when_spilled_in_water"]]
    t3_rows = [r for r in t1_records if r["refer_to_table_3"]]

    payload = {
        "source": ERG_PDF_NAME,
        "count": len(t1_records),
        "unique_un_count": len(unique_uns),
        "water_reactive_row_count": len(water_rows),
        "table2_entry_count": len(t2_rows),
        "refer_to_table_3_row_count": len(t3_rows),
        "records": t1_records,
    }
    out_path.write_text(json.dumps(payload, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")

    print(f"Wrote {len(t1_records)} Green Table 1 rows ({len(unique_uns)} unique UN/IDs) to {out_path}")
    print(f"  - Water-reactive rows (when_spilled_in_water=True): {len(water_rows)}")
    print(f"  - Table 2 entries parsed: {len(t2_rows)}")
    print(f"  - Refer to Table 3 (large spill) rows: {len(t3_rows)}")
    print(f"  - Anomalies logged: {len(anomalies)}")

    # Cross-check against erg_yellow.json green-highlighted UNs if present
    yellow_path = DATA_PROCESSED_DIR / "erg_yellow.json"
    if yellow_path.exists():
        ydata = json.loads(yellow_path.read_text(encoding="utf-8"))
        yellow_green_uns = {r["un_number"] for r in ydata["records"] if r["is_tih_green"]}
        t1_un_set = set(unique_uns)
        missing_in_green = sorted(yellow_green_uns - t1_un_set)
        extra_in_green = sorted(t1_un_set - yellow_green_uns)
        print(f"  - Cross-check vs Yellow green UNs ({len(yellow_green_uns)}): "
              f"missing_in_green={len(missing_in_green)} {missing_in_green[:10]}, "
              f"extra_in_green={len(extra_in_green)} {extra_in_green[:10]}")

    return 0


if __name__ == "__main__":
    sys.exit(main())
