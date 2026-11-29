# Uula-Style Lesson Picker + Curriculum DB Audit — Dev Team Doc

Tracker for the two linked efforts:

1. **DB repair** — find and fix everything missing / broken / stale in the deployed
   curriculum knowledge base (`kwdb.zobeidi.com`, Coolify app `lcgipmxidt1feeqzzklkvg7y`).
2. **Uula-style picker** — reorganize how students select a lesson as an attachment for
   lesson generation, to match the uula.com UX (subject books → unit/lesson accordion with
   a term filter), instead of the current 7-step wizard.

Spec screenshots (in this folder):

- `Screenshot 2026-11-28 223200-grade-10-books.png` — uula grade 10 subject-book grid
- `Screenshot 2026-11-28 at 22-34-15 …الرياضيات…png` — math book page: unit accordion + short/final exam models
- `Screenshot 2026-11-28 at 22-37-06 …الفيزياء…png` — physics book page: unit accordion + exercises + question bank + final exams

**How to use this doc on resume:** read the *Status board* (bottom) first, then the
defect register (D-numbers are stable IDs — "Fixed" entries move to the fixed log).
The *Live DB status* section explains how to re-verify the deployment at any time.
Older general progress lives in [progress-implementation.md](progress-implementation.md).

---

## 1. Live DB status (corpus6, verified 2026-11-29)

Service: `https://kwdb.zobeidi.com` — healthz `ok`. Data dir `/app/data/corpus6/db`
(PGlite on the Coolify volume). Deployed via the U7 refresh (bundle
`corpus-bundle-v6.ndjson.gz`, 90 books, sha256 `08f2b965…3e22b`; post-deploy sweep
0 failing checks, report `.tmp/sweep-corpus6.json`).

| Metric | corpus5 (2026-11-28) | **corpus6 (2026-11-29)** |
| --- | ---: | ---: |
| Courses | 73 | **74** |
| Units | 149 | **213** |
| Lessons | 1,108 | **1,268** |
| Active resource versions | 89 | **90** |
| Content blocks | 170,366 | **175,813** |
| Visual assets | 12,977 | **13,452** |
| Curriculum/content-verified | 0 / 0 | 0 / 0 |
| Ready lessons | 0 | 0 |

Grades covered: **10, 11, 12**. No duplicate `(grade, term, subject, track)` keys live.
**G11–12 courses now carry real علمي/أدبي track metadata** (U6) — 24 live courseIds were
replaced by the re-labels (old lessons bound to old IDs need regeneration to regain KB
context). 16 courses still run on stale editions (D5: keep + flag). §3 matrix below
reflects corpus5 — the corpus6 catalog adds the track dimension and the two new gap-fill
courses (G11/T2 french, G12/T1 IT); re-derive from `/v1/catalog` as needed.

### Re-verify at any time

```bash
TOKEN='<KB_API_TOKEN from Coolify app lcgipmxidt1feeqzzklkvg7y envs>'
curl -sS -H "Authorization: Bearer $TOKEN" https://kwdb.zobeidi.com/healthz
curl -sS -H "Authorization: Bearer $TOKEN" https://kwdb.zobeidi.com/v1/coverage
curl -sS -H "Authorization: Bearer $TOKEN" "https://kwdb.zobeidi.com/v1/catalog?offset=0&limit=100" | node -e "…"
node scripts/post-deploy-sweep.mjs --base https://kwdb.zobeidi.com --token $TOKEN --old-token <leaked>
```

Notes recorded on 2026-11-29:

- **D12 closed**: the 2026-11-12 "rotation" only flipped display flags — the runtime
  `KB_API_TOKEN` still held the leaked `e48744ad…` value (proven when a full container
  recreate kept accepting it). Real rotation done 2026-11-29: new token on the KB app
  **and** mirrored to the consuming app's `CURRICULUM_KB_TOKEN`; both apps restarted and
  healthy; the leaked token returns 401.
- Bootstrap envs remain set on the app as the standing refresh mechanism;
  `KB_BOOTSTRAP_URL` points at the dead quick tunnel until the next refresh.
- The `README.md` "Production corpus status" table (47 courses / 56 units / 573 lessons)
  is stale → **D14**.

---

## 2. Target UX (from the uula screenshots)

What uula does for grade 10:

1. **Subject-book grid** — one icon card per subject/book: الرياضيات، الحاسوب، التربية
   الإسلامية، الأحياء، استكشاف 1/2، دولة الكويت، اللغة العربية، اللغة الإنجليزية،
   الكيمياء، القرآن الكريم، الفيزياء، plus مسارات cards (عربي/رياضيات/إنجليزي/علوم/
   إسلامية/اجتماعيات/فرنسي).
2. **Book page** (one tap into a subject):
   - content-type tabs at top (شرح / تمارين — "new" badge on one tab);
   - **filter chips**: الكل / الفصل الأول / الفصل الثاني (term 1 or 2), plus chips like
     بنك الأسئلة / نماذج الفاينل on some pages;
   - **accordion of units**, each expanding to its numbered lessons (e.g. math: الوحدة
     الأولى الأعداد الحقيقية → الدرس 1-1 …, الدرس 1-2 …; physics: الحركة في بُعد واحد →
     its 3 lessons);
   - **extras sections** at the bottom: التلخيص (gold card), الاختبار القصير / بنك
     الأسئلة (قصير نموذج 1–4), التدريبات (per-lesson exercise cards), اختبارات الفاينل
     (فاينل نموذج 1–5, badge counts);
   - book-type awareness (كتاب الطالب / كتاب النشاط).

Mapped to our platform, the student flow becomes:

**Grade → subject cards → one book page per subject → term chips filter units → tap a
lesson → it attaches to the lesson-generation request** (support options stay as the
final confirm step). Workbooks surface as a book-type toggle / تدريبات section; exam
models (قصير/فاينل) come from the exam PDF corpus (D11 / backlog A4).

Current app picker (for contrast): `components/curriculum/curriculum-lesson-picker.tsx`
(1,282 lines) with steps `grade → track → subject → term → book → unit → lesson →
support` — 6 taps minimum, term chosen before seeing any lesson, no accordion, no book
page. KB client: `lib/server/curriculum-kb.ts` (fetches the whole catalog once).

---

## 3. Catalog health matrix (live, 2026-11-28)

`u/N` = units/lessons. `MISSING` = no course for that term. Stale editions in parentheses.

### Grade 10

| Subject | Term 1 | Term 2 |
| --- | --- | --- |
| arabic | 1u/7l ⚠ D2 | 9u/19l (2020/2021) |
| arabic-grammar | 1u/12l | 1u/13l |
| biology | 2u/8l | 2u/40l (2021/2022, flattened TOC ⚠ D6) |
| chemistry | 2u/14l | 1u/11l |
| english | 3u/45l | **MISSING** |
| information-technology | 1u/17l | 1u/8l |
| islamic-education | 1u/3l ⚠ D6 | (2018/2019) 1u/10l ⚠ D5/D13 |
| kuwait-studies | 1u/2l ⚠ D3 | **MISSING** |
| mathematics | 4u/20l | 5u/30l |
| physics | 2u/7l | 1u/16l |
| quran | 3u/6l | **MISSING** |
| rhetoric | 2u/8l | 1u/9l |

### Grade 11

| Subject | Term 1 | Term 2 |
| --- | --- | --- |
| arabic | 3u/7l | (2019/2020) 1u/2l ⚠ D6 |
| arabic-grammar | 1u/8l | (2019/2020) 1u/2l ⚠ D6 |
| biology | 2u/20l | 1u/18l |
| chemistry | 3u/24l | 2u/17l |
| english | (2017/2018) 3u/15l ⚠ D5 | **MISSING** |
| french | 5u/20l | **MISSING** |
| geography-economics | 1u/17l | **MISSING** |
| geology | 1u/5l | (2013/2014) 1u/1l ⚠ D4 |
| information-technology | (2025/2026) 1u/4l | (2019/2020) 3u/9l |
| islamic-education | 1u/2l ⚠ D6 | **MISSING** |
| islamic-history | 2u/30l | **MISSING** |
| mathematics general | **served from workbook** ⚠ D7 | 5u/26l |
| mathematics scientific | 6u/29l | **MISSING** |
| physics | 2u/18l | 1u/17l |
| psychology-sociology | 1u/19l | **MISSING** |
| quran | 1u/28l | **MISSING** |
| rhetoric | (2016/2017) 1u/2l ⚠ D6 | 1u/15l (2021/2022) |
| statistics general | 3u/23l | (2021/2022) 5u/29l |
| statistics literary | **MISSING** | 2u/25l |

### Grade 12

| Subject | Term 1 | Term 2 |
| --- | --- | --- |
| arabic | 1u/7l | 2u/14l |
| arabic-grammar | 1u/17l | 1u/11l |
| biology | 1u/18l | 1u/18l |
| chemistry | 5u/30l | 1u/29l |
| constitution-human-rights | 1u/6l | **MISSING** |
| english | (2010/2012) 3u/6l ⚠ D5 | **MISSING** |
| french | 1u/5l ⚠ D6 | **MISSING** |
| information-technology | **MISSING** | 1u/16l |
| islamic-education | **3u/51l — WRONG TOC content** ⚠ D1 | 1u/3l ⚠ D6 |
| mathematics | (2025/2026) 2u/15l | 4u/21l |
| modern-world-history | 1u/3l ⚠ D6 | **MISSING** |
| physics | 1u/5l | 1u/21l |
| quran | (2024/2025) 1u/29l | **MISSING** |
| statistics general | **MISSING** | 1u/4l ⚠ D4 |
| statistics literary | (2014/2015) 3u/16l | 2u/16l |

Single-term subjects are partly real curriculum (one-semester books) and partly missing
sources — each `MISSING` must be either filled (D9) or explicitly marked "no book for
this term" in the picker.

---

## 4. Defect register

Severity: 🔴 wrong/missing content a student hits directly; 🟡 quality/staleness;
⚪ hygiene. IDs are stable; keep them when updating status.

### D1 🔴 G12/T1 islamic-education serves Arabic-literature content (mis-mapped TOC)

- Live: `course-7b3ac6992e6997e7c3cb62cf48a46ab01a5ce028`, 3u/51l, 2026/2027.
- Unit/lesson titles are the **G12 Arabic** book's TOC (اللحن الجمالي في رحاب السماء،
  المصدر وبنيته الأساسية، الموشحات الأندلسية، سير الأدباء، جميلات درويش…) — not Islamic
  education. Source staging book `book-3583` (manifest says "التربية الإسلامية … grade-12
  - الفصل 1", so either the downloaded PDF is actually the Arabic book or toc-llm read
  the wrong pages).
- Fix: open `staging/book-3583` PDF, confirm which case; re-run TOC-LLM on the correct
  islamic-ed book (or re-download from elibrary) → new resource version → bundle+deploy.

### D2 🔴 G10/T1 Arabic has a broken TOC

- Live: `course-0807eaeb156f7ca7cc0096c387947155348fcf7f` (book-3568), 1 unit named
  "وحدة", lessons literally "الدرس الخامس / الدرس السادس / …" with ID gaps (l3, l7
  missing). Student sees 7 unlabeled lessons for a whole term.
- Fix: re-run `scripts/toc-llm.py` against the book's real TOC pages; rebuild units
  (الوحدة الأولى القراءة … each with نصوص/قواعد/بلاغة lessons) → reimport.

### D3 ✅ FIXED (staging, 2026-11-29) — G10/T1 Kuwait-studies TOC failed

- Live: `course-298e85818b7e05a46c11ef3989ea64c911501da2` (book-4711), 1u/2l: "مقدمة" +
  "تقويم الوحدة التعليمية الثالثة". The book has 3+ instructional units.
- Fix: same as D2 (toc-llm re-run / manual TOC).
- Done: the PDF is the right book; فهرس shows 5 وحدات × 5 دروس. Rebuilt 1u/2l → 6u/32l
  (see fixed log). Live DB still corpus5 until U7.

### D4 🔴 Junk / wrong-source courses

- **G12/T2 statistics general** `course-7bc5008c2c5acca2c782a6ee96554db5480d0867`
  (book-`a1N0Z5LDy3N`): lessons "تقرير ١ - ١", "تمارين أولية", "اختبار الوحدة الأولى",
  "صفحات 34-39"; and the source PDF is the **أدبي workbook** mapped to the *general*
  track. Needs the real T2 statistics student book (or re-map to literary) + real TOC.
- **G11/T2 geology** `course-bf04535a3753ad6f8de13a849896a38ba2493420` (book-983,
  teacher guide 2013/2014): a whole term in 1 lesson ("الوحدة الثامنة…"). Re-source the
  student book + TOC.

### D5 🟡 Stale-edition courses (16) — RESOLVED 2026-11-29 (keep + flag)

Re-sourcing hunt complete; **no newer editions exist on any reachable source**. The 16
courses run on the newest printings in circulation — Kuwait MOE reuses books across
years (Over to you english unchanged since 2010/2012, G10/T2 islamic-ed since 2018/2019,
G11/T2 arabic since 2019/2020). Evidence, all checked 2026-11-29:

| Source | Method | Result |
| --- | --- | --- |
| elibrary.moe.edu.kw (official) | fresh search sweep, all grades/subjects/terms (`scripts/download-moe-highschool.mjs --inventory-only` → `downloads/moe-recheck/`) | all 7 stale term-1 scopes (3677, 3675, 3638, 3575, 3601, 3557, 3634) still offer the **same** editions; MOE's own 2026/2027 uploads (created 2026-08-31/09-01) carry those printed years |
| alktab24.com (term-2 mirror) | full re-scrape of the 3 grade term-2 category pages (`scripts/rescrape-alktab-term2.py`, log `downloads/moe-recheck/alktab-rescrape.log`) | all 46 Drive links **byte-identical** to the Oct-30 set; the site's "2027" titles are SEO labels over old printings |
| almanahj.com/kw (largest aggregator, browser-checked) | student-book category per subject | G11/T2 arabic newest = **2019/2020** (ours), G10/T2 islamic-ed newest = **2018/2019** (ours), G11/T2 statistics = no student book at all, G11/T2 geology = teacher summaries only |

Side finds during the hunt (not D5 replacements):

- **3 brand-new elibrary books** uploaded since the Oct-22 sweep, downloaded +
  parse-verified into `downloads/moe-recheck/` (`book-5158` G12/T1 IT student book,
  178 pp — fills the D9 missing course; `book-5159` G12/T1 philosophy, 160 pp;
  `book-5160` G12/T1 environment-issues, 206 pp — two new subjects, D10-adjacent
  scope decision pending). Import/TOC is U4 work.
- alktab24 lost its G11/T2 physics student-book Drive link (we already hold the file)
  and dropped the 2 dead French G11/T2 links; the G11/T2 islamic-ed link
  (`1A6sNKC7T3…`) is still live and re-downloadable (failed Oct-30 — U4).

Decision: keep all 16 with their current editions; the picker (U9 grouping model)
renders an "older edition" chip from the manifest `academicYear` — no manifest schema
change needed. The original D5 book list is preserved below for reference.

<details><summary>Original D5 course table (2018–2025 editions)</summary>

| Course | Year | Source book | Note |
| --- | --- | --- | --- |
| G10/T2 islamic-education | 2018/2019 | `a1hlXT91bI1` | also the Æ-garbage source (D13) |
| G12/T1 english | 2010/2012 | `book-3677` | Over to you, still MOE's current book |
| G11/T2 geology | 2013/2014 | `book-983` | teacher guide; student book still unsourced (D4) |
| G12/T1 statistics literary T1 | 2014/2015 | `book-3638` | |
| G11/T1 rhetoric | 2016/2017 | `book-3575` | 2 lessons only (D6) |
| G11/T1 english | 2017/2018 | `book-3675` | |
| G11/T2 arabic + arabic-grammar | 2019/2020 | `a1w0PL_UhK4`, `a1Ooz6V2dgB` | 2 lessons each (D6) |
| G11/T2 information-technology | 2019/2020 | `a1pZ9bpISpM` | |
| G10/T2 arabic | 2020/2021 | `a1ZN98bFnMt` | |
| G10/T2 biology | 2021/2022 | `a1QvI7aMkTI`+`a1AuGKwpidA` | flattened TOC (D6) |
| G11/T2 rhetoric | 2021/2022 | `a1jogo2cRop` | |
| G11/T2 statistics | 2021/2022 | `a1ROGyA50ye` | |
| G12/T1 quran | 2024/2025 | `book-3601` | |
| G11/T1 information-technology | 2025/2026 | `book-3557` | 4 lessons (also D6/A7-adjacent) |
| G12/T1 mathematics | 2025/2026 | `book-3634` | |

</details>

Stale-year overlap note: the D6 thin-TOC re-runs (U2) still apply to the same books —
a newer edition was never the fix for those; they need a TOC pass on the book they
already have.

### D6 ✅ FIXED (staging, 2026-11-29) — Thin courses were failed TOCs, not small books

Suspected failed TOC (book dumped into one unit), not genuinely small books:
G11/T1 islamic-education (2l), G10/T1 islamic-education (3l), G12/T2 islamic-education
(3l), G12/T1 modern-world-history (3l), G11/T2 arabic (2l), G11/T2 arabic-grammar (2l),
G11/T1 rhetoric (2l), G10/T1 kuwait-studies (2l, D3), G12/T1 french (5l), G11/T1
geology (5l), G12/T1 english (6l, D5), G12/T2 statistics general (4l, D4),
G11/T1 information-technology (4l).

Caveat: a few are plausibly real (geology G11/T1, french G12). Verify against the book's
فهرس before re-running the TOC pass.

Verified — the caveat was wrong: **every thin course was a failed TOC**, geology and
french included. 11 books re-TOC'd + re-extracted in staging (see fixed log); only
unfixed stragglers are 3677 (G12/T1 english — D5 stale, re-TOC optional) and
a1N0Z5LDy3N (D4 wrong-source decision). Live DB still corpus5 until U7.

### D7 🟡 G11/T1 mathematics general is served from the workbook — student book SOURCED (2026-11-29)

Live `course-bc8d94c74b98adc82e50399af35d0139ce49a5a0` = staging `book-3628`
(كراسة التمارين, 5u/10l). This is backlog **A13**. U5 sourced the student book: elibrary
**book-3709** → `downloads/u5-sourcing/g11-t1-math-general-student-elibrary-3709.pdf`
(74 pp, identity-verified from the cover: الرياضيات — كتاب الطالب، الصف الحادي عشر
أدبي، الفصل الدراسي الأوّل; TOC spec
`downloads/u5-sourcing/toc-specs/g11-t1-math-general-student-elibrary-3709.json`,
3 units × 5 lessons, printed↔PDF offset +1, every opener verified). The ministry files
أدبي-track math under subject **الإحصاء** (G11 index book-2875's rows match 3709
row-for-row; the G12 mirror 2876/3638 agrees).

Sharper finding: **book-3628 is the scientific workbook, mislabeled general** — its
exercises mirror book-3627's scientific units lesson-for-lesson (مجال الدالة، كثيرات
الحدود، اللوغاريتم الطبيعي), so the live "general" course serves scientific-workbook
content. The true أدبي workbook is book-3710 (not downloaded yet). D9's "G11 statistics
literary T1" gap is the same ministry books (3709/3710) — see D9.

Fix (needs macOS extraction → U7): extract book-3709 with the spec → staging/book-3709
becomes primary for the general course; re-home 3628 as scientific supplementary; 3710
as أدبي supplementary. Full plan in `downloads/u5-sourcing/SOURCING-REPORT.md`.

### D8 ⚪ Duplicate staging extractions (dedupe policy only)

`book-3597` vs `book-5078` (both G10/T1 quran student book, identical 3u/6l); several
2021/2022 vs 2026/2027 mirrors of the same selections (G10/T2 math, G10/T2 chemistry…).
No duplicate courses are live (verified). Keep the latest-year extraction per selection;
retire the rest before the next bundle to shrink it.

### D9 🔴 Missing term-2 / term-1 sources — sourcing round 1 done (2026-11-29)

No live course for: **english T2 (all 3 grades)**, **quran T2 (all 3 grades)**, G10
kuwait-studies T2, G11 french/islamic-education/islamic-history/geography-economics/
psychology-sociology T2, G11 math scientific T2, G11 statistics literary T1, G12
french/constitution/modern-world-history/english T2, G12 statistics general T1, G12
information-technology T1.

Known cause: e-library ships no term-2 student books; the alktab24 mirror round got
40/48 books with **8 dead links** (2026-10-31). Fix: re-hunt those 8 + the new gaps;
where a book genuinely doesn't exist, the picker must show the subject with the term
disabled instead of hiding it.

U3 head start (2026-11-29): the elibrary sweep found a **G12/T1 IT student book**
(`book-5158`, uploaded 2026-10-22 — after the original round) plus two new-subject
books (`book-5159` philosophy, `book-5160` environment-issues); all three are
downloaded and parse-verified in `downloads/moe-recheck/` — import + TOC still needed.
The G11/T2 islamic-ed alktab link (`1A6sNKC7T3…`) is live again and re-downloadable.

U5 note (2026-11-29): the **G11 statistics literary T1** gap is the same ministry books
as D7 (elibrary 3709 student / 3710 workbook — أدبي-track math is filed under
الإحصاء); its disposition moves to D7/U6.

U4 sourcing round 1 (2026-11-29, report `downloads/u4-sourcing/SOURCING-REPORT.md`,
TOC specs in `downloads/u4-sourcing/toc-specs/`):

- **Filled (2):** G11/T2 french — alktab page's embedded alt Drive id
  `1LvUYBn4HUVrWE3h3…` → "Le nouveau Bon Voyage, 11ème année lettres, Deuxième
  semestre 11B, Livre de l'élève" (122 pp, TOC spec Dossiers 5–8); G12/T1
  information-technology — book-5158 identity-verified, one scan holding القسم الأول
  (pdf 1–103) + القسم الثاني (104–178), القسم الثاني offset = printed+51. Both specs
  `needsReview` for macOS-pass refinement.
- **Confirmed unavailable (6):** quran T2 (all 3 grades — elibrary ships one selections
  book per grade + T2 exams only), G10 kuwait-studies T2 (4711 is the year-long T1
  book), G11 islamic-history / geography-economics / psychology-sociology T2, G12
  constitution T2 — elibrary T1-only, no alktab page, almanahj JS-gated. Picker must
  render these with the term disabled (this defect's honesty rule).
- **Relabels, not new sources:** G11 math scientific T2 (the single T2 math book
  `a19BmedCOni` already serves both tracks → A3/U6) and G12 statistics general T1
  (G12 stats is أدبي-only: 2876/3638/3641).
- **Still open (5):** english T2 G10/G11/G12, G11/T2 islamic-education, G12/T2 french,
  G12/T2 modern-world-history — reachable sources exhausted. Supersedes U3's optimism
  on `1A6sNKC7T3…`: that id is dead and the page's preview embed is a **UAE book —
  rejected**. English T2 G10's Workbook B is banked as a partial
  (`1S1UzqTTxyD6BynW2d…`, 62 pp).
- **48-record alktab re-check:** all 8 previously-dead Drive ids still 404 (six
  endpoint shapes probed; a known-good id from the same inventory stays alive, so the
  404s are real), but 3 book pages embed replacement ids — the french one fills the
  gap, the G11 french طالب page's alt is an older full-year Niveau 1 (banked
  supplementary, image-only scan), islamic-ed's alt is UAE junk.
- **Side finds banked:** G10 history T1+T2 scan (201 pp — new subject family,
  D10-adjacent), G11/T2 physics student book (already held per D5, not re-downloaded).
- **macOS extraction queue (→ U7):** french 11B, book-5158, english WB B, G10 history,
  french Niveau 1 (vision OCR, offset TBD), plus book-5159/5160 (U3 new-subject scope
  decision pending).

### D10 🟡 Whole course families missing vs uula grade 10

uula shows مسارات (7 subject cards) and استكشاف 1/2 for grade 10; the KB has none of
them (the MOE high-school inventory never included them). Decision needed: source the
new-curriculum books (elibrary check) or explicitly declare them out of scope.

### D11 🟡 Exam / question-bank corpus not imported (uula's قصير/فاينل sections)

632 exam PDFs sit in the download inventory, never imported (backlog **A4**). This is
what powers uula's "بنك الأسئلة / اختبارات الفاينل" sections. Needed before the picker
can show those extras.

### D12 ✅ FIXED (2026-11-29) — stale API token dead

Root cause was not a stale container: the 2026-11-12 "rotation" only set `is_shown_once`
on the runtime env row — its stored value **was still the leaked `e48744ad…` token**
(proven during U7: a full container recreate kept accepting the old token). Real rotation
done 2026-11-29: fresh `KB_API_TOKEN` on the KB app, mirrored to the consuming app's
`CURRICULUM_KB_TOKEN`, both apps restarted (`running:healthy`), and the leaked token now
returns 401. Verified in the U7 sweep. The token appears in old session logs/files — any
copies are now inert.

### D13 🟡 Æ-garbage / dot-leader OCR blocks (backlog A15)

2018/2019 G10/T2 islamic-ed book still yields ~122 `Æ`-run blocks; dot-leader blocks
leak into a few fallback courses. Fix in `extract_book.py` (`extract_page`): treat `Æ`
runs like dot-leaders; then re-extract affected books.

### D14 ⚪ Stale docs / hygiene

- `README.md` corpus table (47/56/573) is two repair-generations behind → update.
- `KB_BOOTSTRAP_*` envs still on the app; one is now `null` (A8).
- Backlog A6 (rotate leaked Supabase/DB credentials in root
  `last-session-fix-*.json`) is still open since Oct 29.
- Backlog A3 (real علمي/أدبي track metadata for G11–12) — currently only math has a
  `scientific` variant and statistics has `literary`; the picker's track step works off
  this.

---

## 5. Dev plan

### Phase 1 — DB repair round (corpus6) — *data first*

Goal: every visible course serves correct, current, well-titled units/lessons.

1. **Triage the 5 worst books** (D1–D4): open each source PDF, confirm identity, re-run
   `toc-llm.py --toc-json`, rebuild manifest, reimport into a fresh local DB. Books:
   `book-3583`, `book-3568`, `book-4711`, `book-a1N0Z5LDy3N`, `book-983`.
2. **Thin-course TOC pass** (D6): verify each against its فهرس; re-TOC the failures.
3. **Stale-edition re-sourcing** (D5): elibrary + alktab24 hunt, newest-year per
   selection; re-extract; keep old only when nothing newer exists.
4. **Missing-term sourcing** (D9): the 8 dead alktab24 links + new gaps; mark
   unavailable ones in metadata (`termAvailable: false` style) so the UI can be honest.
5. **G11 math-general student book** (D7).
6. **Track metadata** (D14/A3) while importing: real علمي/أدبي per G11–12 course.
7. **Bundle + deploy corpus6** per the standing workflow (bundle-corpus.py → bootstrap
   parts → corpus6 dir → verify) — same procedure as the corpus5 deployment.
8. **Post-deploy sweep**: all units serve content, 0 dupes, spot-check D1–D4 courses.

### Phase 2 — Uula-style picker (app)

1. **T2.1 Grouping model** — client-side grouping of the existing catalog (no KB API
   change required): arabic + arabic-grammar + rhetoric → one اللغة العربية card with
   sub-books; term availability per subject; book-type (student/workbook) as a toggle;
   مسارات/استكشاف only if sourced (D10).
2. **T2.2 Components** — replace the wizard steps with: `SubjectGrid` (grade page,
   icon cards) → `BookPage` (subject page: term chips الكل/1/2, unit accordion with
   numbered lessons, book-type tabs) → tap lesson → existing support step. Keep
   `lib/server/curriculum-kb.ts` as the data source.
3. **T2.3 Selection contract** — the generated request keeps `courseId + lessonId`
   shape so generation/preparation code is untouched.
4. **T2.4 i18n** — new strings in all 12 locales.
5. **T2.5 Tests** — update `tests/components/curriculum-lesson-picker.test.ts`.
6. **T2.6 Ship** — sandbox deploy → verify → prod.

### Phase 3 — Uula extras

1. **T3.1 Exam corpus decision** (A4): inventory the 632 PDFs, define question-level
   segmentation, map to (grade, subject, term) cards (قصير/فاينل نموذج).
2. **T3.2 تدريبات surfacing**: workbook lessons per selected lesson
   (`includeSupplementary: true`) rendered as the exercises tab.

### Phase 4 — Hygiene

1. **T4.1 Token rotation verification + bootstrap env removal** (D12/A8).
2. **T4.2 README corpus status update** (D14).
3. **T4.3 A15 OCR filters** (Æ-runs, dot-leaders, header/footer dedupe).
4. **T4.4 A6 credential rotation** (root repo file).

---

## 6. Status board

Newest first. Update before stopping work so the next session can resume.

| # | Task | Status | Notes |
| --- | --- | --- | --- |
| U0 | Audit live DB vs corpus vs uula target | **done 2026-11-28** | this doc; coverage 73/149/1,108; defects D1–D14 registered |
| U1 | Triage + fix 5 worst books (D1–D4) | **done (staging, verified) 2026-11-29** | all 5 rebuilt: 3583 (9u/21l — PDF *is* the islamic-ed book, the served TOC was mis-read), 3568 (8u/43l), 4711 (6u/32l — D3 fixed; U2's re-extraction restored block segments), 983 (4u/8l; T2 = الجزء الثاني), a1N0Z5LDy3N (2u/7l honest workbook TOC; printed↔PDF offset corrected to +1 after visual check — تمرين ٤-١ opener is PDF 9 footer ٨). Specs in `staging/toc-fixes/`, helper `scripts/rebuild-toc.mjs`. **Fresh-DB import verified**: all 5 import clean (courseIds identical to production), 9/9 lesson-context spot checks serve correct content with correct page citations (القضاء والقدر p16, جريمة السرقة p125, انجراف القارات p17, تمرين ٤-١ p9…). D4's wrong-source *decision* (statistics general: re-map vs re-source) still open → U4. Live DB unchanged until U7 |
| U2 | Thin-course TOC pass (D6) | **done (staging) 2026-11-29** | every thin course verified vs فهرس was a failed TOC (incl. the two "plausibly real"); 11 books re-TOC'd + re-extracted — see fixed log. Needs U7 deploy |
| U3 | Stale-edition re-sourcing (D5) | **done 2026-11-29** | hunt complete — no newer editions exist anywhere reachable; keep all 16 + picker flag; 3 new elibrary books found for U4 (see D5/D9) |
| U4 | Missing-term sourcing (D9) | **done (round 1, 2026-11-29)** | 2 filled (G11/T2 french via alt Drive id; G12/T1 IT via book-5158), 6 confirmed-unavailable (→ picker disables the term), 2 relabels (→ U6), 5 still-open (english T2 ×3, G11/T2 islamic-ed — alt was a UAE book, rejected; G12/T2 french; G12/T2 modern-world-history); all 8 old dead Drive ids still dead but 3 pages had replacement ids; report + 5 TOC specs in `downloads/u4-sourcing/`; macOS extraction queue → U7 |
| U5 | G11 math-general student book (D7) | **done (sourcing, 2026-11-29)** | student book = elibrary 3709 (أدبي math filed under الإحصاء) — verified + TOC spec; 3628 found to be the *scientific* workbook mislabeled general (live D7 course serves scientific content); true أدبي workbook = 3710; macOS extraction + re-import → U7 |
| U6 | Track metadata علمي/أدبي (D14/A3) | **done 2026-11-29** | 50 staging manifests updated, evidence-based (covers/committee pages → ministry index records → verified stream lists); report `staging/track-metadata-report.md`. 4 subject-slug fixes (3680→islamic-education, 4804→geology, 3575→rhetoric, 3664→french — hash-verified to land on the live courseIds), 47 track re-labels G11–12 (final: G11 23s/7l/15g, G12 18s/6l/14g, G10 untouched). U4's 2 relabels applied: 3709+3710 are the أدبي **math** books MOE files under الإحصاء → mathematics/literary (one merged course, 5-lesson verified TOC via rebuild-toc); a1ROGyA50ye cover proves it is the علمي math T2 workbook duplicate → mathematics (retired by bundle dedupe). 24 live courseIds intentionally replaced (table in report); D7's course-bc8d94c74b98adc82e50399af35d0139ce49a5a0 is among them — 3628's own cover says علمي, so the live "math general" course was the scientific workbook all along; the true أدبي books are 3709/3710. Unresolved subject anomalies flagged for U4/U5 owners: a13hWCmJP2z (may be geology), a1KInMdW3EK (may be statistics) |
| U7 | Bundle + deploy corpus6 + sweep | **done 2026-11-29** | bundle 3.74 GB / 90 books / sha256 `08f2b965…3e22b`, 12 parts, restore-tested locally (74/213/1,268 in 3:52); deploy via cached-image restart + tunnel bootstrap (~20 min end-to-end); **post-deploy sweep: 0 failing checks** — coverage 74 courses / 213 units / 1,268 lessons / 175,813 blocks (identical to the local restore), catalog 0 dupes / all slugs / all tracks valid, **213/213 units serve content** (0 not_available, 0 mojibake; 10 known D13 garbage-heavy units remain), D1–D4 spot checks all pass (D1 9u, D2 8u, D3 6u, D4 4u). Report `.tmp/sweep-corpus6.json`. corpus5 retired off the volume; `dist/parts-v6/` kept for rollback. The two new gap-fill courses live: G11/T2 french (`book-a1LvUYBn4HUVrWE3h3`, 4 Dossiers) + G12/T1 IT (`book-5158`, 10u/14l incl. كراس/تقويم sections) |
| U8 | Token rotation verify + bootstrap cleanup (D12/A8) | **done 2026-11-29** (D12 part) | real rotation executed — see D12 (the Nov-12 rotation had never changed the runtime value); leaked token → 401, both apps healthy. A8 (removing `KB_BOOTSTRAP_*` envs) intentionally NOT done: they are the standing refresh mechanism for the next corpus; `KB_BOOTSTRAP_URL` sits on the dead tunnel until the next refresh |
| U9 | Picker grouping model (T2.1) | pending | |
| U10 | SubjectGrid + BookPage components (T2.2–T2.3) | pending | |
| U11 | i18n + tests (T2.4–T2.5) | pending | |
| U12 | Picker ship sandbox → prod (T2.6) | pending | |
| U13 | Exam corpus decision + import (D11/A4) | pending | blocks قصير/فاينل extras |
| U14 | تدريبات supplementary surfacing (T3.2) | pending | |
| U15 | README update (D14) | pending | |
| U16 | A15 OCR filters (D13) | pending | |
| U17 | A6 credential rotation | pending | |

### Fixed log

| Date | Item | Result |
| --- | --- | --- |
| 2026-11-29 | U7 corpus6 deployed + verified live | Deployment `i5bgysuet2updwg7nq5q93dx` (image layers cached → ~1 min; tunnel bootstrap of 12 parts + 90-book import ~20 min). Sweep (`scripts/post-deploy-sweep.mjs`): **0 failing checks** — coverage 74/213/1,268/175,813/13,452 identical to the local restore test; catalog: 0 (grade,term,subject,track) dupes, all English subject slugs, all tracks in {general,scientific,literary}; **213/213 units serve content**, 0 not_available, 0 mojibake; D1 (islamic-ed 9u real TOC), D2 (arabic 8u), D3 (kuwait-studies 6u), D4 (geology 4u, new scientific-track courseId) all pass; 10 known D13 garbage-heavy units remain (Æ-runs/dot-leaders — A15). corpus5 retired by the cleanup sidecar per the standing procedure. |
| 2026-11-29 | D12 real token rotation | The Nov-12 rotation never changed the runtime value (only display flags) — discovered when a full container recreate still accepted the leaked token. Fresh `KB_API_TOKEN` set on `lcgipmxidt1feeqzzklkvg7y` and mirrored to `CURRICULUM_KB_TOKEN` on the consuming app `zf6exlmtovyddjbrtflkslmy`; both restarted, both `running:healthy`; leaked token → 401; no-auth → 401. |
| --- | --- | --- |
| 2026-11-29 | Windows OCR extraction path (replaces the macOS Vision pipeline permanently) | The Mac is gone; extraction now runs on the Windows box (Ryzen 7 2700 / GTX 1650). `scripts/bin/win-ocr.ps1` + `.cmd` wrap **Windows.Media.Ocr** (ar-SA pack, ~1.9 s/page) behind the `vision-ocr` binary contract: one JSON doc on stdout, relative `[x0,y0,x1,y1]` bboxes from word-rect unions (line-level `BoundingRect` is absent from the PowerShell WinRT projection), confidence 0 (nothing gates on it), and logical-order RTL reconstruction (Windows words arrive visual-LTR; reverse the line, then re-reverse embedded Latin/digit runs). Invoke with `PYTHONUTF8=1 py scripts/extract_book.py … --ocr-bin scripts/bin/win-ocr.cmd`. Companion fix in `extract_book.py::page_number_pairs`: pairs must be bare (punctuation-wrapped) numbers — running headers like «Dossier 5» sit in the top band and their trailing digit otherwise wins the per-page vote, scattering the printed-page offset and mis-mapping every lesson (hit on the french book: modal offset +82 from junk pairs; after the fix +1 wins with 74 votes). Validated end-to-end on the two U4 gap fills: french 1LvUYBn4 (clean native text — OCR only covers/dividers; 4 Dossiers / 25 lessons, all starts == spec) and IT 5158 (image-scan Arabic, ~170 OCR pages ≈ 6 min; two-section scan rebuilt with page-ordered spec since the U4 spec's booklet lessons are non-monotonic — pdf 120 المتغيرات والثوابت visually verified against the served OCR text). Known limits: stylized/bubble text is rough; `MaxImageDimension` unused at 200 dpi. |
| 2026-11-29 | D7 re-attribution (G11/T1 mathematics) | The live "math general" course (course-bc8d94c74b98adc82e50399af35d0139ce49a5a0) served book-3628 — but 3628's printed cover/committee pages say «الصفّ الحادي عشر علمي» (U5 + U6 both verified independently): it is the **scientific** workbook, now merged into the scientific math course with student book 3627. The genuine أدبي books are elibrary 3709 (student, 5-lesson TOC verified against the printed فهرس) + 3710 (workbook), which MOE files under subject الإحصاء — relabeled to mathematics/literary per U4's delegation; they ship in corpus6 as one merged course (course-9104a7c34a965ddcd96…). A13 is thereby resolved by re-attribution + the actual أدبي sources, not by a new math-general import. |
| --- | --- | --- |
| 2026-11-29 | U1 verification round (Windows box) | Rendered + transcribed the real فهرس of all 5 books (pdfjs + napi-canvas; cross-checked against cached OCR text, unit openers and footer page numbers). Key identity findings: 3583's PDF is genuinely islamic-ed — the GLM-4.5V TOC hallucinated Arabic-book titles because the candidate heuristic never surfaced the real TOC page (tocPages [] on 4/5 books); 3568 topics = آيات من سورة القصص / قصيدة (المجد لمن يغامر، صفي الدين الحلي) / وصية إلى ولدي / قصيدة (بلاد الهولو، محمد الفايز) / مرثية أبي ذؤيب / من أخبار فرسان العرب; 3583 lesson "آداب الحوار والاختلاف" (opener, scale-6) vs TOC OCR; 983 units 5–8 start at PDF 17/49/68/75. Wrote `scripts/rebuild-toc.mjs` (no-OCR manifest/extraction rebuild: pools old block segments by page, synthesizes page-level segments for uncovered pages, re-links assets) + 5 specs in `staging/toc-fixes/`. Local fresh-DB import + 9/9 context checks pass (see U1 row). Residual: 5 of book-3568's 43 lessons (المقدمة + موضوع-2 first lessons) use synthesized page-level text — a macOS `extract_book.py --toc-json` re-extraction (specs convertible) restores block granularity; optional before U7. |
| 2026-11-29 | U2 / D6 thin-course TOC pass | Verified each thin course against its printed فهرس from the cached OCR: **all of them were failed TOC extractions**, including the two the register suspected were genuinely small (G11/T1 geology: 4 وحدات/19 درس in the فهرس; G12/T1 french: 3 Dossiers + DELF vs garbage "Leçon 1/3/4/5/6"). Re-TOC'd + re-extracted 11 staging books: 3582 (8u/21l), 3680 (2u/18l+gap), a1fqYxEhO0y (7u/19l), 3654 (5u/18l), a1w0PL_UhK4 (7u/11l), a1Ooz6V2dgB (1u/13l), 3575 (4u/13l), 3664 (4u/4l dossiers), 4804 (4u/18l), 3557 (4u/12l), + D3's 4711. Not re-TOC'd: G12/T1 english 3677 (D5 stale — U3 concluded no newer edition exists; re-TOC optional) and a1N0Z5LDy3N (D4 wrong-source, U1 spec). islamic-ed TOCs are "مجال/درس" tables and arabic TOCs use Arabic-Indic numerals → the lesson-code heuristic never fired; fixed by passing explicit `--pages` and, where the vision pass mis-transcribed, hand-written `toc-llm.json` from the OCR فهرس. Tooling: `scripts/toc-llm.py` now loads both inventories (moe-highschool + alktab-term2); `extract_book.py::offset_for_printed` prefers the modal printed↔PDF offset (stray footer numbers like exercise counters were out-voting real page numbers in nearest-value windows — caused whole lessons to map +61 pages and get dropped). Staging only — live on U7 deploy. |
| 2026-11-29 | D3 G10/T1 kuwait-studies (book-4711) | فهرس (pages 10–11) confirms the PDF is the right book ("الكويت المسيرة والكيان") with 5 وحدات تعلمية × 5 دروس; rebuilt 1u/2l → 6u/32l from the visually-verified spec `staging/toc-fixes/book-4711.json`. Staging only. |
| 2026-11-29 | U3 / D5 stale-edition re-sourcing | Hunted elibrary (fresh sweep), alktab24 (full re-scrape) and almanahj (browser spot-checks): no newer editions exist; all 16 stay on their current printings, picker to flag "older edition" from `academicYear`. Side finds: elibrary books 5158 (G12/T1 IT), 5159 (philosophy), 5160 (environment) downloaded + verified for U4. Tooling: `scripts/rescrape-alktab-term2.py`, `scripts/download-elibrary-chunked.mjs` (chunked range downloads — the MOE server cuts long TLS streams), `scripts/download-elibrary-books.mjs`. |
| 2026-11-29 | U5 / D7 G11 math-general student book | Sourced elibrary **3709** (`downloads/u5-sourcing/g11-t1-math-general-student-elibrary-3709.pdf`, 74 pp, 73.4 MB, sha256 `e21d4255…7ff9fd`, chunked downloader). Identity proven visually — the PDF is an InDesign export with outlined text beyond p3, so cover/فهرس renders at 300–400 dpi: الرياضيات — كتاب الطالب، الصف الحادي عشر أدبي، الفصل الدراسي الأوّل، طبعة 3, ISBN 978-9921-33-008-3. Filing key: the ministry puts **أدبي-track math under subject الإحصاء** — G11 index book-2875 (also downloaded) matches 3709's QR lesson rows one-for-one; G12 mirror (2876 "الرياضيات - أدبي" + 3638 "الإحصاء - كتاب الطالب (أدبي)") agrees. TOC spec `downloads/u5-sourcing/toc-specs/g11-t1-math-general-student-elibrary-3709.json`: 3 units (الأعداد الحقيقية، أنواع العينات، أساليب عرض البيانات) × 5 lessons, printed↔PDF offset +1 uniform (every opener + footer checked; فهرس unit-2 row ٣١ is a typo — opener ٣٦; index QR pages use 2025/2026 pagination, printed فهرس authoritative). Discovery with U6 impact: book-3628 is the **scientific** workbook (exercises mirror 3627 lesson-for-lesson) that the import fallthrough labeled `general`, so the live D7 course serves scientific content; the true أدبي workbook is **3710** (undownloaded), and D9's G11 statistics literary T1 is the same book pair — the general-math vs literary-statistics card split is a U6/U9 taxonomy decision. Fresh API probes confirmed nothing beyond the recheck sweep's set; alktab-term2 is T2-only. Tooling: `scripts/render-u5-pages.py`. macOS extraction + re-import plan in `downloads/u5-sourcing/SOURCING-REPORT.md`. |
| 2026-11-29 | U4 / D9 missing-term sourcing round 1 | Re-checked all 48 alktab24 records against the D9 list: the 8 dead Drive ids are **still dead** (six endpoint shapes, control-id alive → real 404s), but 3 book pages embed replacement ids — G11 french تدربيات page → live T2 student book `1LvUYBn4HUVrWE3h3…` (**fills the gap**, "Le nouveau Bon Voyage 11ème année lettres — Deuxième semestre 11B, Livre de l'élève", 122 pp, Dossiers 5–8 TOC spec, printed=pdf−1 verified), G11 french طالب page → older full-year Niveau 1 (banked supplementary, 164 pp image-only scan, offset TBD), G11 islamic-ed page → **UAE book, rejected** (supersedes U3's `1A6sNKC7T3…` optimism). G12/T1 IT book-5158 identity-verified: one scan holding القسم الأول pdf 1–103 + القسم الثاني 104–178 (offset printed+51, verified 69→120/87→138/95→146) — fills that gap. Confirmed unavailable with per-source evidence: quran T2 ×3, G10 kuwait-studies T2, G11 islamic-history/geography-economics/psychology-sociology T2, G12 constitution T2 (elibrary T1-only, no alktab page, almanahj JS-gated `search_key`). Relabels: G11 math scientific T2 already served by the one T2 math book `a19BmedCOni` (→ A3/U6); G12 statistics general T1 doesn't exist (G12 stats أدبي-only: 2876/3638/3641). Still-open: english T2 G10/G11/G12 (G10's Workbook B banked, 62 pp), G12/T2 french, G12/T2 modern-world-history. Side finds: G10 history T1+T2 scan (201 pp, D10-adjacent), G11/T2 physics (already held). Tooling: `scripts/fetch-u4-gaps.py` (Drive probe + Range-resumable downloader), `scripts/render-u4-identity.py` (renders to `%TEMP%\u4-renders`), artifacts `alt-drive-ids.json`/`drive-recheck.json`. macOS extraction queue (french 11B, 5158, WB B, G10 history, Niveau 1, + 5159/5160 pending scope decision) → U7. |

---

## 7. Appendix — reference

- Defect course IDs (copy into curls): see §3/§4 (D1 `course-7b3ac6…`, D2
  `course-0807eaeb…`, D3 `course-298e858…`, D4 `course-7bc5008c…` / `course-bf04535a…`).
- Source-book → course mapping was built from `staging/*/manifest.json`
  (`node` scan; 110 manifests). `staging/extraction-progress.json` shows 76 extracted
  entries from the last orchestrator run (the rest came from earlier runs).
- Bundle inventory: `dist/corpus-bundle-v5.ndjson.gz` (2.79 GB, sha256
  `be355b2a…6717`, 9 parts) is what produced the live corpus5.
- Token: Coolify → app `lcgipmxidt1feeqzzklkvg7y` → Environment (runtime
  `KB_API_TOKEN`, `is_shown_once` — value visible only in the UI once).
- Local analysis scratchpad from 2026-11-28: `$TMP/kb-audit/` (catalog.json,
  analyze*.js, ctx-test.js) — not durable, regenerate as needed.
