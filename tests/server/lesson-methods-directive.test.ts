/**
 * The lesson-methods directive, the lesson shape it is built from, and the
 * interactive outline prompt it overrides: picked methods are must-include,
 * exactly once, in their slots, within the lesson standard's size.
 */
import { describe, expect, it } from 'vitest';

import { LESSON_METHOD_IDS, type LessonMethodId } from '@/lib/lesson-methods/catalog';
import {
  METHOD_LESSON_SCENES,
  lessonShapeFor,
  methodLessonCeiling,
  scenesForMethods,
} from '@/lib/lesson-methods/shape';
import { buildPrompt, PROMPT_IDS } from '@/lib/prompts';
import {
  LESSON_METHODS_DIRECTIVE_HEADING,
  hasLessonMethodsDirective,
  lessonMethodsDirective,
} from '@/lib/server/lesson-methods';
import { LESSON_STANDARD_SCENES } from '@/lib/server/lesson-standard';

const ALL: LessonMethodId[] = [...LESSON_METHOD_IDS];

/** Every selection of `size` methods from the library. */
function selections(size: number, from: LessonMethodId[] = ALL): LessonMethodId[][] {
  if (size === 0) return [[]];
  return from.flatMap((id, index) =>
    selections(size - 1, from.slice(index + 1)).map((rest) => [id, ...rest]),
  );
}

function kinds(methods: LessonMethodId[]): string[] {
  return lessonShapeFor(methods).map((scene) =>
    scene.kind === 'method' ? scene.method : scene.kind,
  );
}

describe('lessonShapeFor', () => {
  it('mirrors the lesson standard size', () => {
    expect(METHOD_LESSON_SCENES).toEqual(LESSON_STANDARD_SCENES);
  });

  it('is empty without picks', () => {
    expect(lessonShapeFor([])).toEqual([]);
    expect(lessonShapeFor(undefined)).toEqual([]);
    expect(scenesForMethods([])).toBe(0);
  });

  it('puts each pick in its slot, the quiz last', () => {
    expect(kinds(['simulation'])).toEqual(['hook', 'teach', 'simulation', 'recap', 'quiz']);
    expect(kinds(['podcast'])).toEqual(['hook', 'podcast', 'teach', 'recap', 'quiz']);
    expect(kinds(['mindmap'])).toEqual(['hook', 'teach', 'teach', 'mindmap', 'quiz']);
    expect(kinds(['game', 'podcast', 'mindmap'])).toEqual([
      'hook',
      'podcast',
      'teach',
      'game',
      'mindmap',
      'quiz',
    ]);
    // Three "do" methods: the recap slide goes, the hook also teaches.
    expect(kinds(['simulation', 'game', 'model3d'])).toEqual([
      'hook',
      'simulation',
      'teach',
      'game',
      'teach',
      'model3d',
      'quiz',
    ]);
    expect(lessonShapeFor(['simulation', 'game', 'model3d'])[0]).toEqual({
      kind: 'hook',
      teaches: true,
    });
  });

  it('keeps every selection of up to three picks within 5-7 scenes, each pick once', () => {
    for (const size of [1, 2, 3]) {
      for (const picks of selections(size)) {
        const shape = kinds(picks);
        expect(shape.length).toBeGreaterThanOrEqual(5);
        expect(shape.length).toBeLessThanOrEqual(7);
        for (const id of picks) expect(shape.filter((kind) => kind === id)).toHaveLength(1);
        expect(shape.at(-1)).toBe('quiz');
        expect(shape[0]).toBe('hook');
        // A "do" method always follows a teaching scene (or the teaching hook).
        shape.forEach((kind, index) => {
          if (['simulation', 'game', 'model3d'].includes(kind)) {
            expect(['teach', 'hook']).toContain(shape[index - 1]);
          }
        });
      }
    }
  });

  it('allows up to 2n+1 scenes for four or five picks', () => {
    for (const size of [4, 5]) {
      expect(methodLessonCeiling(size)).toBe(size * 2 + 1);
      for (const picks of selections(size)) {
        expect(scenesForMethods(picks)).toBeLessThanOrEqual(size * 2 + 1);
        expect(kinds(picks).at(-1)).toBe('quiz');
      }
    }
  });
});

describe('lessonMethodsDirective', () => {
  it('is empty without picks', () => {
    expect(lessonMethodsDirective([])).toBe('');
    expect(lessonMethodsDirective(undefined)).toBe('');
    expect(hasLessonMethodsDirective('علمني الجاذبية')).toBe(false);
  });

  it('with one pick: the method once, a 5-scene lesson, no other library method', () => {
    const text = lessonMethodsDirective(['simulation']);
    expect(text).toContain(LESSON_METHODS_DIRECTIVE_HEADING);
    expect(hasLessonMethodsDirective(`${text}\n\nعلمني قانون أوم`)).toBe(true);
    expect(text).toContain('MUST appear EXACTLY ONCE');
    expect(text).toContain('Plan this lesson of 5 scenes');
    expect(text).toContain('3. INTERACTIVE SIMULATION.');
    expect(text).toContain('5. Closing quiz');
    expect(text).toContain('EDUCATIONAL GAME, 3D MODEL, PODCAST DIALOGUE, MIND MAP');
    expect(text).toContain('overrides the template’s widget quota');
    // The old sizing that broke the lesson standard is gone.
    expect(text).not.toMatch(/at least \d+ scenes/);
    expect(text).not.toContain('overrides any smaller scene count');
  });

  it('with two picks: each in its slot', () => {
    const text = lessonMethodsDirective(['mindmap', 'podcast']);
    expect(text).toContain('Plan this lesson of 5 scenes');
    expect(text).toContain('2. PODCAST DIALOGUE (the hook conversation).');
    expect(text).toContain('4. MIND MAP (the recap).');
    expect(text).toContain('5. Closing quiz');
  });

  it('with three picks: within the standard size', () => {
    const text = lessonMethodsDirective(['simulation', 'game', 'model3d']);
    expect(text).toContain('these 3 methods');
    expect(text).toContain('Plan this lesson of 7 scenes');
    expect(text).toContain('7. Closing quiz');
    expect(text).toContain('PODCAST DIALOGUE, MIND MAP');
  });

  it('with all five picks: up to 2n+1 scenes and no "other methods" rule', () => {
    const text = lessonMethodsDirective(ALL);
    const size = scenesForMethods(ALL);
    expect(size).toBeLessThanOrEqual(11);
    expect(text).toContain(`Plan this lesson of ${size} scenes`);
    expect(text).not.toContain('Plan no other method from the library');
    for (const label of [
      'INTERACTIVE SIMULATION',
      'EDUCATIONAL GAME',
      '3D MODEL',
      'PODCAST DIALOGUE',
      'MIND MAP',
    ]) {
      expect(text).toContain(label);
    }
  });
});

describe('interactive outline prompt', () => {
  const BASE = {
    requirement: 'X',
    pdfContent: 'None',
    availableImages: 'None',
    researchContext: 'None',
    teacherContext: '',
    userProfile: '',
    hasSourceImages: false,
    imageEnabled: true,
    videoEnabled: false,
    mediaEnabled: true,
  };

  it('keeps the widget quota when no method was picked', () => {
    for (const variables of [BASE, { ...BASE, lessonMethodsPicked: false }]) {
      const prompt = buildPrompt(PROMPT_IDS.INTERACTIVE_OUTLINES, variables)!;
      expect(prompt.user).toContain('## Distribution Target');
      expect(prompt.user).toContain('At least one `simulation`');
      expect(prompt.user).toContain('At least one `game`');
      expect(prompt.user).not.toContain('Lesson Methods Decide');
      expect(prompt.user).not.toContain('{{');
    }
  });

  it('drops the quota when methods were picked', () => {
    const prompt = buildPrompt(PROMPT_IDS.INTERACTIVE_OUTLINES, {
      ...BASE,
      lessonMethodsPicked: true,
    })!;
    expect(prompt.user).not.toContain('Distribution Target');
    expect(prompt.user).not.toContain('At least one `simulation`');
    expect(prompt.user).not.toContain('At least one `game`');
    expect(prompt.user).not.toContain('MANDATORY for courses');
    expect(prompt.user).toContain('Lesson Methods Decide the Interactive Scenes');
    expect(prompt.user).not.toContain('{{');
  });

  it('lists the podcast and the 3D model among the valid widget types', () => {
    for (const lessonMethodsPicked of [true, false]) {
      const prompt = buildPrompt(PROMPT_IDS.INTERACTIVE_OUTLINES, {
        ...BASE,
        lessonMethodsPicked,
      })!;
      expect(prompt.user).toContain('"visualization3d" or "podcast"');
      expect(prompt.user).toContain('"widgetType":"podcast"');
      expect(prompt.user).toContain('"widgetType":"visualization3d"');
    }
  });
});
