#!/usr/bin/env python3
"""Render identity-proof pages (cover + candidate TOC/فهرس pages) of U4 source
PDFs to PNG in the OS temp dir OUTSIDE downloads/u4-sourcing.

Usage: py -3.14 -I scripts/render-u4-identity.py <pdf> [more.pdf ...] [--pages 1,2,3,...]
Default pages: 1-12 plus any page whose text contains فهرس hints.
"""
from __future__ import annotations

import argparse
import sys
import tempfile
from pathlib import Path

import pymupdf

OUT = Path(tempfile.gettempdir()) / "u4-renders"
DPI = 110


def pick_pages(doc: pymupdf.Document, first: int, extra: list[int]) -> list[int]:
    pages = set(range(1, min(first, doc.page_count) + 1))
    # Scan a wider window for فهرس-bearing pages (text layer present only in MOE books).
    for i in range(doc.page_count):
        txt = doc[i].get_text() or ""
        if "فهرس" in txt or "المحتويات" in txt or "مفهرس" in txt:
            pages.add(i + 1)
    pages.update(p for p in extra if 1 <= p <= doc.page_count)
    return sorted(pages)


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("pdfs", nargs="+")
    ap.add_argument("--pages", type=str, default="", help="extra pages, e.g. 10,11,12")
    ap.add_argument("--first", type=int, default=12)
    args = ap.parse_args()
    OUT.mkdir(parents=True, exist_ok=True)
    extra = [int(x) for x in args.pages.split(",") if x.strip()]
    for pdf in args.pdfs:
        doc = pymupdf.open(pdf)
        stem = Path(pdf).stem
        pages = pick_pages(doc, args.first, extra)
        zoom = DPI / 72
        for p in pages:
            pix = doc[p - 1].get_pixmap(matrix=pymupdf.Matrix(zoom, zoom))
            out = OUT / f"{stem}-p{p:03d}.png"
            pix.save(out)
            print(out)
        doc.close()


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    main()
