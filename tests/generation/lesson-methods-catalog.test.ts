/**
 * The lesson-methods catalog: the one list of methods the browser and the
 * server share, the selection cleaner, and the scene → method reading the
 * classroom badges use.
 */
import { describe, expect, it } from 'vitest';

import { WIDGET_TYPES } from '@openmaic/dsl';

import {
  LESSON_METHODS,
  LESSON_METHOD_IDS,
  MAX_LESSON_METHODS,
  MAX_PICKED_LESSON_METHODS,
  isLessonMethodId,
  lessonMethod,
  lessonMethodOfScene,
  normalizeLessonMethods,
  normalizePickedLessonMethods,
} from '@/lib/lesson-methods/catalog';

describe('lesson methods catalog', () => {
  it('describes every id once, each as a distinct real widget type', () => {
    expect(LESSON_METHODS.map((method) => method.id)).toEqual([...LESSON_METHOD_IDS]);
    const widgets = LESSON_METHODS.map((method) => method.widgetType);
    expect(new Set(widgets).size).toBe(widgets.length);
    for (const widget of widgets) expect(WIDGET_TYPES).toContain(widget);
    expect(MAX_LESSON_METHODS).toBe(LESSON_METHOD_IDS.length);
    expect(lessonMethod('model3d').widgetType).toBe('visualization3d');
    expect(lessonMethod('mindmap').widgetType).toBe('diagram');
  });

  it('recognises only its own ids', () => {
    for (const id of LESSON_METHOD_IDS) expect(isLessonMethodId(id)).toBe(true);
    for (const value of ['quiz', 'Simulation', '', 'visualization3d', 3, null, undefined, {}]) {
      expect(isLessonMethodId(value)).toBe(false);
    }
  });
});

describe('normalizeLessonMethods', () => {
  it('reads anything that is not an array as no selection', () => {
    for (const value of [undefined, null, 'simulation', 7, { 0: 'game' }, true]) {
      expect(normalizeLessonMethods(value)).toEqual([]);
    }
    expect(normalizeLessonMethods([])).toEqual([]);
  });

  it('keeps known ids in the order they were picked', () => {
    expect(normalizeLessonMethods(['mindmap', 'simulation', 'podcast'])).toEqual([
      'mindmap',
      'simulation',
      'podcast',
    ]);
  });

  it('drops unknown entries and repeats, first occurrence winning', () => {
    expect(
      normalizeLessonMethods(['game', 'quiz', 'game', 42, null, 'podcast', 'GAME', 'podcast']),
    ).toEqual(['game', 'podcast']);
  });

  it('never returns more than every method once', () => {
    const noisy = [...LESSON_METHOD_IDS, ...LESSON_METHOD_IDS, 'simulation'];
    const result = normalizeLessonMethods(noisy);
    expect(result).toEqual([...LESSON_METHOD_IDS]);
    expect(result.length).toBeLessThanOrEqual(MAX_LESSON_METHODS);
  });

  it('returns a fresh array and leaves its input alone', () => {
    const input = ['game', 'game'];
    const result = normalizeLessonMethods(input);
    expect(result).not.toBe(input);
    expect(input).toEqual(['game', 'game']);
  });
});

describe('lessonMethodOfScene', () => {
  it('reads a plain scene as no method', () => {
    expect(lessonMethodOfScene({ type: 'slide' })).toBeUndefined();
    expect(lessonMethodOfScene({ type: 'quiz', widgetType: 'game' })).toBeUndefined();
    expect(lessonMethodOfScene({})).toBeUndefined();
    // A tag on a non-interactive scene is not a method scene either.
    expect(
      lessonMethodOfScene({ type: 'slide', widgetOutline: { lessonMethod: 'podcast' } }),
    ).toBeUndefined();
  });

  it('prefers the tag the coverage pass wrote over the widget type', () => {
    expect(
      lessonMethodOfScene({
        type: 'interactive',
        widgetType: 'diagram',
        widgetOutline: { lessonMethod: 'mindmap', diagramType: 'mindmap' },
      }),
    ).toBe('mindmap');
    expect(
      lessonMethodOfScene({
        type: 'interactive',
        widgetType: 'simulation',
        widgetOutline: { lessonMethod: 'game' },
      }),
    ).toBe('game');
  });

  it('falls back to the widget type of an untagged scene', () => {
    expect(lessonMethodOfScene({ type: 'interactive', widgetType: 'simulation' })).toBe(
      'simulation',
    );
    expect(lessonMethodOfScene({ type: 'interactive', widgetType: 'game' })).toBe('game');
    expect(lessonMethodOfScene({ type: 'interactive', widgetType: 'visualization3d' })).toBe(
      'model3d',
    );
    expect(
      lessonMethodOfScene({ type: 'interactive', widgetType: 'podcast', widgetOutline: null }),
    ).toBe('podcast');
  });

  it('ignores a tag that is not a library method and reads the widget instead', () => {
    expect(
      lessonMethodOfScene({
        type: 'interactive',
        widgetType: 'game',
        widgetOutline: { lessonMethod: 'karaoke' },
      }),
    ).toBe('game');
  });

  it('counts a diagram as the mind-map method only when it is a mind map', () => {
    expect(
      lessonMethodOfScene({
        type: 'interactive',
        widgetType: 'diagram',
        widgetOutline: { diagramType: 'mindmap' },
      }),
    ).toBe('mindmap');
    expect(
      lessonMethodOfScene({
        type: 'interactive',
        widgetType: 'diagram',
        widgetOutline: { diagramType: 'flowchart' },
      }),
    ).toBeUndefined();
    expect(lessonMethodOfScene({ type: 'interactive', widgetType: 'diagram' })).toBeUndefined();
  });

  it('reads a widget outside the library as no method', () => {
    for (const widgetType of ['code', 'procedural-skill', 'animation-explainer']) {
      expect(lessonMethodOfScene({ type: 'interactive', widgetType })).toBeUndefined();
    }
    expect(lessonMethodOfScene({ type: 'interactive' })).toBeUndefined();
  });
});

describe('normalizePickedLessonMethods', () => {
  it('caps the library selection at three while the server accepts all five', () => {
    expect(MAX_PICKED_LESSON_METHODS).toBe(3);
    expect(normalizeLessonMethods([...LESSON_METHOD_IDS])).toHaveLength(5);
    expect(normalizePickedLessonMethods([...LESSON_METHOD_IDS])).toEqual([
      'simulation',
      'game',
      'model3d',
    ]);
    expect(normalizePickedLessonMethods(['podcast', 'podcast', 'nope', 'mindmap'])).toEqual([
      'podcast',
      'mindmap',
    ]);
  });
});
