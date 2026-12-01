#!/usr/bin/env python3
"""Diagnostic script to inspect ERG 2024 PDF structure and page layouts.

Examines:
- Total page count and Table of Contents / printed vs PDF page offset
- Kemler / Hazard Identification Numbers table (ERG printed pp. 18-21)
- Yellow section (UN numerical index, green highlight rects, Polymerization flag)
- Orange guides (Guides 111-174: headers, two-page layout, section headings, fonts)
- Green section (Table 1 & Table 2 locations for reference)
"""

from __future__ import annotations

import re
import sys

import fitz
import pdfplumber

from config import ERG_PDF_NAME, resolve_pdf_path


def find_section_pages(doc: fitz.Document) -> dict[str, list[int]]:
    """Locate PDF 1-based page numbers for major ERG sections."""
    hits: dict[str, list[int]] = {
        "kemler": [],
        "yellow_start": [],
        "orange_guides": [],
        "green_table1": [],
        "green_table2": [],
    }
    for idx in range(len(doc)):
        text = doc[idx].get_text("text")
        pno = idx + 1
        if "HAZARD IDENTIFICATION NUMBERS" in text.upper() or "INTERMODAL CONTAINERS" in text.upper():
            hits["kemler"].append(pno)
        if re.search(r"ID\s+No\.\s+Guide\s+No\.", text) and len(hits["yellow_start"]) < 5:
            hits["yellow_start"].append(pno)
        if re.search(r"GUIDE\s+111\b", text) and "POTENTIAL HAZARDS" in text.upper():
            hits["orange_guides"].append(pno)
        if re.search(r"GUIDE\s+174\b", text) and "POTENTIAL HAZARDS" in text.upper():
            hits["orange_guides"].append(pno)
        if "TABLE 1 - INITIAL ISOLATION" in text.upper() and len(hits["green_table1"]) < 5:
            hits["green_table1"].append(pno)
        if "TABLE 2 - WATER-REACTIVE" in text.upper() and len(hits["green_table2"]) < 5:
            hits["green_table2"].append(pno)
    return hits


def inspect_page_text_and_drawings(doc: fitz.Document, pdf_page_1based: int, label: str) -> None:
    page = doc[pdf_page_1based - 1]
    print(f"\n{'=' * 80}")
    print(f"[{label}] PDF page {pdf_page_1based} | size={page.rect.width:.1f}x{page.rect.height:.1f}")
    print(f"{'=' * 80}")
    text = page.get_text("text")
    lines = text.splitlines()
    print(f"Total text lines: {len(lines)}")
    for i, line in enumerate(lines[:50], 1):
        print(f"  {i:02d}: {line}")
    if len(lines) > 50:
        print(f"  ... ({len(lines) - 50} more lines)")

    # Summarize unique fill colors of drawings
    drawings = page.get_drawings()
    fill_counts: dict[tuple[float, ...], int] = {}
    for d in drawings:
        fill = d.get("fill")
        if fill is not None:
            key = tuple(round(c, 3) for c in fill)
            fill_counts[key] = fill_counts.get(key, 0) + 1
    print(f"Drawings count: {len(drawings)} | Top fill colors (RGB/CMYK rounded): {sorted(fill_counts.items(), key=lambda x: -x[1])[:8]}")


def inspect_orange_guide_pages(doc: fitz.Document) -> None:
    """Scan all pages to map every GUIDE XXX page."""
    guide_pages: dict[int, list[int]] = {}
    for idx in range(len(doc)):
        text = doc[idx].get_text("text")
        m = re.search(r"\bGUIDE\s+(1[1-7]\d)\b", text)
        if m and ("POTENTIAL HAZARDS" in text.upper() or "EMERGENCY RESPONSE" in text.upper()):
            gnum = int(m.group(1))
            guide_pages.setdefault(gnum, []).append(idx + 1)

    print(f"\n{'=' * 80}")
    print(f"ORANGE GUIDES DISCOVERY: {len(guide_pages)} unique guide numbers found")
    print(f"{'=' * 80}")
    nums = sorted(guide_pages)
    if nums:
        print(f"Range: {nums[0]} .. {nums[-1]}")
        missing = [n for n in range(111, 175) if n not in guide_pages]
        print(f"Unused/missing numbers in 111..174 ({len(missing)}): {missing}")
        abnormal = {k: v for k, v in guide_pages.items() if len(v) != 2}
        print(f"Guides without exactly 2 pages: {abnormal}")
        print(f"First 5 guides: {[(k, guide_pages[k]) for k in nums[:5]]}")
        print(f"Last 5 guides:  {[(k, guide_pages[k]) for k in nums[-5:]]}")

        # Inspect both pages of Guide 111 and Guide 112 with spans/font metadata
        for sample_g in [111, 115, 174]:
            if sample_g in guide_pages:
                for p in guide_pages[sample_g]:
                    inspect_page_text_and_drawings(doc, p, f"ORANGE GUIDE {sample_g}")


def inspect_kemler_pages(pdf_path) -> None:
    """Inspect Kemler pages (around ERG pp. 18-21) with PyMuPDF and pdfplumber."""
    doc = fitz.open(pdf_path)
    print(f"\n{'=' * 80}")
    print("KEMLER / HIN PAGES SCAN (PDF pages 16..28)")
    print(f"{'=' * 80}")
    for pno in range(16, 29):
        if pno > len(doc):
            break
        page = doc[pno - 1]
        text = page.get_text("text")
        first_lines = [ln.strip() for ln in text.splitlines() if ln.strip()][:4]
        print(f"PDF p.{pno:02d}: {first_lines}")

    # Inspect candidate pages in detail with pdfplumber
    with pdfplumber.open(pdf_path) as pdf:
        for pno in range(18, 25):
            if pno > len(pdf.pages):
                break
            p = pdf.pages[pno - 1]
            txt = p.extract_text() or ""
            if any(k in txt for k in ["20", "X323", "33", "Hazard Identification"]):
                print(f"\n--- Kemler Detail PDF p.{pno} ---")
                for i, ln in enumerate(txt.splitlines()[:60], 1):
                    print(f"  {i:02d}: {ln}")
                tables = p.extract_tables()
                print(f"  pdfplumber tables detected: {len(tables)}")
                if tables:
                    print(f"  sample rows from table 0: {tables[0][:5]}")
    doc.close()


def inspect_yellow_sample(doc: fitz.Document) -> None:
    """Inspect sample pages in Yellow section (around printed pp. 28-86)."""
    yellow_pages = []
    for idx in range(20, 100):
        if idx >= len(doc):
            break
        text = doc[idx].get_text("text")
        if "ID" in text and "Guide" in text and "Name of Material" in text:
            yellow_pages.append(idx + 1)
    print(f"\n{'=' * 80}")
    print(f"YELLOW SECTION PAGES: {len(yellow_pages)} pages | first={yellow_pages[:3]} last={yellow_pages[-3:]}")
    print(f"{'=' * 80}")
    if yellow_pages:
        for sample_p in [yellow_pages[0], yellow_pages[1], yellow_pages[min(10, len(yellow_pages) - 1)]]:
            inspect_page_text_and_drawings(doc, sample_p, "YELLOW SECTION SAMPLE")
            page = doc[sample_p - 1]
            # Check colored rects that look greenish (g > r and g > b)
            green_rects = []
            for d in page.get_drawings():
                fill = d.get("fill")
                rect = d.get("rect")
                if fill and len(fill) == 3 and rect:
                    r, g, b = fill
                    if g > r + 0.05 and g > b + 0.02 and rect.height < 40 and rect.width > 50:
                        green_rects.append((tuple(round(c, 3) for c in fill), tuple(round(x, 1) for x in rect)))
            print(f"  Candidate green highlight rects on PDF p.{sample_p}: {len(green_rects)}")
            for gr in green_rects[:5]:
                clip_txt = page.get_text("text", clip=fitz.Rect(gr[1])).replace("\n", " | ").strip()
                print(f"    fill={gr[0]} rect={gr[1]} -> '{clip_txt}'")


def main() -> int:
    pdf_path = resolve_pdf_path(ERG_PDF_NAME)
    print(f"Inspecting: {pdf_path}")
    doc = fitz.open(pdf_path)
    print(f"Total PDF pages: {len(doc)}")
    toc = doc.get_toc()
    print(f"TOC entries: {len(toc)}")
    for item in toc[:25]:
        print(f"  TOC: {item}")

    sections = find_section_pages(doc)
    print("\nDetected section markers (1-based PDF pages):")
    for k, v in sections.items():
        print(f"  {k}: {v[:10]}")

    inspect_kemler_pages(pdf_path)
    inspect_yellow_sample(doc)
    inspect_orange_guide_pages(doc)
    doc.close()
    return 0


if __name__ == "__main__":
    sys.exit(main())
