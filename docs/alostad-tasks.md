# Alostad — task list (resume from here)

Last updated: 2026-11-29. Working branch: `merge/upstream-v1.5` (worktree on the local disk; `main` = what is deployed).
Background and earlier history: `docs/alostad-merge-v1.5-status.md`.

Status keys: `[ ]` not started · `[~]` in progress · `[x]` done · `[!]` blocked / needs the owner.

How the work is run: the main session plans, supervises and judges; implementation goes to Opus 5.5 subagents. Everything is built and checked locally first. Nothing is merged to `main` without the owner saying so.

## Round 4 (started 2026-11-29)

### A. Sample-lesson toolkit and audio
- [x] A1. Make the sample builder generic: one definition per lesson under `content/sample-lessons/<slug>/`, one command builds all of them.
- [x] A2. Narration audio script: synthesize an mp3 for every spoken line that has none (Fish Audio key from `.env.local`; free OpenRouter voice models tried first), cached by text so reruns are free.
- [x] A3. «قانون أوم»: every spoken line and every podcast turn has audio; plays in the classroom.
- [x] A4. All sample lessons are seeded into a new library ("My lessons"), not only Ohm.

### B. Three new sample lessons (each ≤ 6 scenes, full audio, responsive, own visual style)
- [x] B1. High school (biology, grade 11): «الحمض النووي DNA» — light "lab" theme.
- [x] B2. University (cybersecurity): «التصيّد الاحتيالي والهندسة الاجتماعية» — dark terminal theme.
- [x] B3. Mothers: «صندوق الغداء المدرسي المتوازن» — warm light theme.
- [x] B4. Kids lesson «رحلة قطرة الماء» (water-cycle), bright playful theme.

### C. The sample method becomes the platform standard
- [x] C1. Write down the method (lesson arc, scene budget, responsive widget pages, theme by audience, narration on every scene) in one place the pipeline reads.
- [x] C2. Generation prompts / directives follow it by default (outline, widget writer, slide themes not always dark).
- [x] C3. Tests and prompt snapshots updated. No paid generation run.

### D. Important UX fixes left from review round 2
- [x] D1. Phone classroom dock: larger transport control, labelled icons.
- [x] D2. Classroom side panels: 13px body, 12px meta.
- [x] D3. Desktop classroom exit icon; download button label.

### E. Verify and hand over
- [x] E1. Screenshots of each new lesson at 1440 and 390: no overflow, controls reachable.
- [x] E2. Audio plays for a sample of scenes per lesson.
- [x] E3. `tsc`, lint on changed files, i18n key check, related unit tests.
- [x] E4. Commit, push the working branch, update this file + handover + memory.

## Later (not in this round)
- [ ] UX review round 3 to reach 8.5/10 (owner said: later).
- [ ] Repair upstream CI (prettier, lint, golden prompt snapshots, e2e) and re-enable the nine disabled workflows.
- [!] Owner: rotate the Fish Audio key that is public in `lesson-generation-redesign-with-motion-graphics.md`; back up the production DB before the next deploy with migrations.
- [ ] One real paid generation with two or three methods picked (owner's go-ahead needed).

## Log
- 2026-11-29: `main` at `f1b440042` deployed build fix pushed; nine upstream workflows disabled on the fork. Round 4 started.
- 2026-11-29: C done (uncommitted): standard in `lib/server/lesson-standard.ts`, wired into outline, rhythm pass, scene content, widget writer, narration; `@openmaic/generation` 0.3.36. Untested with a real model. Known gap: agent regenerate-scene path does not get the standard.
- 2026-11-29: D done (uncommitted): phone dock 44px + captions, side-panel text 13/12px, labelled exit and download, fullscreen pill overlap fixed. Screenshots were dark-theme only.
- 2026-11-29: A done: kit in `scripts/sample-lessons/`, author guide `content/sample-lessons/README.md`, Ohm has 36 voiced lines (free Fish model), samples seeded from `public/sample-lessons/index.json`. Co-host voice not listened to by a human yet. B agents starting.
- 2026-11-29: B1-B3 authored, voiced and built (dna 25 lines, phishing 30, lunchbox 24). Checked from disk only; classroom check (E1/E2) running. Known: manifest ignores `order`; podcast renderer has no theme option (lessons override CSS); Ohm mindmap can scroll 7px sideways.
- 2026-11-29: E done. In the running app: all four lessons seed into "My lessons" (Ohm first, no duplicates), all 17 new scenes shot at 1440 and 390, audio plays line by line and podcasts advance turn by turn, taps reach the widgets on a phone. Fixed: mind-map side card overflow (≥900px), lunchbox check button below the fold at 1440, Ohm mind-map sideways scroll, manifest order, shared podcast theme helper in the kit. tsc clean, tests/workbench 2157 pass, i18n check passes.

## Open after round 4
- [ ] Phishing quiz: LTR URL options never seen in the real quiz renderer.
- [ ] Autoplay scene 1 → 2 confirmed on DNA only.
- [ ] Podcast co-host voice is Fish's `default` voice; nobody has listened to it. Set `SAMPLE_COHOST_VOICE_ID` (or `voices.cohost` in a lesson) and rerun `node scripts/sample-lessons/synthesize-audio.mjs` if it sounds wrong.
- [ ] Cosmetic: lunchbox shelf second row sits behind the sticky check bar at 390 until scrolled; DNA 3D 5′ label close to the rotate button at 390.
- [ ] Lesson standard is untested with a real model (needs one paid generation); the agent regenerate-scene path does not receive it.
- [ ] Already-seeded copies of Ohm in existing libraries keep the old silent version (seeded copies are not updated).
- [!] The Mac's disk ran out of space twice during this round (Postgres crashed, was restarted). Free space before the next round.
- [x] Merged to `main` on 2026-11-29 (`a4fb05c56`); the owner redeploys in Coolify.
- 2026-11-29: B4 done: kids lesson «رحلة قطرة الماء» (water-cycle), 5 scenes, 17 voiced lines; seen in the app at 1440 and 390; simulation and game played end to end from disk only. Five lessons in the manifest.

## Round 5 (2026-11-29)
- [x] F1. Dev moved to the Kingston SSD: worktree `/Volumes/KINGSTON SSD/alostad-dev/wt`, Postgres `…/pg/data` (port 54329), temp `…/tmp`. Internal caches cleaned (Playwright browser cache needs manual removal: macOS blocks it).
- [x] F2. Astryx skill file installed (`.claude/skills/astryx/`, gitignored); its packages/CLI NOT added — design rules applied in our own stack.
- [x] F3. GitHub links → WhatsApp `https://wa.me/96594999042` (account menu, About dialog); star-count API removed.
- [x] F4. Footer credit «تطوير xi24ix» → `https://zobeidi.com/` (new tab), classic home and shell home.
- [x] F5. Home prompt box rebuilt (one container, auto-growing text, removable tokens, one toolbar row, «المزيد» sheet on narrow boxes, Create inside the box, methods as a token under 768px, specific disabled reason). Screenshots: `…/tmp/promptbox/shots/`.
- [ ] F6. Open: test on a real phone keyboard; tour copy on phones mentions controls now inside «المزيد»; focus does not return to «المزيد» after a picker closes; PDF page picker close button overlaps its title; aurora (non-voxel) composer unchanged.
- [x] Round 5 merged to `main` on 2026-11-29; the owner redeploys in Coolify.

## Round 6 (2026-12-03) — UI/UX leftovers

Committed on `merge/upstream-v1.5` as `84df2595b`. NOT merged to `main` yet (waits for the user's word).

- [x] Prompt box tested on a real iOS Safari keyboard (iPhone 17e simulator, iOS 26.5). Found and fixed: Safari's floating form bar covered the bottom of the box; the toolbar and «أنشئ» now clear it.
- [x] Guided tour on phones: compact copy when controls sit behind «المزيد» (`compactWhen` on tour steps).
- [x] Focus returns to «المزيد» (or the picker's visible trigger) when a picker or the sheet closes.
- [x] PDF page picker: close button no longer overlaps the title.
- [x] Aurora (non-voxel) home uses the same composer: new shared `components/home/home-composer.tsx`.
- [x] English toolbar overflow at 1440: overflowing pickers fold behind More.
- [x] Lunchbox game: single swipeable shelf row on phones, clear of the check bar.
- [x] DNA model: labels keep ≥12px from the view buttons.

Open after round 6:
- `tests/workbench/material-seed-cold.test.ts` fails (4 tests) — it failed before this round too; not investigated.
- e2e specs still look for `home-generate`; the button's test id is now `home-create`. e2e was not run.
- Methods library on iOS Safari: the preview area of each card showed blank in the simulator (not checked whether it is slow loading or broken).
- Tour step 1 card sits on top of the prompt box on phones (readable, cosmetic).
- Not checked: Android Chrome keyboard, the non-embedded Aurora page (workbench off), DNA on a real GPU.
- Still open from before: real paid generation test, co-host voice check, phishing quiz URL options, agent regenerate-scene lacks the standard, existing accounts keep silent Ohm, UX review round 3, CI repair.
