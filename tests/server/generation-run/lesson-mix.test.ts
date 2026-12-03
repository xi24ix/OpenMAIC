import { describe, expect, it } from 'vitest';

import type { SceneOutline } from '@/lib/types/generation';

import { ensureLessonMix, moveExplainersToEnd } from '@/lib/server/generation/run/lesson-mix';

/** A minimal outline of a given type, with the fields the mix reads. */
function outlineOf(
  id: string,
  type: SceneOutline['type'],
  overrides: Partial<SceneOutline> = {},
): SceneOutline {
  return {
    id,
    type,
    title: `Scene ${id}`,
    description: 'أحد مشاهد الدرس',
    keyPoints: ['نقطة', 'أخرى'],
    order: 0,
    ...overrides,
  };
}

/** All-slides outline like the fast sandbox model produced. */
function allSlides(count: number): SceneOutline[] {
  return Array.from({ length: count }, (_, i) => outlineOf(`s${i + 1}`, 'slide'));
}

describe('moveExplainersToEnd', () => {
  it('moves the animation-explainer to the end but keeps the closing quiz last', () => {
    const outlines = [
      outlineOf('s1', 'interactive', { widgetType: 'animation-explainer' }),
      outlineOf('s2', 'slide'),
      outlineOf('s3', 'interactive', { widgetType: 'simulation' }),
      outlineOf('s4', 'quiz'),
    ];
    const result = moveExplainersToEnd(outlines);
    expect(result.map((o) => o.id)).toEqual(['s2', 's3', 's1', 's4']);
    expect(result.map((o) => o.order)).toEqual([0, 1, 2, 3]);
    expect(result[2]!.widgetType).toBe('animation-explainer');
    expect(result[3]!.type).toBe('quiz');
  });

  it('is a no-op without an explainer', () => {
    const outlines = [outlineOf('s1', 'slide'), outlineOf('s2', 'quiz')];
    expect(moveExplainersToEnd(outlines)).toEqual(outlines);
  });
});

describe('ensureLessonMix', () => {
  it('converts a slide of an all-slide outline into one interactive scene and one quiz', () => {
    const result = ensureLessonMix(allSlides(6));
    const types = result.map((o) => o.type);
    expect(types.filter((t) => t === 'interactive')).toHaveLength(1);
    expect(types.filter((t) => t === 'quiz')).toHaveLength(1);
    // The converted scenes keep their source teaching content...
    const interactive = result.find((o) => o.type === 'interactive')!;
    expect(interactive.title).toBe('Scene s2');
    expect(interactive.widgetType).toBe('diagram');
    expect(interactive.widgetOutline?.diagramType).toBe('mindmap');
    const quiz = result.find((o) => o.type === 'quiz')!;
    // ...and the quiz is derived from teaching content near the end.
    expect(quiz.id.endsWith('-check')).toBe(true);
    expect(quiz.keyPoints.length).toBeGreaterThan(0);
    expect(quiz.quizConfig?.questionTypes).toEqual(['single', 'multiple']);
  });

  it('leaves a mix that already has an interactive and a quiz unchanged', () => {
    const original = [outlineOf('s1', 'slide'), outlineOf('s2', 'interactive'), outlineOf('s3', 'quiz'), outlineOf('s4', 'slide')];
    const result = ensureLessonMix(original);
    expect(result.map((o) => o.type)).toEqual(original.map((o) => o.type));
    expect(result.map((o) => o.id)).toEqual(original.map((o) => o.id));
  });

  it('converts only what is missing (interactive present, quiz absent)', () => {
    const original = [outlineOf('s1', 'slide'), outlineOf('s2', 'interactive'), outlineOf('s3', 'slide'), outlineOf('s4', 'slide')];
    const result = ensureLessonMix(original);
    expect(result.filter((o) => o.type === 'interactive')).toHaveLength(1);
    expect(result.filter((o) => o.type === 'quiz')).toHaveLength(1);
  });

  it('appends the quiz as the last scene when the scene budget allows it', () => {
    const result = ensureLessonMix(allSlides(6), 8);
    expect(result).toHaveLength(7); // one interactive converted + one quiz appended
    const types = result.map((o) => o.type);
    expect(types[0]).toBe('slide');
    // The closing quiz is the lesson's last scene, after the closing summary.
    expect(types[types.length - 1]).toBe('quiz');
    expect(types[types.length - 2]).toBe('slide');
    expect(result.at(-1)!.id).toBe('s6-check');
  });

  it('appends the missing quiz last without a budget too', () => {
    const original = [
      outlineOf('s1', 'slide'),
      outlineOf('s2', 'slide'),
      outlineOf('s3', 'interactive'),
      outlineOf('s4', 'interactive', { widgetType: 'diagram' }),
    ];
    const result = ensureLessonMix(original);
    expect(result).toHaveLength(5);
    expect(result.at(-1)!.type).toBe('quiz');
    expect(result.slice(0, 4).map((o) => o.id)).toEqual(['s1', 's2', 's3', 's4']);
  });

  it('converts instead of inserting when the run is already at its scene budget', () => {
    const result = ensureLessonMix(allSlides(6), 6);
    expect(result).toHaveLength(6);
    // The interactive goes to teaching middle; the latest slide becomes the
    // quiz, which closes the lesson.
    expect(result[1]!.type).toBe('interactive');
    expect(result[5]!.type).toBe('quiz');
    expect(result.filter((o) => o.type === 'quiz')).toHaveLength(1);
  });

  it('skips the explosion phases and the cover: the intro stays whole', () => {
    const intro = (id: string, startPhase: boolean): SceneOutline =>
      outlineOf(id, 'interactive', {
        widgetType: 'animation-explainer',
        widgetOutline: {
          concept: 'the hook',
          keyBeats: ['beat'],
          mood: 'curious',
          ...(startPhase ? { startPhase: 'p0' as const } : {}),
        },
      });
    const outlines = [intro('s1', true), outlineOf('s2', 'slide'), outlineOf('s3', 'slide'), outlineOf('s4', 'slide'), outlineOf('s5', 'slide')];
    const result = ensureLessonMix(outlines, 8);    expect(result[0]!.type).toBe('interactive');
    expect(result[0]!.widgetType).toBe('animation-explainer');
    expect(result.filter((o) => o.type === 'quiz')).toHaveLength(1);
  });

  it('mixes a three-scene outline: the quiz inserts, keeping every scene under the budget', () => {
    const original = allSlides(3);
    const result = ensureLessonMix(original, 8);
    expect(result.map((o) => o.type)).toEqual(['slide', 'interactive', 'slide', 'quiz']);
  });

  it('leaves a two-scene outline alone', () => {
    const original = allSlides(2);
    const result = ensureLessonMix(original, 8);
    expect(result.map((o) => o.type)).toEqual(['slide', 'slide']);
  });

  it('does not convert the lone convertible slide when only a quiz is missing at budget', () => {
    // 4 scenes at an 8 budget with the mix present except the quiz: insert.
    const original = [outlineOf('s1', 'slide'), outlineOf('s2', 'slide'), outlineOf('s3', 'interactive'), outlineOf('s4', 'slide')];
    const result = ensureLessonMix(original, 8);
    expect(result).toHaveLength(5);
    expect(result.filter((o) => o.type === 'quiz')).toHaveLength(1);
  });

  it('renumbers order after inserting', () => {
    const result = ensureLessonMix(allSlides(5), 8);
    expect(result.map((o) => o.order)).toEqual(result.map((_, i) => i));
  });

  it('is idempotent: a mixed outline runs through unchanged', () => {
    const first = ensureLessonMix(allSlides(6), 8);
    const second = ensureLessonMix(first, 8);
    expect(second.map((o) => o.id)).toEqual(first.map((o) => o.id));
    expect(second.map((o) => o.type)).toEqual(first.map((o) => o.type));
  });
});
