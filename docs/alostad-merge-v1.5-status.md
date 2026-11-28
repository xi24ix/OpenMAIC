# Alostad × OpenMAIC v1.5 — merge status and handover

Last updated: 2026-11-28. Branch: `merge/upstream-v1.5` (pushed to `origin`, **not merged into `main`, not deployed**).

This file is the single place to resume from. It records what was built, what was verified, what is still open, and what must happen before production.

## 1. What this branch contains

1. **Upstream merge.** OpenMAIC v1.5.0 merged into Alostad (true merge base `3c5c02f99`, 89 conflicts resolved). New from upstream: the workspace shell (rail, "My lessons", knowledge base, agent chat), courses, first-run tour, the 1280×720 logical viewport for interactive pages, storage migrations.
2. **Alostad kept.** Voxel-world home and aurora theme, full RTL (Arabic default, `ar-SA` + `en-US` only), skills picker, curriculum picker, learner options, PDF page selection, Supabase auth, OpenRouter / OpenCode / Fish Audio / Logfare providers, phone classroom layout, the animation-explainer widget, the lesson-mix passes.
3. **Lesson methods library (new).** Five methods a teacher picks with one tap; each becomes one scene of the lesson:

   | Method | Widget type | Accent |
   |---|---|---|
   | Simulation (محاكاة) | `simulation` | `#f4796b` |
   | Game (لعبة) | `game` | `#f5b942` |
   | 3D model (مجسّم 3D) | `visualization3d` | `#5ec8e5` |
   | Podcast dialogue (بودكاست) | `podcast` (new widget type) | `#a78bfa` |
   | Mind map (خريطة ذهنية) | `diagram` / `mindmap` | `#5fd39a` |

   - Home: a methods bar under the composer plus a library dialog with 5–6 s looping video previews (`public/lesson-methods/`).
   - Pipeline: `methods` travels with the run → a directive for the outline model (`lib/server/lesson-methods.ts`) → `ensureMethodCoverage` guarantees one scene per picked method with teaching slides between them (`lib/server/generation/run/method-coverage.ts`) → each method's quality brief reaches the widget writer at content time (`withMethodBrief`).
   - Podcast: two voices (teacher + student co-host voice), fixed RTL studio page (`packages/@openmaic/generation/src/podcast.ts`).
4. **Home inside the shell.** The Alostad home is the shell's home surface (`components/home/alostad-shell-extensions.tsx`); a six-step first-run tour (also on phones); coral "درس جديد" in the rail and phone bar.
5. **Responsive interactive pages.** A page carrying `<meta name="maic-viewport" content="responsive">` gets its slot pixel for pixel instead of the scaled 1280×720 viewport (`lib/interactive/logical-viewport.ts`). Floor is 320px.
6. **Sample lesson.** «قانون أوم» with one scene per method, hand-built (no API spend): sources in `content/sample-lessons/ohm-law/`, built by `node scripts/build-sample-lesson.mjs` into `public/sample-lessons/ohm-law/ar.json`, seeded as the shell's guide course.
7. **Arabic audit.** ~800 strings reviewed, Western digits with Arabic units, brand "OpenMAIC" removed from visible copy.

Product and design notes are in `PRODUCT.md` (section "Home, workspace shell and lesson methods") and `DESIGN.md`.

## 2. Verification status

| Check | Result |
|---|---|
| `tsc --noEmit` | clean |
| ESLint on changed files | clean (13 pre-existing `no-explicit-any` errors remain in `components/voxel/world-scene.tsx`) |
| `node scripts/check-i18n-keys.mjs` | passes |
| `tests/workbench`, generation-run, generation-steps, narration, podcast, method-coverage, responsive viewport | pass |
| Full unit suite | last full run was before the final fixes: 16,770 passed / 80 failed; the failures were then repaired file by file. **A full run after the last commit has not been done.** |
| Real lesson generation with methods | **Not run** (no provider credit; local dev uses placeholder keys). The pipeline was checked without API calls only. |
| Production build (`next build`) | **Not run** on this branch. |

Known failing test files that are **not** merge regressions (triaged):

- `tests/runtime/chat-storage.test.ts`, `tests/quiz/runtime.test.ts` — fail on Node 24 only (it ships `navigator.locks`; the tests assume the fallback). Pass on Node 22.
- `tests/utils/course-thumbnail-cache.test.ts` — an ordering race in upstream's own test.
- `tests/api/export-video-render-mixed-pool.test.ts` — needs `npm ci` inside `render-service/`.

## 3. UX review (target 8.5 / 10)

An independent reviewer scores screenshots at 1440 / 1024 / 768 / 390 / 360 against a fixed rubric (brief: `.alostad-local/reviews/ux-review-brief.md` in the main checkout).

| Round | Score | Notes |
|---|---|---|
| 1 | 6.4 | 14 blocking issues |
| 2 | 7.8 | 11 blocking issues (responsiveness 7.0 was the cap) |
| 3 | **not run** | fixes below were made after round 2 and have not been re-scored |

Round-2 blocking issues and where they stand:

| # | Issue | Status |
|---|---|---|
| 1 | Phone: sticky Create floated over the methods bar with no backing | Fixed, checked in screenshots (full-width bar, backing only while floating, one example on short phones) |
| 2 | Phone: disabled-reason hint clipped under the button; "muddy brown" disabled Create | Fixed, checked (hint above the button; disabled is muted indigo) |
| 3 | Phone: methods header wrapped / jumped when the count badge appeared | Fixed, checked at 360 and 390 (badge rides the button corner) |
| 4 | Phone: ragged composer chip rows | Fixed, checked (two even rows) |
| 5 | Phone classroom: scenes looked soft | At 390 it was a capture artefact (scale already 1). At 360 it was real (scale 0.96): floor lowered to 320px and widget scenes lose side padding. **Not re-measured after the change** |
| 6 | Podcast: two transports stacked | Fixed in code: the podcast page hides its own prev/play/next inside any parent frame. Seen once at 360, not reviewed at 1440 |
| 7 | Phone classroom dock: 31px transport pill, unlabelled icons | **Not done**. Open question: the phone player has no text input outside fullscreen, so a visible «اسأل المعلّم» label needs a composer first |
| 8 | Workspace classroom at 1440: small slide beside an open rail | Rail now folds while a lesson is on screen (nothing stored; a hand-reopened rail stays open). Seen at 1440; slide scaling itself untouched; 1280 not checked |
| 9 | Classroom side panels: 10–11px notes and titles | **Not done** (target: 13px body, 12px meta) |
| 10 | "My lessons" card: truncated title, tiny menu, bare page | Fixed: two-line clamp, full-width cards under 480px, 44px menu, «درس نموذجي» chip, guidance line, «درس جديد». Seen at 360; 1440 final layout not re-shot |
| 11 | Tour: methods step unverified, card covered neighbours, small text | Card text 14px, Create step's card aligns to the button's top, shot script fixed (it clicked once too often). The methods step at 1440 still needs one screenshot |

Minor items done: one "most used" badge only and off the preview; no duplicate "+" on library cards; «تخطّي الجولة»; «مجسّم ثلاثي الأبعاد (3D)» matches the tile; methods bar as wide as the composer; storage units «ميغابايت / غيغابايت»; upload limit said once; «رجوع» on both workspace pages on phones; drawer label 13px; 3D model labels no longer touch.

Minor items open: desktop classroom exit is still a "minimise" icon; download button unlabelled; PBL/settings copy still spells «ميجابايت».

**Next round:** finish 7 and 9 and the exit icon, re-shoot everything (`ux-shots.sh`), then run review round 3. Pass mark stays 8.5.

## 4. Before production

`main` auto-deploys to Coolify, so merging this branch is a deploy. Do these first:

1. **Back up the production database.** Upstream storage migrations from 1.3 onward are one-way.
2. **Set two env vars** in Coolify (they are missing today): `NEXT_PUBLIC_WORKBENCH_ENABLED=true` (build time) and `OPENMAIC_AGENT_RUNTIME_ENABLED=true` (runtime). Without them `/` stays the full-page classic home — still working, with the methods bar, but no rail / My lessons / knowledge base. Note: the shell's agent chat spends provider credit.
3. **Rotate the Fish Audio key.** A real key is committed in `lesson-generation-redesign-with-motion-graphics.md` on `main` (already public on GitHub). Rotate it at Fish Audio and remove it from the file.
4. `MODEL_FALLBACK` was removed upstream; drop it from the environment if set.
5. Run `pnpm build` once (not yet done on this branch) and one real generation with two or three methods picked.

## 5. Running it locally (no Docker, no credit spent)

The project folder is on a slow SMB share, so installs and builds must happen on the local disk (which is nearly full: ~8 GB free).

```bash
# 1. a worktree on the local disk
git worktree prune
git worktree add ~/alostad-wt merge/upstream-v1.5
cd ~/alostad-wt && pnpm install        # postinstall builds the packages

# 2. a throwaway Postgres (Homebrew postgresql@14)
initdb -D ~/alostad-pg -U openmaic
pg_ctl -D ~/alostad-pg -o "-p 54329 -c listen_addresses=127.0.0.1 -c unix_socket_directories=''" start
psql -h 127.0.0.1 -p 54329 -U openmaic -d postgres -c "create database openmaic"

# 3. the dev server (placeholder keys: the config refuses to boot with any unset)
DATABASE_URL=postgres://openmaic@127.0.0.1:54329/openmaic \
OPENROUTER_API_KEY=placeholder OPENAI_API_KEY=placeholder FISH_API_KEY=placeholder \
FISH_VOICE_ID=placeholder TAVILY_API_KEY=placeholder \
NEXT_PUBLIC_WORKBENCH_ENABLED=true OPENMAIC_AGENT_RUNTIME_ENABLED=true \
npx next dev -p 3210
```

Helpers saved in the main checkout under `.alostad-local/` (untracked, paths inside them point at the old temporary folder and need adjusting):

- `dev.sh`, `reset-db.sh` — the server and a database reset.
- `tools/shot.mjs` — headless Playwright screenshots with clicks/taps (`node shot.mjs <url> <out.png> <w> <h> [--full] [--wait=ms] [--ls=key=value] [--do='click:sel;;tap:sel;;type:sel=>text;;wait:ms;;eval:js;;shot:path']`). Copy it into the worktree root so it finds Playwright.
- `tools/ux-shots.sh <out-dir>` — the standard screenshot set for a review round.
- `tools/i18n_add.py <worktree> <patch.json>` — merges `{ "ar": {...}, "en": {...} }` into every locale file.
- `reviews/ux-review-brief.md` — the reviewer's rubric.

Suppress the first-run tour in screenshots with `--ls=openmaic:workspace:onboarding={"home":1,"pane":1,"edit":1}`.

## 6. Other notes

- `Animation-prompts/index.html` in the main checkout has its Arabic corrupted to `?` (encoding damage in the source file).
- "Arena" and "Discover" in upstream's screenshots exist only on their hosted site, not in the open-source code.
- The curriculum flow caps a lesson at `max(8, methods × 2 + 2)` scenes so every method has a teaching slide before it.
- The game *teaching style* was removed from learner options (the game *method* replaces it); a stored `game` style reads as `interactive`.
- Hiding the podcast page's own controls applies inside any parent frame, so it also applies in the editor and the exported player.

## 7. Ideas for later

Methods that need extra services before they can join the library: flip book / 3D book, educational song (music generation), comic strip (image generation), short explainer video (video generation), tutor persona chat. Also worth doing: a "surprise me" pick that chooses methods from the topic, per-method regeneration of one scene, and a public gallery of sample lessons per subject.
