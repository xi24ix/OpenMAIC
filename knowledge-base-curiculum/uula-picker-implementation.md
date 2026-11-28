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

## 1. Live DB status (verified 2026-11-28)

Service: `https://kwdb.zobeidi.com` — healthz `ok`. Data dir `/app/data/corpus5/db`
(PGlite on the Coolify volume).

| Metric | Value |
| --- | ---: |
| Courses | 73 |
| Units | 149 |
| Lessons | 1,108 |
| Active resource versions | 89 |
| Content blocks | 170,366 |
| Visual assets | 12,977 |
| Curriculum-verified versions | 0 |
| Content-verified versions | 0 |
| Ready lessons | 0 |

Grades covered: **10, 11, 12** (secondary only — this KB was built from the MOE
high-school inventory). No duplicate `(grade, term, subject, track)` keys live.
57 of 73 courses are 2026/2027 edition; **16 courses run on stale editions
(2010–2025)**, see D5.

### Re-verify at any time

```bash
TOKEN='<KB_API_TOKEN from Coolify app lcgipmxidt1feeqzzklkvg7y envs>'
curl -sS -H "Authorization: Bearer $TOKEN" https://kwdb.zobeidi.com/healthz
curl -sS -H "Authorization: Bearer $TOKEN" https://kwdb.zobeidi.com/v1/coverage
curl -sS -H "Authorization: Bearer $TOKEN" "https://kwdb.zobeidi.com/v1/catalog?offset=0&limit=100" | node -e "…"
```

Notes recorded on 2026-11-28:

- The **preview** env token `e48744ad…` (created 2026-10-24) still authenticates against
  production, while the runtime `KB_API_TOKEN` env was rotated on 2026-11-12
  (`is_shown_once`, value hidden). The running container has not picked up the rotation
  (no redeploy since) → **D12**.
- Bootstrap envs (`KB_BOOTSTRAP_URL/TOKEN/SHA256/PARTS/…`) are still set on the app;
  `KB_BOOTSTRAP_PART_SHA256S` (runtime) is now `null` → **A8** cleanup still pending.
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

### D3 🔴 G10/T1 Kuwait-studies TOC failed

- Live: `course-298e85818b7e05a46c11ef3989ea64c911501da2` (book-4711), 1u/2l: "مقدمة" +
  "تقويم الوحدة التعليمية الثالثة". The book has 3+ instructional units.
- Fix: same as D2 (toc-llm re-run / manual TOC).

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

### D6 🟡 Thin courses — whole term compressed into ≤5 lessons

Suspected failed TOC (book dumped into one unit), not genuinely small books:
G11/T1 islamic-education (2l), G10/T1 islamic-education (3l), G12/T2 islamic-education
(3l), G12/T1 modern-world-history (3l), G11/T2 arabic (2l), G11/T2 arabic-grammar (2l),
G11/T1 rhetoric (2l), G10/T1 kuwait-studies (2l, D3), G12/T1 french (5l), G11/T1
geology (5l), G12/T1 english (6l, D5), G12/T2 statistics general (4l, D4),
G11/T1 information-technology (4l).

Caveat: a few are plausibly real (geology G11/T1, french G12). Verify against the book's
فهرس before re-running the TOC pass.

### D7 🟡 G11/T1 mathematics general is served from the workbook

Live `course-bc8d94c74b98adc82e50399af35d0139ce49a5a0` = staging `book-3628`
(كراسة التمارين, 5u/10l). The student book for G11 math general T1 was never sourced
(`book-3627` is the scientific student book). This is backlog **A13**. Fix: source the
student book → primary content; keep the workbook as supplementary.

### D8 ⚪ Duplicate staging extractions (dedupe policy only)

`book-3597` vs `book-5078` (both G10/T1 quran student book, identical 3u/6l); several
2021/2022 vs 2026/2027 mirrors of the same selections (G10/T2 math, G10/T2 chemistry…).
No duplicate courses are live (verified). Keep the latest-year extraction per selection;
retire the rest before the next bundle to shrink it.

### D9 🔴 Missing term-2 / term-1 sources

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

### D10 🟡 Whole course families missing vs uula grade 10

uula shows مسارات (7 subject cards) and استكشاف 1/2 for grade 10; the KB has none of
them (the MOE high-school inventory never included them). Decision needed: source the
new-curriculum books (elibrary check) or explicitly declare them out of scope.

### D11 🟡 Exam / question-bank corpus not imported (uula's قصير/فاينل sections)

632 exam PDFs sit in the download inventory, never imported (backlog **A4**). This is
what powers uula's "بنك الأسئلة / اختبارات الفاينل" sections. Needed before the picker
can show those extras.

### D12 🔴 Stale API token still valid (security)

The 2026-10-24 token still authenticates even though a new `KB_API_TOKEN` was created
2026-11-12 — the container predates the rotation. Fix: redeploy the app (picks up the
new env), then verify the old token returns 401. Do this before sharing any tokens
further.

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
| U1 | Triage + fix 5 worst books (D1–D4) | pending | books: 3583, 3568, 4711, a1N0Z5LDy3N, 983 |
| U2 | Thin-course TOC pass (D6) | pending | verify vs فهرس first |
| U3 | Stale-edition re-sourcing (D5) | **done 2026-11-29** | hunt complete — no newer editions exist anywhere reachable; keep all 16 + picker flag; 3 new elibrary books found for U4 (see D5/D9) |
| U4 | Missing-term sourcing (D9) | pending | 8 dead links + new gaps |
| U5 | G11 math-general student book (D7) | pending | A13 |
| U6 | Track metadata علمي/أدبي (D14/A3) | pending | |
| U7 | Bundle + deploy corpus6 + sweep | pending | depends U1–U6 |
| U8 | Token rotation verify + bootstrap cleanup (D12/A8) | pending | redeploy + 401 old token |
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
| 2026-11-29 | U3 / D5 stale-edition re-sourcing | Hunted elibrary (fresh sweep), alktab24 (full re-scrape) and almanahj (browser spot-checks): no newer editions exist; all 16 stay on their current printings, picker to flag "older edition" from `academicYear`. Side finds: elibrary books 5158 (G12/T1 IT), 5159 (philosophy), 5160 (environment) downloaded + verified for U4. Tooling: `scripts/rescrape-alktab-term2.py`, `scripts/download-elibrary-chunked.mjs` (chunked range downloads — the MOE server cuts long TLS streams), `scripts/download-elibrary-books.mjs`. |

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
