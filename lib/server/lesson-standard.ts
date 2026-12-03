/**
 * The lesson standard: the way every Alostad lesson is built, whatever the
 * teacher picked. It is the method of the hand-built showcase lesson
 * («قانون أوم», `scripts/build-sample-lesson.mjs`), written down once so each
 * generation stage reads the same rules:
 *
 *  - the outline stage plans the ARC (hook → teach → do → recap → check), the
 *    compact SCENE BUDGET and the THEME (recorded as the outline's design
 *    directive, which the stage stores and every later scene reuses);
 *  - the content stage builds slides and widget pages under the same THEME
 *    and COPY rules ({@link withLessonStandardDesign});
 *  - the widget writer builds every learner-operated page to the WIDGET
 *    contract: responsive, one task with immediate feedback, the lesson's
 *    palette ({@link withLessonStandard});
 *  - the actions stage writes NARRATION to the spoken-style rules
 *    ({@link withLessonStandardNarration}).
 *
 * The lesson methods (`lesson-methods.ts`) are optional extras on top: a
 * picked method adds its own scene and quality bar; the standard applies with
 * or without picks. Everything is applied at prompt time and never stored, so
 * an improvement reaches the next run without touching committed outlines.
 *
 * Dependency-free on purpose (like `lesson-methods.ts`): the engine, the
 * steps and the tests import it without the run's services. Vendor neutral:
 * nothing here names a model or provider.
 */
import {
  GENUI_RESPONSIVE_META_TAG,
  GENUI_RESPONSIVE_MIN_WIDTH,
} from '@/lib/interactive/logical-viewport';
import type { SceneOutline } from '@/lib/types/generation';

type WidgetOutline = NonNullable<SceneOutline['widgetOutline']>;

/** The size of a standard lesson, in scenes, when nobody asked for another. */
export const LESSON_STANDARD_SCENES = { min: 5, max: 7 } as const;

/** The widest layout a responsive widget page is designed up to. */
export const LESSON_STANDARD_MAX_WIDTH = 1440;

/** How the palette is chosen: from the audience and the subject, never dark by default. */
const THEME_RULES: readonly string[] = [
  'Choose the palette and background from the audience and the subject; dark is never the default. Apply in order: first a topic-specific mood (the dark rule below), then the audience or subject default.',
  'Dark (background "dark") only where the subject itself suits it: space and astronomy, night, cybersecurity, cinema. This topic mood wins over the subject default (a school astronomy lesson is dark).',
  'Young children: bright and playful — background "paper", saturated friendly colours, motion "playful".',
  'School science and mathematics: a clean light "lab" — background "light", white or pale surfaces, one distinct accent per key quantity, motion "calm".',
  'Parents and the general public: warm and light — background "paper", soft warm accents, motion "calm".',
  'Slides and interactive pages of one lesson share this one palette and background.',
];

/** Visible-copy rules shared by slides and widget pages. */
const COPY_RULES: readonly string[] = [
  'On-screen text uses Western digits (0-9) with unit names in the teaching language (3 أمبير, 12 فولت), and formulas keep their standard notation (V = I × R), wrapped in dir="ltr" on right-to-left pages. Spoken narration instead says every number, unit and formula in words.',
  'No brand, product or company names in visible copy; describe the thing instead ("a phone charger", not a brand).',
];

/** How every speech line is written. */
const NARRATION_RULES: readonly string[] = [
  'Every speech line is short: one or two sentences, written to be heard, in a warm classroom tone that addresses the learners directly.',
  'For an Arabic course use Modern Standard Arabic with a classroom voice (فكّروا، لاحظوا، جرّبوا) — never colloquial dialect and never stiff textbook prose.',
  'Digits and formula notation are for on-screen text only, whatever the directive above says about them. Speech says every number, unit, symbol and formula in words in the teaching language: «اثنا عشر فولت», «فرق الجهد يساوي التيار مضروبًا في المقاومة» — never "12 V" or "V = I × R".',
  'On an interactive scene, tell the learner exactly what to do on screen (what to move, tap or try) and what to watch for; give the challenge in one sentence.',
  'On a quiz, invite the learner to answer and say that each answer comes with a short explanation.',
];

/**
 * The outline block: the arc, the size and the theme. Rendered into the
 * outline prompt's teacher context, which every outline template carries.
 */
export function lessonStandardOutlineDirective(): string {
  const { min, max } = LESSON_STANDARD_SCENES;
  return [
    '## Lesson Standard (the platform’s default lesson method — every lesson follows it)',
    '',
    'Plan the lesson in this arc, unless the teacher’s request or another directive asks for something else:',
    '1. HOOK — scene 1 is a slide that opens with ONE question from the learner’s own world about the lesson’s central idea, plus the 2-3 goals of the lesson.',
    '2. TEACH — a short teaching slide gives the one idea the next scene needs (one idea, one dominant visual).',
    '3. DO — an interactive scene with ONE clear task and immediate feedback (reach a target value, predict then check, sort, build), never a passive animation. Every interactive scene directly follows the teaching slide that introduces it; never place two interactive scenes back to back without a reason.',
    '4. Repeat TEACH → DO once more only when the subject needs a second idea.',
    '5. RECAP — a mind map (interactive, widgetType "diagram", diagramType "mindmap") or a summary slide that gathers the whole lesson.',
    '6. CHECK — the closing quiz: 3-4 short questions, each with an explanation of its answer. It is always the LAST scene: no summary or outro after it (the recap comes before it).',
    '',
    `Size: a lesson is ${min} scenes by default, up to ${max} when picked lesson methods need the room (their Lesson Methods plan sets the exact count) or the teacher asked for a longer lesson. Do not pad.`,
    'The platform adds a cover before scene 1 by itself: do not plan a cover or title slide; scene 1 is the hook.',
    'The hook and the teaching slide that introduces the first interactive scene may sit back to back: that pair is the only exception to the rule against two slides in a row.',
    '',
    'Theme — the `designDirective` you return is the lesson’s one visual identity:',
    ...THEME_RULES.map((rule) => `- ${rule}`),
    '',
    'Copy:',
    ...COPY_RULES.map((rule) => `- ${rule}`),
  ].join('\n');
}

/**
 * The outline prompt's Scene Count line. Without a caller budget the standard
 * size; a small budget (a test run) is planned as it is; a larger budget is a
 * ceiling, not a target — the standard size still applies within it.
 */
export function lessonStandardSceneTarget(maxScenes: number | undefined, hardCap: number): string {
  const { min, max } = LESSON_STANDARD_SCENES;
  if (!maxScenes) {
    return `Plan ${min} scenes in total by default, up to ${max} only when picked lesson methods need the room (their Lesson Methods plan sets the exact count) or the teacher asked for a longer lesson: short enough that a learner stays curious to the end. Do not pad.`;
  }
  const cap = Math.min(maxScenes, hardCap);
  if (cap <= max) return `Plan about ${cap} scenes in total (never more).`;
  return `Plan ${min} scenes in total by default, up to ${max} when picked lesson methods need the room, more only when the teacher asked for a longer lesson or another directive requires it; never more than ${cap}.`;
}

/**
 * The design directive as slides and widget pages read it: the outline's
 * directive followed by the standard's theme and copy rules. The theme rules
 * matter most when the outline produced no palette; with one, they keep the
 * scene from drifting to a theme the directive did not choose.
 */
export function withLessonStandardDesign(designDirective: string | undefined): string {
  const base = designDirective?.trim();
  return [
    ...(base ? [base, ''] : []),
    'Lesson standard (every scene of this lesson):',
    '- Keep the palette and background mode above for every slide and interactive page; never switch to a dark theme the directive did not choose.',
    '- When no palette is given above:',
    ...THEME_RULES.map((rule) => `  - ${rule}`),
    ...COPY_RULES.map((rule) => `- ${rule}`),
  ].join('\n');
}

/**
 * The language directive as the actions stage reads it: the course's own
 * directive followed by the narration rules. Every actions template renders
 * the language directive, so the rules reach slides, quizzes and widgets.
 */
export function withLessonStandardNarration(languageDirective: string | undefined): string {
  const base = languageDirective?.trim();
  return [
    ...(base ? [base, ''] : []),
    'Narration standard:',
    ...NARRATION_RULES.map((rule) => `- ${rule}`),
  ].join('\n');
}

/**
 * The widget pages the learner operates: these get the full contract.
 * The animation-explainer is a fixed motion composition: it keeps the scaled
 * stage and only takes the palette rule. (The podcast page is rendered from a
 * script by a fixed renderer that already declares itself responsive; it
 * takes nothing, see {@link withLessonStandard}.)
 */
const OPERATED_WIDGETS = new Set<string>([
  'simulation',
  'game',
  'diagram',
  'visualization3d',
  'code',
  'procedural-skill',
]);

/** The responsive contract, the first requirement of every operated page. */
export const LESSON_STANDARD_RESPONSIVE_REQUIREMENT = `Responsive page: put ${GENUI_RESPONSIVE_META_TAG} in <head> next to <meta name="viewport" content="width=device-width, initial-scale=1">. The classroom then gives the page its real slot size, from a ${GENUI_RESPONSIVE_MIN_WIDTH}px phone to a ${LESSON_STANDARD_MAX_WIDTH}px desktop, instead of scaling a fixed 1280×720 canvas — so the layout must work at every size: fluid widths, flex or grid that wraps, no fixed page width or height, no horizontal scrolling. Size canvas, SVG and 3D surfaces from their container. The controls and the main visual are both fully visible and never overlap — check 375×520, 375×667 and a 700×500 classroom frame: below about 760px wide or 560px tall, stack them in one column and let the page scroll vertically; side by side only when both fit. Never float controls over the visual (absolute, fixed or overlay panels) and never cap the controls with a viewport-height max-height and an inner scroll; give the visual a bounded height instead (for example clamp(220px, 50vh, 480px)).`;

/**
 * The widget contract of the lesson standard for one widget type. Operated
 * pages do not repeat the palette and copy rules: the same prompt carries
 * them in the design directive ({@link withLessonStandardDesign}).
 */
export function lessonStandardWidgetBrief(widgetType: string | undefined): string[] {
  const palette =
    'Use the course design directive’s palette and background mode, the same as the lesson’s slides; do not switch to a dark theme the directive did not choose.';
  if (!widgetType || !OPERATED_WIDGETS.has(widgetType)) return [palette];
  return [
    LESSON_STANDARD_RESPONSIVE_REQUIREMENT,
    'Touch first: touch targets at least 44×44px, body text at least 16px, pointer events so touch and mouse both work.',
    'ONE clear task: open with a one-line challenge that says what to do and what success looks like; every learner action gets immediate, specific feedback, and reaching the goal shows a clear success state. Controls serve that task; never a passive animation the learner only watches.',
    'Self-contained: one HTML file with its styles and scripts inline (only the libraries the prompt allows). For a right-to-left (Arabic) course: lang="ar" dir="rtl" on <html>, the font stack \'Cairo\', \'Tajawal\', \'Noto Kufi Arabic\', system-ui, sans-serif, logical CSS properties (margin-inline, padding-inline, inset-inline), mirrored directional controls, and every number, unit, formula and Latin term wrapped in an element with dir="ltr".',
    'Never animate Arabic text letter by letter and never apply letter-spacing to it: letters must stay joined. Animate whole words or lines.',
    'Every visible label, button and message is written in the teaching language.',
  ];
}

/**
 * The outline as the widget writer reads it: every interactive scene gains
 * the standard's widget contract as `lessonStandardRequirements`, which rides
 * the open widget outline into every widget prompt as additional design
 * requirements (`formatAdditionalWidgetRequirements`), next to a picked
 * method's own brief. Not stored. Other scenes, and the legacy exploded intro
 * phases (playback slices of one shared page), are returned unchanged.
 */
export function withLessonStandard(outline: SceneOutline): SceneOutline {
  if (outline.type !== 'interactive' || outline.widgetOutline?.startPhase) return outline;
  // The podcast model writes a script, not a page: no page contract applies.
  if (outline.widgetType === 'podcast') return outline;
  const widgetOutline: WidgetOutline = {
    ...(outline.widgetOutline ?? {}),
    lessonStandardRequirements: lessonStandardWidgetBrief(outline.widgetType),
  };
  return { ...outline, widgetOutline };
}
