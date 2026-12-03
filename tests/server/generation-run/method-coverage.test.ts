/**
 * The method-coverage guarantee and the method-aware engagement rhythm: what
 * the committed outline looks like once the teacher's picks from the methods
 * library are enforced on whatever the outline model answered.
 */
import { describe, expect, it } from 'vitest';

import {
  LESSON_METHOD_IDS,
  lessonMethodOfScene,
  type LessonMethodId,
} from '@/lib/lesson-methods/catalog';
import { ensureEngagementRhythm } from '@/lib/server/generation/run/lesson-mix';
import { ensureMethodCoverage } from '@/lib/server/generation/run/method-coverage';
import type { SceneOutline } from '@/lib/types/generation';

/** A minimal outline of a given type, with the fields the passes read. */
function outlineOf(
  id: string,
  type: SceneOutline['type'],
  overrides: Partial<SceneOutline> = {},
): SceneOutline {
  return {
    id,
    type,
    title: `Scene ${id}`,
    description: `وصف المشهد ${id}`,
    keyPoints: ['نقطة', 'أخرى'],
    order: 0,
    ...overrides,
  };
}

/** All-slides outline like a fast outline model produces. */
function allSlides(count: number): SceneOutline[] {
  return Array.from({ length: count }, (_, i) => outlineOf(`s${i + 1}`, 'slide'));
}

/** The method each scene realizes, as the classroom badges read it. */
function methodsOf(outlines: readonly SceneOutline[]): (LessonMethodId | undefined)[] {
  return outlines.map((outline) => lessonMethodOfScene(outline));
}

/** How many scenes realize `id`. */
function countOf(outlines: readonly SceneOutline[], id: LessonMethodId): number {
  return methodsOf(outlines).filter((method) => method === id).length;
}

const ALL: LessonMethodId[] = [...LESSON_METHOD_IDS];

describe('ensureMethodCoverage', () => {
  it('leaves the outline unchanged when the teacher picked nothing', () => {
    const outlines = [
      outlineOf('s1', 'slide', { order: 4 }),
      outlineOf('s2', 'interactive', { widgetType: 'game', order: 9 }),
      outlineOf('s3', 'quiz', { order: 2 }),
    ];
    expect(ensureMethodCoverage(outlines, undefined)).toEqual(outlines);
    expect(ensureMethodCoverage(outlines, [])).toEqual(outlines);
    // A selection of unknown ids is no selection.
    expect(ensureMethodCoverage(outlines, ['karaoke'] as never)).toEqual(outlines);
    expect(ensureMethodCoverage([], ['simulation'])).toEqual([]);
  });

  it('gives every picked method exactly one scene of an all-slide outline', () => {
    const outlines = allSlides(8);
    const picked: LessonMethodId[] = ['simulation', 'game', 'podcast'];
    const result = ensureMethodCoverage(outlines, picked);

    expect(result).toHaveLength(8);
    for (const id of picked) expect(countOf(result, id)).toBe(1);
    // Nothing the teacher did not pick appears.
    expect(methodsOf(result).filter(Boolean).sort()).toEqual([...picked].sort());
    // The scenes keep their identity and position.
    expect(result.map((o) => o.id)).toEqual(outlines.map((o) => o.id));
  });

  it('builds the method scene from the slide: widget, tag and teaching content', () => {
    const [, converted] = ensureMethodCoverage(
      [
        outlineOf('s1', 'slide'),
        outlineOf('s2', 'slide', {
          mediaGenerations: [{ type: 'image', prompt: 'p', elementId: 'gen_img_1' }],
          suggestedImageIds: ['img_1'],
        }),
        outlineOf('s3', 'slide'),
      ],
      ['mindmap'],
    );
    expect(converted).toMatchObject({
      id: 's2',
      type: 'interactive',
      widgetType: 'diagram',
      title: 'Scene s2',
      description: 'وصف المشهد s2',
      keyPoints: ['نقطة', 'أخرى'],
      widgetOutline: { lessonMethod: 'mindmap', diagramType: 'mindmap', concept: 'وصف المشهد s2' },
    });
    // A slide's planned media means nothing to a widget page.
    expect(converted!.mediaGenerations).toBeUndefined();
    expect(converted!.suggestedImageIds).toBeUndefined();
  });

  it('tags a scene the model already planned for the method instead of adding another', () => {
    const outlines = [
      outlineOf('s1', 'slide'),
      outlineOf('s2', 'interactive', {
        widgetType: 'simulation',
        widgetOutline: { concept: 'قانون أوم', keyVariables: ['الجهد', 'المقاومة'] },
      }),
      outlineOf('s3', 'slide'),
      outlineOf('s4', 'quiz'),
    ];
    const result = ensureMethodCoverage(outlines, ['simulation']);

    expect(result.map((o) => o.type)).toEqual(['slide', 'interactive', 'slide', 'quiz']);
    expect(result.map((o) => o.id)).toEqual(['s1', 's2', 's3', 's4']);
    expect(countOf(result, 'simulation')).toBe(1);
    // The model's own plan for the widget survives under the tag.
    expect(result[1]!.widgetOutline).toEqual({
      concept: 'قانون أوم',
      keyVariables: ['الجهد', 'المقاومة'],
      lessonMethod: 'simulation',
    });
  });

  it('leaves a domain widget outside the library alone and converts a slide instead', () => {
    const outlines = [
      outlineOf('s1', 'slide'),
      outlineOf('s2', 'interactive', { widgetType: 'code', widgetOutline: { language: 'python' } }),
      outlineOf('s3', 'slide'),
      outlineOf('s4', 'slide'),
    ];
    const result = ensureMethodCoverage(outlines, ['mindmap']);
    // The domain widget (a code lab) is left alone; a slide becomes the map.
    expect(result[1]).toMatchObject({ type: 'interactive', widgetType: 'code' });
    expect(result[1]!.widgetOutline).toEqual({ language: 'python' });
    expect(countOf(result, 'mindmap')).toBe(1);
    expect(result).toHaveLength(4);
  });

  it('retargets a second scene of a covered method to a missing one', () => {
    const outlines = [
      outlineOf('s1', 'slide'),
      outlineOf('s2', 'interactive', {
        widgetType: 'simulation',
        widgetOutline: { concept: 'الأولى', keyVariables: ['س'] },
      }),
      outlineOf('s3', 'slide'),
      outlineOf('s4', 'interactive', {
        widgetType: 'simulation',
        widgetOutline: { concept: 'الثانية', keyVariables: ['ص'] },
      }),
      outlineOf('s5', 'slide'),
      outlineOf('s6', 'quiz'),
    ];
    const result = ensureMethodCoverage(outlines, ['simulation', 'game']);

    expect(methodsOf(result)).toEqual([
      undefined,
      'simulation',
      undefined,
      'game',
      undefined,
      undefined,
    ]);
    // The duplicate became the game; no slide was spent and nothing was added.
    expect(result.map((o) => o.type)).toEqual([
      'slide',
      'interactive',
      'slide',
      'interactive',
      'slide',
      'quiz',
    ]);
    expect(result[3]).toMatchObject({ id: 's4', widgetType: 'game', title: 'Scene s4' });
    // A plan written for the simulation does not carry over to the game.
    expect(result[3]!.widgetOutline).not.toHaveProperty('keyVariables');
    expect(result[3]!.widgetOutline?.lessonMethod).toBe('game');
  });

  it('retargets an interactive scene of a library method nobody picked', () => {
    const outlines = [
      outlineOf('s1', 'slide'),
      outlineOf('s2', 'interactive', {
        widgetType: 'game',
        widgetOutline: { gameType: 'puzzle', playerControls: ['سحب'] },
      }),
      outlineOf('s3', 'slide'),
      outlineOf('s4', 'quiz'),
    ];
    const result = ensureMethodCoverage(outlines, ['model3d']);

    expect(result.map((o) => o.type)).toEqual(['slide', 'interactive', 'slide', 'quiz']);
    expect(result[1]).toMatchObject({ id: 's2', widgetType: 'visualization3d' });
    expect(result[1]!.widgetOutline?.lessonMethod).toBe('model3d');
    expect(result[1]!.widgetOutline).not.toHaveProperty('playerControls');
    expect(countOf(result, 'game')).toBe(0);
    expect(countOf(result, 'model3d')).toBe(1);
  });

  it('never makes an exploded intro beat a method scene', () => {
    const outlines = [
      outlineOf('s1', 'interactive', {
        widgetType: 'simulation',
        widgetOutline: { startPhase: 'p0' },
      }),
      outlineOf('s2', 'slide'),
      outlineOf('s3', 'slide'),
    ];
    const result = ensureMethodCoverage(outlines, ['simulation']);
    expect(result[0]!.widgetOutline).toEqual({ startPhase: 'p0' });
    expect(result[1]).toMatchObject({ type: 'interactive', widgetType: 'simulation' });
    expect(result[1]!.widgetOutline?.lessonMethod).toBe('simulation');
  });

  it('converts slides but never the opening or the closing scene', () => {
    for (const count of [3, 4, 6, 9]) {
      const result = ensureMethodCoverage(allSlides(count), ['simulation']);
      expect(result).toHaveLength(count);
      expect(result[0]!.type).toBe('slide');
      expect(result[count - 1]!.type).toBe('slide');
      expect(countOf(result, 'simulation')).toBe(1);
    }
    // More picks than middle slides: the ends still survive as slides.
    const crowded = ensureMethodCoverage(allSlides(4), ALL);
    expect(crowded[0]).toMatchObject({ id: 's1', type: 'slide' });
    expect(crowded[crowded.length - 1]).toMatchObject({ id: 's4', type: 'slide' });
  });

  it('skips a slide that already carries a widget plan when converting', () => {
    const outlines = [
      outlineOf('s1', 'slide'),
      outlineOf('s2', 'slide', { widgetOutline: { concept: 'خطة' } }),
      outlineOf('s3', 'slide'),
      outlineOf('s4', 'slide'),
    ];
    const result = ensureMethodCoverage(outlines, ['game']);
    expect(result[1]).toEqual({ ...outlines[1], order: 1 });
    expect(result[2]).toMatchObject({ type: 'interactive', widgetType: 'game' });
  });

  it('keeps method scenes apart when it has slides to choose from', () => {
    const result = ensureMethodCoverage(allSlides(7), ['simulation', 'game']);
    const positions = methodsOf(result)
      .map((method, index) => (method ? index : -1))
      .filter((index) => index >= 0);
    expect(positions).toHaveLength(2);
    expect(Math.abs(positions[0]! - positions[1]!)).toBeGreaterThan(1);
  });

  it('adds a scene after a teaching slide rather than converting neighbouring slides', () => {
    // Two middle slides, two picks: converting both would put the two method
    // scenes back to back, so one is converted and one is added after a slide.
    const spaced = ensureMethodCoverage(allSlides(4), ['simulation', 'game']);
    expect(spaced).toHaveLength(5);
    expect(countOf(spaced, 'simulation')).toBe(1);
    expect(countOf(spaced, 'game')).toBe(1);
    const methodAt = methodsOf(spaced).map(Boolean);
    expect(methodAt.some((isMethod, i) => isMethod && methodAt[i + 1])).toBe(false);
    expect(spaced[0]).toMatchObject({ id: 's1', type: 'slide' });
    expect(spaced[4]).toMatchObject({ id: 's4', type: 'slide' });

    // One middle slide, two picks: one converted, one added from the slide before.
    const short = ensureMethodCoverage(allSlides(3), ['simulation', 'game']);
    expect(short).toHaveLength(4);
    expect(short[0]).toMatchObject({ id: 's1', type: 'slide' });
    expect(short[3]).toMatchObject({ id: 's3', type: 'slide' });
    expect(countOf(short, 'simulation')).toBe(1);
    expect(countOf(short, 'game')).toBe(1);
    // The added scene is a new scene built from teaching content.
    const ids = short.map((o) => o.id);
    expect(new Set(ids).size).toBe(ids.length);
    const inserted = short.find((o) => !['s1', 's2', 's3'].includes(o.id))!;
    expect(inserted).toMatchObject({ type: 'interactive', title: 'Scene s1' });
    expect(lessonMethodOfScene(inserted)).toBeDefined();
  });

  it('covers every method of the library, each once, and keeps the teaching slides it can', () => {
    const result = ensureMethodCoverage(allSlides(6), ALL);
    for (const id of ALL) expect(countOf(result, id)).toBe(1);
    expect(result.length).toBeGreaterThanOrEqual(7);
    expect(result[0]!.type).toBe('slide');
    expect(result.at(-1)!.type).toBe('slide');
    // Growing the lesson is preferred to converting every slide: at least
    // three teaching slides survive.
    expect(result.filter((o) => o.type === 'slide').length).toBeGreaterThanOrEqual(3);
  });

  it('opens with the podcast and closes with the mind map among the method scenes', () => {
    const result = ensureMethodCoverage(allSlides(12), [
      'mindmap',
      'game',
      'podcast',
      'simulation',
    ]);
    const order = methodsOf(result).filter(Boolean);
    expect(order[0]).toBe('podcast');
    expect(order.at(-1)).toBe('mindmap');
    // Twelve slides are plenty: nothing is added, nothing sits back to back.
    expect(result).toHaveLength(12);
    const methodAt = methodsOf(result).map(Boolean);
    expect(methodAt.some((isMethod, i) => isMethod && methodAt[i + 1])).toBe(false);
  });

  it('never inserts past the run scene ceiling', () => {
    const atCeiling = ensureMethodCoverage(allSlides(3), ['simulation', 'game'], { maxScenes: 3 });
    expect(atCeiling).toHaveLength(3);
    expect(methodsOf(atCeiling).filter(Boolean)).toHaveLength(1);

    const oneLeft = ensureMethodCoverage(allSlides(3), ['simulation', 'game', 'podcast'], {
      maxScenes: 4,
    });
    expect(oneLeft).toHaveLength(4);
    expect(methodsOf(oneLeft).filter(Boolean)).toHaveLength(2);

    // The ceiling limits insertion only: conversion still happens at the ceiling.
    const converted = ensureMethodCoverage(allSlides(5), ['simulation', 'game'], { maxScenes: 5 });
    expect(converted).toHaveLength(5);
    expect(countOf(converted, 'simulation')).toBe(1);
    expect(countOf(converted, 'game')).toBe(1);
  });

  it('renumbers scene order to the final position', () => {
    const outlines = allSlides(3).map((outline) => ({ ...outline, order: 7 }));
    const converted = ensureMethodCoverage(outlines, ['simulation']);
    expect(converted.map((o) => o.order)).toEqual([0, 1, 2]);
    const inserted = ensureMethodCoverage(outlines, ['simulation', 'game', 'mindmap']);
    expect(inserted.map((o) => o.order)).toEqual(inserted.map((_, index) => index));
    expect(inserted.length).toBeGreaterThan(3);
  });

  it('reads a noisy selection as the methods it names, once each', () => {
    const result = ensureMethodCoverage(allSlides(6), [
      'game',
      'game',
      'nope',
      'simulation',
    ] as never);
    expect(countOf(result, 'game')).toBe(1);
    expect(countOf(result, 'simulation')).toBe(1);
    expect(methodsOf(result).filter(Boolean)).toHaveLength(2);
  });

  it('turns an extra copy of a picked method back into a teaching slide', () => {
    const outlines = [
      outlineOf('s1', 'slide'),
      outlineOf('s2', 'slide'),
      outlineOf('s3', 'interactive', {
        widgetType: 'simulation',
        widgetOutline: { concept: 'الأولى' },
      }),
      outlineOf('s4', 'slide'),
      outlineOf('s5', 'interactive', {
        widgetType: 'simulation',
        widgetOutline: { concept: 'الثانية' },
      }),
      outlineOf('s6', 'quiz'),
    ];
    const result = ensureMethodCoverage(outlines, ['simulation']);
    expect(countOf(result, 'simulation')).toBe(1);
    expect(result).toHaveLength(6);
    const demoted = result.find((o) => o.id === 's5')!;
    expect(demoted).toMatchObject({
      type: 'slide',
      title: 'Scene s5',
      description: 'وصف المشهد s5',
      keyPoints: ['نقطة', 'أخرى'],
    });
    expect(demoted.widgetType).toBeUndefined();
    expect(demoted.widgetOutline).toBeUndefined();
    expect(result.at(-1)!.type).toBe('quiz');
  });

  it('turns library methods nobody picked into teaching slides, keeping domain widgets', () => {
    const outlines = [
      outlineOf('s1', 'slide'),
      outlineOf('s2', 'slide'),
      outlineOf('s3', 'interactive', { widgetType: 'simulation', widgetOutline: { concept: 'x' } }),
      outlineOf('s4', 'slide'),
      outlineOf('s5', 'interactive', { widgetType: 'podcast', widgetOutline: { concept: 'y' } }),
      outlineOf('s6', 'interactive', {
        widgetType: 'diagram',
        widgetOutline: { diagramType: 'mindmap', concept: 'z' },
      }),
      outlineOf('s7', 'interactive', { widgetType: 'code', widgetOutline: { language: 'python' } }),
      outlineOf('s8', 'slide'),
      outlineOf('s9', 'quiz'),
    ];
    // The game takes one spare library scene; the other two become slides.
    const result = ensureMethodCoverage(outlines, ['simulation', 'game']);
    expect(result).toHaveLength(9);
    expect(methodsOf(result).filter(Boolean).sort()).toEqual(['game', 'simulation']);
    expect(countOf(result, 'podcast')).toBe(0);
    expect(countOf(result, 'mindmap')).toBe(0);
    expect(result.find((o) => o.widgetType === 'code')).toMatchObject({
      id: 's7',
      widgetOutline: { language: 'python' },
    });
    expect(result.at(-1)!.type).toBe('quiz');
  });

  it('enforces exactly once for every pick on a widget-heavy outline', () => {
    const widget = (id: string, widgetType: SceneOutline['widgetType']) =>
      outlineOf(id, 'interactive', { widgetType, widgetOutline: { concept: id } });
    const outlines = [
      outlineOf('s1', 'slide'),
      widget('s2', 'game'),
      widget('s3', 'simulation'),
      outlineOf('s4', 'slide'),
      widget('s5', 'game'),
      widget('s6', 'visualization3d'),
      widget('s7', 'simulation'),
      outlineOf('s8', 'quiz'),
    ];
    for (const picks of [
      ['simulation'],
      ['game', 'model3d'],
      ['simulation', 'game', 'model3d'],
    ] as LessonMethodId[][]) {
      const result = ensureMethodCoverage(outlines, picks);
      expect(result).toHaveLength(outlines.length);
      for (const id of ALL) expect(countOf(result, id)).toBe(picks.includes(id) ? 1 : 0);
      expect(result.at(-1)!.type).toBe('quiz');
    }
  });

  it('moves the closing quiz last and places the picks in their slots', () => {
    const outlines = [
      outlineOf('s1', 'slide'),
      outlineOf('s2', 'interactive', {
        widgetType: 'diagram',
        widgetOutline: { diagramType: 'mindmap', concept: 'map' },
      }),
      outlineOf('s3', 'slide'),
      outlineOf('s4', 'interactive', { widgetType: 'game', widgetOutline: { concept: 'g' } }),
      outlineOf('s5', 'quiz'),
      outlineOf('s6', 'slide'),
      outlineOf('s7', 'interactive', { widgetType: 'podcast', widgetOutline: { concept: 'p' } }),
    ];
    const result = ensureMethodCoverage(outlines, ['podcast', 'game', 'mindmap']);
    expect(result).toHaveLength(7);
    expect(result[0]).toMatchObject({ id: 's1', type: 'slide' });
    expect(lessonMethodOfScene(result[1]!)).toBe('podcast');
    expect(lessonMethodOfScene(result[5]!)).toBe('mindmap');
    expect(result[6]).toMatchObject({ id: 's5', type: 'quiz' });
    // The game follows a teaching slide; no two method scenes sit back to back.
    const game = result.findIndex((o) => lessonMethodOfScene(o) === 'game');
    expect(result[game - 1]!.type).toBe('slide');
    const methodAt = methodsOf(result).map(Boolean);
    expect(methodAt.some((isMethod, i) => isMethod && methodAt[i + 1])).toBe(false);
    expect(result.map((o) => o.order)).toEqual([0, 1, 2, 3, 4, 5, 6]);
  });

  it('separates two method scenes left back to back when a slide can move', () => {
    const outlines = [
      outlineOf('s1', 'slide'),
      outlineOf('s2', 'slide'),
      outlineOf('s3', 'interactive', { widgetType: 'simulation', widgetOutline: { concept: 'a' } }),
      outlineOf('s4', 'interactive', { widgetType: 'game', widgetOutline: { concept: 'b' } }),
      outlineOf('s5', 'slide'),
      outlineOf('s6', 'slide'),
      outlineOf('s7', 'quiz'),
    ];
    const result = ensureMethodCoverage(outlines, ['simulation', 'game']);
    const methodAt = methodsOf(result).map(Boolean);
    expect(methodAt.some((isMethod, i) => isMethod && methodAt[i + 1])).toBe(false);
    expect(result).toHaveLength(7);
    expect(result[0]!.id).toBe('s1');
    expect(result.at(-1)!.type).toBe('quiz');
  });

  it('respects the ceiling while enforcing exactly once', () => {
    const outlines = [
      outlineOf('s1', 'slide'),
      outlineOf('s2', 'interactive', { widgetType: 'game', widgetOutline: { concept: 'a' } }),
      outlineOf('s3', 'interactive', { widgetType: 'game', widgetOutline: { concept: 'b' } }),
      outlineOf('s4', 'slide'),
      outlineOf('s5', 'quiz'),
    ];
    const result = ensureMethodCoverage(outlines, ['game', 'simulation', 'podcast'], {
      maxScenes: 5,
    });
    expect(result).toHaveLength(5);
    expect(countOf(result, 'game')).toBe(1);
    expect(countOf(result, 'simulation')).toBe(1);
    expect(countOf(result, 'podcast')).toBe(1);
    expect(result.at(-1)!.type).toBe('quiz');
  });

  it('does not mutate the outline it was given', () => {
    const outlines = allSlides(5);
    const snapshot = structuredClone(outlines);
    ensureMethodCoverage(outlines, ALL);
    expect(outlines).toEqual(snapshot);
  });
});

describe('ensureEngagementRhythm with picked methods', () => {
  it('converts nothing once the teacher picked methods: coverage already placed them', () => {
    for (const methods of [['simulation', 'game'], ['podcast'], ['model3d']] as const) {
      for (const teachingStyle of [undefined, 'game', 'animation'] as const) {
        const outlines = allSlides(9);
        const result = ensureEngagementRhythm(outlines, {
          ...(teachingStyle ? { teachingStyle } : {}),
          methods: [...methods],
        });
        expect(result).toEqual(outlines);
      }
    }
  });

  it('never repeats a picked method or adds an unpicked widget after coverage', () => {
    const picks: LessonMethodId[] = ['simulation', 'game'];
    const covered = ensureMethodCoverage(allSlides(11), picks);
    const result = ensureEngagementRhythm(covered, { methods: picks });
    const widgets = result.filter((o) => o.type === 'interactive').map((o) => o.widgetType);
    expect(widgets.sort()).toEqual(['game', 'simulation']);
  });

  it('falls back to its own rotation when no method was picked', () => {
    const none = ensureEngagementRhythm(allSlides(7));
    const empty = ensureEngagementRhythm(allSlides(7), { methods: [] });
    const widgets = (outlines: SceneOutline[]) =>
      outlines.filter((o) => o.type === 'interactive').map((o) => o.widgetType);
    expect(widgets(none)).toEqual(['diagram', 'simulation', 'animation-explainer']);
    expect(widgets(empty)).toEqual(widgets(none));
    // Untagged: these are the engine's own picks, not library methods.
    for (const scene of none) expect(scene.widgetOutline?.lessonMethod).toBeUndefined();
  });
});
