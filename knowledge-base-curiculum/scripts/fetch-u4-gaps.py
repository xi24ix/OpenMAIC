#!/usr/bin/env python3
"""U4 (D9) targeted Google Drive fetcher for the alktab24 dead-link re-check round.

Streams Drive files to downloads/u4-sourcing/ with the large-file confirm-token
dance (adapted from scripts/fetch-alktab-term2.py), retrying transient errors.
Does NOT read or run anything from the downloads directory.

Usage:
  py -3.14 -I scripts/fetch-u4-gaps.py --probe            # liveness only, no download
  py -3.14 -I scripts/fetch-u4-gaps.py --only 1A6sNKC7T3  # download matching targets
"""
from __future__ import annotations

import argparse
import json
import re
import sys
import time
import urllib.parse
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "downloads" / "u4-sourcing"
UA = {
    "user-agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/120",
    "accept-language": "en-US,en;q=0.9,ar;q=0.8",
}

# The 8 dead links of the Oct-31 alktab round, with U4 file names.
TARGETS = [
    {"name": "g10-t2-english-1M-u7oY6-3.pdf",            "id": "1M-u7oY6-3HVYDtWuipvzm3s8M6XQT6SV", "gap": "english T2 g10"},
    {"name": "g11-t2-french-exercises-1690urPNS1.pdf",   "id": "1690urPNS12hf7xPmZ7QJgBbMZy7z5AAQ", "gap": "french T2 g11 (تدربيات)"},
    {"name": "g11-t2-french-1seAV4wWZs.pdf",             "id": "1seAV4wWZsJ17T94XZjzXCapG2bZhC1Ji", "gap": "french T2 g11"},
    {"name": "g11-t2-islamic-education-1A6sNKC7T3.pdf",  "id": "1A6sNKC7T3EwxmtEUzGj6IQRevGzrRpCw", "gap": "islamic-education T2 g11"},
    {"name": "g12-t2-french-workbook-1qjyU2PlYl.pdf",    "id": "1qjyU2PlYloKs14ZceuHMGiKfWLckZlLy", "gap": "french T2 g12 (workbook)"},
    {"name": "g12-t2-french-1eMpLFPuHd.pdf",             "id": "1eMpLFPuHdwVXmiHb3Upw9IjOVUjQSE7s", "gap": "french T2 g12"},
    {"name": "g12-t2-history-1vIy5lvdvV.pdf",            "id": "1vIy5lvdvV2lMVzvkR0jCglx1ioJRd2Ex", "gap": "modern-world-history T2 g12"},
    {"name": "g12-t2-philosophy-1_9WtrWGQM.pdf",         "id": "1_9WtrWGQMrhMfOYIujJ1YK-QHhD3jX-m", "gap": "philosophy T2 g12 (new-subject scope)"},
]


def request(url: str, timeout: int = 120):
    encoded = urllib.parse.quote(url, safe=":/?&=%[]@!$'()*+,;~")
    req = urllib.request.Request(encoded, headers=UA)
    return urllib.request.urlopen(req, timeout=timeout)


def confirm_fields(html: str) -> dict | None:
    if 'name="confirm"' not in html and "uuid" not in html:
        return None
    fields = dict(re.findall(r'name="([^"]+)" value="([^"]*)"', html))
    return fields or None


def probe(target: dict) -> str:
    """Return ALIVE / DEAD(<reason>) / UNKNOWN(<reason>) without saving."""
    url = f"https://drive.usercontent.google.com/u/0/uc?id={target['id']}&export=download"
    for attempt in range(3):
        try:
            with request(url) as resp:
                ctype = resp.headers.get("content-type", "")
                head = resp.read(4096)
                rest_head = head
                if "text/html" in ctype:
                    html = rest_head.decode("utf-8", "replace")
                    # Read a bit more for the error message context.
                    try:
                        html += resp.read(65536).decode("utf-8", "replace")
                    except Exception:
                        pass
                    if confirm_fields(html):
                        return "ALIVE(confirm-form)"
                    if "Sorry, this file is deleted" in html or "it has been deleted" in html:
                        return "DEAD(file deleted)"
                    if "you can't view" in html or "accessdenied" in html.lower():
                        return "DEAD(access denied)"
                    if "wasn't found" in html or "notfound" in html.lower() or resp.status in (404, 410):
                        return "DEAD(not found)"
                    if "quota" in html.lower() or "too many users" in html.lower():
                        return "UNKNOWN(quota exceeded)"
                    title = re.search(r"<title>([^<]+)</title>", html)
                    return f"UNKNOWN(html: {resp.status} {title.group(1)[:60] if title else ctype})"
                return f"ALIVE({ctype}, bytes>={len(rest_head)})"
        except urllib.error.HTTPError as e:
            body = ""
            try:
                body = e.read(4096).decode("utf-8", "replace")
            except Exception:
                pass
            if e.code in (403, 404, 410):
                if "deleted" in body.lower() or "notfound" in body.lower():
                    return f"DEAD(http {e.code})"
                return f"UNKNOWN(http {e.code}: {body[:120]!r})"
            if e.code in (429, 500, 502, 503):
                time.sleep(2 ** attempt * 3)
                continue
            return f"UNKNOWN(http {e.code})"
        except Exception as e:  # noqa: BLE001
            time.sleep(2 ** attempt * 3)
            last = str(e)
        else:
            break
    return f"UNKNOWN({last[:120]})"


def download(target: dict, max_bytes: int = 700_000_000) -> str:
    dest = OUT / target["name"]
    if dest.exists() and dest.stat().st_size > 1024 and dest.read_bytes()[:5] == b"%PDF-":
        return f"HAVE({dest.stat().st_size} bytes)"
    url = f"https://drive.usercontent.google.com/u/0/uc?id={target['id']}&export=download"
    for attempt in range(4):
        try:
            with request(url, timeout=300) as resp:
                ctype = resp.headers.get("content-type", "")
                if "text/html" in ctype:
                    html = resp.read().decode("utf-8", "replace")
                    fields = confirm_fields(html)
                    if not fields:
                        p = probe(target)
                        return f"FAILED({p})"
                    url = "https://drive.usercontent.google.com/download?" + urllib.parse.urlencode(fields)
                    continue  # follow with the real download URL
                tmp = dest.with_suffix(".part")
                total = 0
                with open(tmp, "wb") as fh:
                    while True:
                        chunk = resp.read(1 << 20)
                        if not chunk:
                            break
                        fh.write(chunk)
                        total += len(chunk)
                        if total > max_bytes:
                            raise RuntimeError(f"exceeds max_bytes {max_bytes}")
            head = tmp.read_bytes()[:5]
            if not head.startswith(b"%PDF"):
                raise RuntimeError(f"not a PDF (starts {tmp.read_bytes()[:20]!r}, ctype {ctype})")
            tmp.replace(dest)
            return f"OK({total} bytes)"
        except urllib.error.HTTPError as e:
            if e.code in (403, 404, 410):
                return f"FAILED(http {e.code})"
            time.sleep(2 ** attempt * 3)
        except Exception as e:  # noqa: BLE001
            time.sleep(2 ** attempt * 3)
            last = f"{type(e).__name__}: {e}"
    return f"FAILED({last[:160]})"


# Resumable targets (alt live Drive ids found 2026-11-29 via alktab24 page previews).
RESUMABLE = [
    {"name": "g11-t2-islamic-education-1eLPMU1Shmnn.pdf", "id": "1eLPMU1ShmnnAnkJXtwbVik6at_iBhO8L", "gap": "islamic-education T2 g11"},
    {"name": "g11-t2-french-exercises-1LvUYBn4HUVrWE3h3.pdf", "id": "1LvUYBn4HUVrWE3h3oYa9rizID1sFlKa1", "gap": "french T2 g11 (تدربيات)"},
    {"name": "g11-t2-french-1IynpjFQIkYMdUiMtXi4.pdf", "id": "1IynpjFQIkYMdUiMtXi4GeuWG-cfPhZte", "gap": "french T2 g11"},
    {"name": "g10-t2-english-exercises-1S1UzqTTxyD6BynW2d.pdf", "id": "1S1UzqTTxyD6BynW2dseIAMIuaQPTEo3C", "gap": "english T2 g10 (exercises side-find)"},
    {"name": "g10-t2-history-1yomw6by1uXITEBxlDnr.pdf", "id": "1yomw6by1uXITEBxlDnrCXmuO460u-JtI", "gap": "history T2 g10 (new-subject side-find)"},
]


def download_resumable(target: dict) -> str:
    """Stream to .part with Range resume until content-length is fully received.

    The MOE/Drive servers cut long TLS streams mid-transfer; each retry resumes
    from the .part size via a Range request. A round counts as complete when the
    accumulated size reaches the response's Content-Length.
    """
    dest = OUT / target["name"]
    part = dest.with_suffix(".part")
    url = f"https://drive.usercontent.google.com/u/0/uc?id={target['id']}&export=download"
    stalled_rounds = 0
    for round_no in range(60):
        pos = part.stat().st_size if part.exists() else 0
        try:
            req = urllib.request.Request(url, headers={**UA, "range": f"bytes={pos}-"})
            with urllib.request.urlopen(req, timeout=600) as resp:
                ctype = resp.headers.get("content-type", "")
                if "text/html" in ctype:
                    html = resp.read().decode("utf-8", "replace")
                    fields = confirm_fields(html)
                    if not fields:
                        return f"FAILED(html-no-confirm {html[:80]!r})"
                    url = "https://drive.usercontent.google.com/download?" + urllib.parse.urlencode(fields)
                    continue
                cl = resp.headers.get("content-length")
                if cl is None:
                    return f"FAILED(no content-length ctype={ctype})"
                if resp.status == 200:
                    # Range ignored -> full body; start over.
                    pos = 0
                    expected = int(cl)
                else:
                    expected = pos + int(cl)
                if pos == 0:
                    first = resp.read(5)
                    if not first.startswith(b"%PDF"):
                        return f"FAILED(not-pdf {first[:20]!r})"
                    with open(part, "wb") as fh:
                        fh.write(first)
                    received = 5
                else:
                    received = 0
                with open(part, "ab") as fh:
                    while received + (pos if resp.status != 200 else 0) < expected:
                        chunk = resp.read(1 << 20)
                        if not chunk:
                            break  # premature cut -> outer retry
                        fh.write(chunk)
                        received += len(chunk)
                size = part.stat().st_size
        except Exception as e:  # noqa: BLE001 - transient TLS/net errors: resume
            time.sleep(min(1 + 2 ** (round_no % 5), 10))
            continue
        if size >= expected:
            data_head = part.read_bytes()[:5]
            if data_head != b"%PDF-":
                return "FAILED(not-pdf-final)"
            part.replace(dest)
            return f"OK({size} bytes, rounds={round_no + 1})"
        if size <= pos:
            stalled_rounds += 1
            if stalled_rounds >= 3:
                return f"FAILED(stalled at {size}/{expected})"
        else:
            stalled_rounds = 0
        time.sleep(2)
    return f"FAILED(max rounds, have {part.stat().st_size if part.exists() else 0} bytes)"


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--probe", action="store_true", help="liveness check only")
    parser.add_argument("--resume", action="store_true", help="resumable download of RESUMABLE targets")
    parser.add_argument("--only", type=str, default="", help="substring filter on file id")
    args = parser.parse_args()
    OUT.mkdir(parents=True, exist_ok=True)
    results = {}
    if args.resume:
        for t in RESUMABLE:
            if args.only and args.only not in t["id"]:
                continue
            r = download_resumable(t)
            results[t["name"]] = r
            print(f"{r:<44} {t['gap']:<40} {t['name']}", flush=True)
    for t in TARGETS:
        if args.resume or (args.only and args.only not in t["id"]):
            continue
        r = probe(t) if args.probe else download(t)
        results[t["name"]] = r
        print(f"{r:<40} {t['gap']:<38} {t['name']}", flush=True)
    (OUT / "drive-recheck.json").write_text(
        json.dumps({"checkedAt": "2026-11-29", "results": results}, ensure_ascii=False, indent=2),
        encoding="utf-8",
    )


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    main()
