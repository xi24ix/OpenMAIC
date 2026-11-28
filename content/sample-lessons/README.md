# Sample lessons

Hand-authored Arabic lessons that every new library is seeded with ("My lessons").
One folder per lesson:

```
content/sample-lessons/<slug>/
  lesson.mjs        the definition (this file's format)
  <page>.html       one self-contained page per interactive widget
```

The build writes `public/sample-lessons/<slug>/ar.json` (the persisted course
document) and `public/sample-lessons/index.json` (the seed manifest: slug,
title, audience, accent, src; sorted by each definition's `order`, `ohm-law`
first, it is the guide course). Audio
goes to `public/sample-lessons/<slug>/audio/<hash>.mp3`. Never edit `public/`
by hand. The reference lesson is `ohm-law/lesson.mjs`.

## Commands

```sh
pnpm build:packages                                   # once: the podcast renderer comes from packages/@openmaic/generation/dist
node scripts/sample-lessons/synthesize-audio.mjs <slug>   # voice every line that has no mp3 yet (free Fish model; reruns cost nothing)
node scripts/build-sample-lesson.mjs <slug>               # build; no slug = all lessons
```

Run synthesize before build. The build fails if a spoken line has no mp3
(`--allow-silent` skips that check while drafting) or if the lesson has more
scenes than `maxScenes`. `synthesize-audio.mjs --dry-run` only counts the
missing lines. Changing a line's text (or the voice) gives it a new file name,
so rerun synthesize. Keep old mp3s of a lesson that has already shipped:
copies already seeded into libraries still point at them (this is why
`ohm-law/audio/` keeps its four hand-named files).

Keys come from the environment or `.env.local` / `.env` (this checkout's or
the main checkout's): `FISH_API_KEY` (or `TTS_FISH_API_KEY`), `FISH_VOICE_ID`
(the narrator). Never print or commit them.

## lesson.mjs

```js
const lesson = {
  title: 'دورة الماء في الطبيعة',          // course name
  shortTitle: 'دورة الماء',                // manifest title (defaults to title)
  description: 'درس علوم للصف الخامس…',
  audience: 'العلوم · الصف الخامس',         // manifest line under the title
  accent: '#2F80ED',                        // manifest accent (defaults to theme.accents[0])
  maxScenes: 6,                             // build fails above this
  theme: {                                  // optional; omitted keys fall back to Ohm's navy
    background: '#FFFFFF', ink: '#14213D', muted: '#5C6B8A',
    accents: ['#2F80ED', '#27AE60', '#F2994A', '#EB5757'],
    font: 'Cairo', surface: 'rgba(20,33,61,0.05)',
  },
  // voices: { narrator: '<fish voice id>', cohost: '<fish voice id>' },  // optional
  // agents: [...],      // optional classroom agents (see ohm-law: id, name, role, color, avatar, priority, persona)
  build(k) {
    const { p, text, box, canvas, speech, spotlight } = k;
    const [BLUE] = k.theme.accents;
    return [
      k.slide({
        title: 'دورة الماء',
        canvas: canvas('wc-intro', [
          text('t_title', 440, 120, 500, 84, p('دورة الماء', { size: 56, bold: true })),
          box('t_goal', 650, 320, 290, 52, { outline: BLUE, content: p('نتتبّع قطرة الماء', { align: 'center' }) }),
        ]),
        actions: [spotlight('t_title'), speech('أهلًا بكم. درسنا اليوم عن دورة الماء.')],
      }),
      k.interactive({ title: 'محاكاة: التبخّر', page: 'simulation', widgetType: 'simulation',
        actions: [speech('حرّكوا الشمس وراقبوا الماء.'), k.setState({ heat: 3 })] }),
      k.quiz({ title: 'اختبار قصير', questions: [/* see Quiz */], actions: [speech('سؤالان سريعان.')] }),
    ];
  },
};
export default lesson;
```

Other optional fields: `order` (manifest position, ascending: Ohm 1, dna 2,
phishing 3, lunchbox 4; a lesson without one gets 100, ties sort by slug; the
guide `ohm-law` is always first), `stageId` (default `sample-<slug>-ar`), `requirement`,
`languageDirective`. `build` returns the scene list (or `{ scenes }`); scene ids
are `scene-1…` in order.

## Theme

`{ background, ink, muted, accents: [4 colours], font, surface }`. It sets the
slide background, the default text colour and font, `canvas` theme colours
(`[...accents, ink]`) and the default `box` fill (`surface`). A light lesson
sets a light `background`, a dark `ink`, and a `surface` that is a faint dark
tint. Read it back in `build` as `k.theme` (e.g. `k.theme.muted`).

## Kit API (`k`)

Slide elements (canvas is 1000 × 562.5; RTL, so the reading start is the right side):

- `p(html, { size=20, color=ink, bold=false, align='right', ltr=false })` → paragraph HTML (`ltr: true` for formulas and Latin symbols).
- `text(id, left, top, width, height, content)` → text element.
- `box(id, left, top, width, height, { fill=surface, radius=18, outline, content })` → rounded shape, optional outline colour and centred text.
- `canvas(id, elements)` → a slide canvas in the lesson's theme.

Actions (ids are numbered in creation order):

- `speech(text, { cohost=false })` → a narrated line, voiced automatically (`audioId`/`audioUrl` = `/sample-lessons/<slug>/audio/<sha256(voice + text)[:16]>.mp3`). Never name audio files by hand.
- `spotlight(elementId)` → dims the slide around one element.
- `highlight(cssSelector, text)` → `widget_highlight`: the page outlines that element with a caption.
- `setState(object)` → `widget_setState`: the page receives it as its state.

Scenes:

- `slide({ title, canvas, actions })`
- `widget(page, widgetType)` → `{ html, config }` of `<page>.html` (use `config` to derive actions, as Ohm does for the mind map).
- `interactive({ title, page, widgetType, actions })` — `page` is the file name without `.html` (or a `widget(...)` result). `widgetType`: `simulation`, `visualization3d`, `game`, `diagram`, `code`, … as the page's `widget-config` says.
- `podcast({ title?, script })` — see Podcast.
- `quiz({ title, questions, actions })` — see Quiz.

## Widget pages

Each `<page>.html` is one complete, self-contained document:

- `<html lang="ar" dir="rtl">`, Arabic UI text, font stack
  `'Cairo','Tajawal','Noto Kufi Arabic','Segoe UI',Tahoma,system-ui,sans-serif`.
- Responsive from 320 px to 1440 px wide (the classroom gives a responsive page
  its slot's real pixels, phone included): fluid layout, no fixed 1280 px
  canvas, touch targets ≥ 44 px, honour `prefers-reduced-motion`.
- The build adds `<meta name="maic-viewport" content="responsive">` after
  `<head>` if the page lacks it; the page must have a `<head>`.
- No network: inline all CSS, JS, SVG and images (Ohm's pages load nothing
  external; the only URLs in them are SVG namespaces). No CDNs, no web fonts.
- Optional `<script type="application/json" id="widget-config">{"type":"simulation",…}</script>`;
  the build copies it into the scene's `widgetConfig` (its `type` is replaced by `widgetType`).
- The teacher drives the page with `postMessage`; listen for
  `{ type: 'SET_WIDGET_STATE', state }` (from `setState`),
  `{ type: 'HIGHLIGHT_ELEMENT', target, content }` (from `highlight`; `target` is a CSS selector),
  and optionally `ANNOTATE_ELEMENT` / `REVEAL_ELEMENT`. Queue messages that
  arrive before the page is ready (see `ohm-law/simulation.html`, "Classroom protocol").

## Podcast

```js
k.podcast({
  title: 'بودكاست: …',          // scene title (defaults to script.title)
  script: {
    title: 'لماذا يسخن شاحن الهاتف؟',
    hosts: { teacher: 'الأستاذ', student: 'سارة' },
    dir: 'rtl',
    labels: { show: 'بودكاست الدرس', teacherRole: 'المعلّم', studentRole: 'الطالبة',
      didYouKnow: 'هل تعلم؟', recap: 'خلاصة الحلقة', play: 'تشغيل', pause: 'إيقاف مؤقت',
      next: 'التالي', previous: 'السابق', showAll: 'عرض الحوار كاملًا' },
    turns: [                                  // 4–14 turns
      { speaker: 'student', kind: 'hook', text: '…' },
      { speaker: 'teacher', text: '…' },
      { speaker: 'teacher', kind: 'didYouKnow', text: '…' },
      { speaker: 'teacher', kind: 'recap', text: '…' },
    ],
    takeaways: ['…', '…'],
  },
});
```

The page is rendered by the same renderer generated podcasts use. Each turn
becomes `setState({ turn: i })` then `speech(text)`: teacher turns in the
narrator's voice, student turns in the co-host's (`{ cohost: true }`, the
`voice: 'cohost'` token generated podcasts carry). `kind` is optional.

## Quiz

```js
k.quiz({
  title: 'اختبار قصير',
  questions: [
    {
      question: 'دائرة جهدها 12 V ومقاومتها 4 Ω. ما شدة التيار؟',
      options: ['3 A', '8 A', '16 A', '48 A'],   // or [{ label, value }]; strings get values A, B, C, D
      answer: ['A'],                              // option values
      analysis: 'التيار = الجهد ÷ المقاومة = 12 ÷ 4 = 3 A.',
      // optional: id (default q1…), type ('single' | 'multiple', default 'single'), points (default 10)
    },
  ],
  actions: [speech('أربعة أسئلة سريعة للتأكّد من الفهم.')],
});
```

## Voices

Narrator: `voices.narrator`, else `FISH_VOICE_ID`. Co-host: `voices.cohost`,
else `SAMPLE_COHOST_VOICE_ID`, else `default` (Fish's service default voice,
what a deployment without a configured voice list falls back to as the second
advertised Fish voice). The voice id is part of each file's hash, so changing a
voice re-voices the lesson on the next synthesize.

## Seeding

The workspace seeds the guide course (`ohm-law`) and then every other lesson
in `index.json`, once per owner, under ids derived from the owner and the slug
(`lib/workbench/guide-course.ts`). A new lesson in the manifest reaches existing
users on their next load; a deleted one is never re-seeded. Changing a lesson
after it shipped does not update copies already in libraries.
