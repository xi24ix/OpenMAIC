#!/usr/bin/env python3
"""Re-scrape the alktab24 Kuwait term-2 category pages and diff the Drive links
against the Oct-30 inventory, without downloading anything.

Usage: py -3.14 scripts/rescrape-alktab-term2.py [--inventory downloads/alktab-term2/inventory.json]
"""
from __future__ import annotations

import argparse
import json
import re
import urllib.parse
import urllib.request

UA = {"user-agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/120"}

GRADE_PAGES = {
    10: "https://www.alktab24.com/المنهج-الكويتي-2/الفصل-الثاني-المنهج-الكويتي/الصف-العاشر-الكويت-ف2/",
    11: "https://www.alktab24.com/المنهج-الكويتي-2/الفصل-الثاني-المنهج-الكويتي/الصف-الحادي-عشر-الكويت-ف-2-2/",
    12: "https://www.alktab24.com/المنهج-الكويتي-2/الفصل-الثاني-المنهج-الكويتي/الصف-الثاني-عشر-الكويت-ف2/",
}


def fetch(url: str, timeout: int = 60) -> bytes:
    encoded = urllib.parse.quote(url, safe=":/?&=%[]@!$'()*+,;~")
    request = urllib.request.Request(encoded, headers=UA)
    with urllib.request.urlopen(request, timeout=timeout) as response:
        return response.read()


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--inventory", type=str, default="downloads/alktab-term2/inventory.json")
    args = parser.parse_args()

    old = {}
    try:
        inv = json.loads(open(args.inventory, encoding="utf-8").read())
        for rec in inv.get("records", []):
            drive_id = str(rec.get("item", {}).get("bookFileID") or "")
            if drive_id:
                old[drive_id] = rec.get("_slug") or rec.get("scope", {}).get("subjectLabel", "?")
    except FileNotFoundError:
        print(f"no old inventory at {args.inventory}; listing only")

    found = {}  # drive_id -> (grade, title, slug, book_page_url)
    for grade, page_url in GRADE_PAGES.items():
        try:
            html = fetch(page_url).decode("utf-8", "replace")
        except Exception as error:  # noqa: BLE001
            print(f"GRADE {grade} PAGE FAILED: {error}")
            continue
        page_links = sorted(set(re.findall(r'href="(https://www\.alktab24\.com/books/[^"]+)"', html)))
        print(f"grade {grade}: {len(page_links)} book pages")
        for page_link in page_links:
            slug = urllib.parse.unquote(page_link).split("/books/")[-1].strip("/")
            try:
                page_html = fetch(page_link).decode("utf-8", "replace")
            except Exception as error:  # noqa: BLE001
                print(f"  PAGE FAILED {slug[:60]}: {error}")
                continue
            m = re.search(r"https://drive\.usercontent\.google\.com/u/0/uc\?id=([\w-]+)&export=download", page_html)
            title_m = re.search(r"<h1[^>]*>([^<]+)</h1>", page_html)
            title = title_m.group(1).strip() if title_m else slug
            if not m:
                print(f"  NO-DRIVE-LINK G{grade} {title[:60]}")
                continue
            drive_id = m.group(1)
            found[drive_id] = (grade, title, slug, page_link)
            marker = "NEW " if drive_id not in old else "same"
            print(f"  {marker} {drive_id}  G{grade}  {title[:70]}")

    new_ids = [k for k in found if k not in old]
    gone_ids = [k for k in old if k not in found]
    print(f"\nsummary: {len(found)} linked books, {len(new_ids)} NEW vs Oct-30, {len(gone_ids)} dropped from site")
    for k in new_ids:
        grade, title, slug, url = found[k]
        print(f"  NEW {k} G{grade} {title[:70]}")
    for k in gone_ids:
        print(f"  GONE {k} ({old[k]!r})")
    out = {"scrapedAt": "2026-11-29", "found": {k: {"grade": v[0], "title": v[1], "slug": v[2], "page": v[3]} for k, v in found.items()}}
    print(json.dumps(out, ensure_ascii=False)[:1])


if __name__ == "__main__":
    main()
