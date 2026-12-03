/**
 * The lesson standard: the platform's default lesson method (the method of
 * the hand-built «قانون أوم» lesson), as each stage reads it. These tests pin
 * the rules themselves; `generation-steps/lesson-standard-prompts.test.ts`
 * pins that the assembled prompts carry them.
 */
import { describe, expect, it } from 'vitest';

import {
  GENUI_RESPONSIVE_META_TAG,
  isResponsiveGenUiPage,
} from '@/lib/interactive/logical-viewport';
import { ensureEngagementRhythm } from '@/lib/server/generation/run/lesson-mix';
import { methodWidgetOutline, withMethodBrief } from '@/lib/server/lesson-methods';
import {
  LESSON_STANDARD_SCENES,
  lessonStandardOutlineDirective,
  lessonStandardSceneTarget,
  lessonStandardWidgetBrief,
  withLessonStandard,
  withLessonStandardDesign,
  withLessonStandardNarration,
} from '@/lib/server/lesson-standard';
import type { SceneOutline } from '@/lib/types/generation';

function outlineOf(
  id: string,
  type: SceneOutline['type'],
  overrides: Partial<SceneOutline> = {},
): SceneOutline {
  return {
    id,
    type,
    title: `Scene ${id}`,
    description: 'd',
    keyPoints: ['k'],
    order: 0,
    ...overrides,
  };
}

describe('default scene budget', () => {
  it('is a compact 5-7 scene lesson', () => {
    expect(LESSON_STANDARD_SCENES).toEqual({ min: 5, max: 7 });
    expect(lessonStandardSceneTarget(undefined, 30)).toMatch(
      /^Plan 5 scenes in total by default, up to 7/,
    );
    expect(lessonStandardOutlineDirective()).toContain('a lesson is 5 scenes by default, up to 7');
  });

  it('plans a small budget as it is, and treats a large one as a ceiling', () => {
    expect(lessonStandardSceneTarget(3, 30)).toBe('Plan about 3 scenes in total (never more).');
    expect(lessonStandardSceneTarget(7, 30)).toBe('Plan about 7 scenes in total (never more).');
    // The curriculum picker's usual ceiling of 8 no longer asks for 8 scenes.
    const ceiling = lessonStandardSceneTarget(8, 30);
    expect(ceiling).toMatch(/^Plan 5 scenes in total by default, up to 7/);
    expect(ceiling).toContain('never more than 8');
    // The schema's hard cap still bounds the ceiling.
    expect(lessonStandardSceneTarget(50, 30)).toContain('never more than 30');
  });
});

describe('the arc', () => {
  it('asks for hook, teach, do, recap and a quiz with explanations', () => {
    const directive = lessonStandardOutlineDirective();
    for (const part of ['HOOK', 'TEACH', 'DO', 'RECAP', 'CHECK']) expect(directive).toContain(part);
    expect(directive).toContain('never place two interactive scenes back to back');
    expect(directive).toContain('each with an explanation of its answer');
  });

  it('keeps the slide that introduces an interactive scene (teach, then do)', () => {
    // hook → teaching slide → interactive → teaching slide → quiz
    const outlines = [
      outlineOf('hook', 'slide'),
      outlineOf('teach', 'slide'),
      outlineOf('do', 'interactive', { widgetType: 'simulation', widgetOutline: { concept: 'c' } }),
      outlineOf('teach2', 'slide'),
      outlineOf('check', 'quiz'),
    ];
    expect(ensureEngagementRhythm(outlines)).toEqual(outlines);
  });

  it('still breaks a run of plain slides', () => {
    const outlines = [outlineOf('a', 'slide'), outlineOf('b', 'slide'), outlineOf('c', 'quiz')];
    expect(ensureEngagementRhythm(outlines)[1]!.type).toBe('interactive');
  });
});

describe('theme', () => {
  it('is chosen from the audience and subject, never dark by default', () => {
    const directive = lessonStandardOutlineDirective();
    expect(directive).toContain('dark is never the default');
    expect(directive).toContain('School science and mathematics: a clean light "lab"');
    expect(directive).toContain('Young children: bright and playful');
    expect(directive).toContain('Parents and the general public: warm and light');
    expect(directive).toMatch(/Dark \(background "dark"\) only where the subject itself suits it/);
  });

  it('rides the course design directive into every scene, palette shared', () => {
    const design = withLessonStandardDesign('- Palette (use ONLY these hexes): #f7fafc, #2f80ed');
    expect(design.startsWith('- Palette (use ONLY these hexes): #f7fafc, #2f80ed')).toBe(true);
    expect(design).toContain('never switch to a dark theme the directive did not choose');
    expect(design).toContain('dark is never the default');
    // Without an outline directive the theme rules still arrive.
    expect(withLessonStandardDesign(undefined)).toContain('a clean light "lab"');
  });
});

describe('widget contract', () => {
  it('makes every operated page responsive, with one task and immediate feedback', () => {
    for (const widgetType of ['simulation', 'game', 'diagram', 'visualization3d', 'code']) {
      const brief = lessonStandardWidgetBrief(widgetType).join('\n');
      expect(brief).toContain(GENUI_RESPONSIVE_META_TAG);
      expect(isResponsiveGenUiPage(brief)).toBe(true);
      expect(brief).toContain('320px');
      expect(brief).toContain('1440px');
      expect(brief).toContain('no horizontal scrolling');
      expect(brief).toContain('at least 44×44px');
      expect(brief).toContain('ONE clear task');
      expect(brief).toContain('immediate, specific feedback');
      expect(brief).toContain("'Cairo'");
      expect(brief).toContain('dir="rtl"');
      expect(brief).toContain('written in the teaching language');
    }
  });

  it('keeps the controls and the main visual both visible, stacking on small frames', () => {
    const brief = lessonStandardWidgetBrief('simulation').join('\n');
    for (const frame of ['375×520', '375×667', '700×500']) expect(brief).toContain(frame);
    expect(brief).toContain('fully visible and never overlap');
    expect(brief).toContain('stack them in one column and let the page scroll vertically');
    expect(brief).toContain('never cap the controls with a viewport-height max-height');
    expect(brief).toContain('Never float controls over the visual');
  });

  it('leaves the palette and copy rules to the design directive the same prompt carries', () => {
    const brief = lessonStandardWidgetBrief('game').join('\n');
    expect(brief).not.toContain('Western digits');
    const design = withLessonStandardDesign(undefined);
    expect(design).toContain('Western digits');
    expect(design).toContain('No brand');
    expect(design).toContain('Keep the palette and background mode above');
  });

  it('leaves the fixed motion outro scaled: palette only', () => {
    const brief = lessonStandardWidgetBrief('animation-explainer');
    expect(brief).toHaveLength(1);
    expect(brief[0]).toContain('palette');
    expect(brief.join('\n')).not.toContain('maic-viewport');
  });

  it('reaches every interactive scene, with or without a picked method', () => {
    const plain = withLessonStandard(
      outlineOf('w', 'interactive', { widgetType: 'game', widgetOutline: { gameType: 'quiz' } }),
    );
    expect(plain.widgetOutline?.lessonStandardRequirements).toEqual(
      lessonStandardWidgetBrief('game'),
    );
    expect(plain.widgetOutline?.gameType).toBe('quiz');

    const method = withLessonStandard(
      withMethodBrief(
        outlineOf('m', 'interactive', {
          widgetType: 'simulation',
          widgetOutline: methodWidgetOutline('simulation', 'Ohm'),
        }),
      ),
    );
    expect(method.widgetOutline?.teachingMethodRequirements).toBeDefined();
    expect(method.widgetOutline?.lessonStandardRequirements).toEqual(
      lessonStandardWidgetBrief('simulation'),
    );
  });

  it('leaves slides, quizzes, podcast scripts and exploded intro phases alone', () => {
    const slide = outlineOf('s', 'slide');
    const quiz = outlineOf('q', 'quiz');
    const podcast = outlineOf('p', 'interactive', { widgetType: 'podcast', widgetOutline: {} });
    const phase = outlineOf('x', 'interactive', {
      widgetType: 'animation-explainer',
      widgetOutline: { startPhase: 'p1' },
    });
    for (const outline of [slide, quiz, podcast, phase]) {
      expect(withLessonStandard(outline)).toBe(outline);
    }
  });
});

describe('numbers and formulas', () => {
  it('keeps digits and notation on screen and says them in words aloud, at every stage', () => {
    for (const onScreen of [lessonStandardOutlineDirective(), withLessonStandardDesign(undefined)]) {
      expect(onScreen).toContain('On-screen text uses Western digits');
      expect(onScreen).toContain('formulas keep their standard notation');
      expect(onScreen).toContain('Spoken narration instead says every number, unit and formula in words');
    }
    const narration = withLessonStandardNarration('Keep F = m × a as written; use digits.');
    expect(narration).toContain('whatever the directive above says about them');
    expect(narration).not.toContain('say numbers as words');
  });
});

describe('narration', () => {
  it('appends the spoken-style rules to the course language directive', () => {
    const narration = withLessonStandardNarration('Teach in Arabic.');
    expect(narration.startsWith('Teach in Arabic.')).toBe(true);
    expect(narration).toContain('Modern Standard Arabic');
    expect(narration).toContain('one or two sentences');
    expect(narration).toContain('Digits and formula notation are for on-screen text only');
    expect(narration).toContain('Speech says every number, unit, symbol and formula in words');
    expect(narration).toContain('tell the learner exactly what to do on screen');
    expect(withLessonStandardNarration(undefined)).toMatch(/^Narration standard:/);
  });
});
