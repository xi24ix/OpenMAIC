/**
 * The method-coverage guarantee: every lesson method the teacher picked from
 * the methods library becomes one scene of the committed outline, whatever
 * the outline model answered. The directive in the prompt asks the model for
 * exactly that (`lessonMethodsDirective`), but a model that plans slides only,
 * repeats one method, or reaches for a widget nobody picked used to pass —
 * and the teacher got a lesson without the simulation they chose.
 *
 * Like the other lesson-mix passes this runs on the outline the ENGINE
 * generated, before it is committed, never on an outline the owner edited
 * and confirmed. Each fix prefers the cheapest honest change:
 *
 *  1. a scene already of the method's widget is tagged as the method's scene;
 *  2. a second scene of an already-covered method, or an interactive scene of
 *     a library method nobody picked, is retargeted to a missing method;
 *  3. a plain teaching slide is converted (its title, description and key
 *     points ride along, so everything stays in the teaching language),
 *     chosen to keep method scenes apart;
 *  4. only when no slide is left, a scene is inserted before the closing one.
 */
import {
  LESSON_METHODS,
  normalizeLessonMethods,
  type LessonMethodId,
} from '@/lib/lesson-methods/catalog';
import { methodWidgetOutline, methodWidgetType } from '@/lib/server/lesson-methods';
import type { SceneOutline } from '@/lib/types/generation';

import { isConvertibleSlide } from './lesson-mix';

/** Every widget type a library method is generated as. */
const LIBRARY_WIDGET_TYPES = new Set<string>(LESSON_METHODS.map((method) => method.widgetType));

/** Where a converted slide best sits, per method: the hook early, the map late. */
const PLACEMENT: Partial<Record<LessonMethodId, 'early' | 'late'>> = {
  podcast: 'early',
  mindmap: 'late',
};

function conceptOf(outline: SceneOutline): string {
  return outline.description?.trim() || outline.title?.trim() || 'the lesson';
}

/** The picked method a scene already realizes, by its widget, or undefined. */
function realizedMethod(
  outline: SceneOutline,
  picked: readonly LessonMethodId[],
): LessonMethodId | undefined {
  if (outline.type !== 'interactive' || !outline.widgetType) return undefined;
  // Exploded intro cuts drive one phase of a shared timeline: never a method scene.
  if (outline.widgetOutline?.startPhase) return undefined;
  return picked.find((id) => {
    if (methodWidgetType(id) !== outline.widgetType) return false;
    // A flowchart or hierarchy the model planned is not the mind-map method.
    if (id === 'mindmap') {
      const kind = outline.widgetOutline?.diagramType;
      return kind === undefined || kind === 'mindmap';
    }
    return true;
  });
}

/** The scene as the method's scene, keeping its teaching content and identity. */
function asMethodScene(outline: SceneOutline, id: LessonMethodId): SceneOutline {
  const sameWidget = outline.widgetType === methodWidgetType(id);
  return {
    ...outline,
    type: 'interactive',
    widgetType: methodWidgetType(id),
    // A plan written for another widget does not carry over (a game's
    // `playerControls` mean nothing to a mind map); the same widget's does.
    widgetOutline: methodWidgetOutline(
      id,
      conceptOf(outline),
      sameWidget ? outline.widgetOutline : undefined,
    ),
    quizConfig: undefined,
    mediaGenerations: undefined,
    suggestedImageIds: undefined,
  };
}

/** Smallest distance from `index` to any index in `taken` (Infinity when none). */
function gap(index: number, taken: readonly number[]): number {
  return taken.reduce((min, other) => Math.min(min, Math.abs(other - index)), Infinity);
}

/**
 * The slide to convert for `id`: the candidate farthest from every method
 * scene already placed, so the lesson alternates teaching and doing; ties go
 * to the method's preferred end of the lesson.
 */
function pickSlide(
  candidates: readonly number[],
  taken: readonly number[],
  id: LessonMethodId,
): number | undefined {
  if (candidates.length === 0) return undefined;
  const late = PLACEMENT[id] === 'late';
  const ordered = late ? [...candidates].reverse() : [...candidates];
  let best = ordered[0]!;
  let bestGap = gap(best, taken);
  for (const candidate of ordered.slice(1)) {
    const candidateGap = gap(candidate, taken);
    if (candidateGap > bestGap) {
      best = candidate;
      bestGap = candidateGap;
    }
  }
  // With nothing placed yet every gap is Infinity: prefer the middle of the
  // lesson for an unplaced method, its preferred end for a placed one.
  if (bestGap === Infinity && PLACEMENT[id] === undefined) {
    return candidates[Math.floor(candidates.length / 2)];
  }
  return best;
}

export interface MethodCoverageOptions {
  /** The run's scene ceiling: an insertion never goes past it. */
  maxScenes?: number;
}

export function ensureMethodCoverage(
  outlines: readonly SceneOutline[],
  methods: readonly LessonMethodId[] | undefined,
  options: MethodCoverageOptions = {},
): SceneOutline[] {
  const picked = normalizeLessonMethods(methods ?? []);
  if (picked.length === 0 || outlines.length === 0) return [...outlines];

  const result = [...outlines];
  const placed = new Map<LessonMethodId, number>();
  /** Interactive scenes free to become a missing method, cheapest first. */
  const spare: number[] = [];

  // 1. Tag the first scene of each picked method; later ones are spare.
  result.forEach((outline, index) => {
    const id = realizedMethod(outline, picked);
    if (id && !placed.has(id)) {
      placed.set(id, index);
      result[index] = asMethodScene(outline, id);
    } else if (id) {
      spare.push(index);
    }
  });
  // A library widget nobody picked is spare too (a domain widget such as a
  // code lab or a procedure is not: the lesson may need it).
  result.forEach((outline, index) => {
    if (
      outline.type === 'interactive' &&
      outline.widgetType &&
      LIBRARY_WIDGET_TYPES.has(outline.widgetType) &&
      !outline.widgetOutline?.startPhase &&
      ![...placed.values()].includes(index) &&
      !spare.includes(index)
    ) {
      spare.push(index);
    }
  });

  const missing = () => picked.filter((id) => !placed.has(id));

  // 2. Retarget spare interactive scenes.
  for (const id of missing()) {
    const index = spare.shift();
    if (index === undefined) break;
    result[index] = asMethodScene(result[index]!, id);
    placed.set(id, index);
  }

  // 3. Convert teaching slides, never the opening or the closing scene.
  for (const id of missing()) {
    const candidates = result
      .map((outline, index) => ({ outline, index }))
      .filter(
        ({ outline, index }) =>
          index >= 1 && index <= result.length - 2 && isConvertibleSlide(outline),
      )
      .map(({ index }) => index);
    const index = pickSlide(candidates, [...placed.values()], id);
    if (index === undefined) break;
    result[index] = asMethodScene(result[index]!, id);
    placed.set(id, index);
  }

  // 4. Insert before the closing scene, from the nearest teaching content.
  for (const id of missing()) {
    if (options.maxScenes !== undefined && result.length >= options.maxScenes) break;
    const at = Math.max(1, result.length - 1);
    const source =
      [...result.slice(0, at)].reverse().find((outline) => outline.type === 'slide') ??
      result[at - 1] ??
      result[0]!;
    result.splice(at, 0, asMethodScene({ ...source, id: `${source.id}-${id}` }, id));
    for (const [method, index] of placed) {
      if (index >= at) placed.set(method, index + 1);
    }
    placed.set(id, at);
  }

  return result.map((outline, index) => ({ ...outline, order: index }));
}
