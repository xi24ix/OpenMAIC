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
 *     points ride along, so everything stays in the teaching language), as
 *     long as a teaching scene still sits between method scenes;
 *  4. otherwise a scene is added right after a teaching slide ("teach, then
 *     do"), within the run's scene ceiling;
 *  5. and when neither is possible, the pick still wins over the spacing.
 *
 * Then every pick is enforced EXACTLY ONCE: a further copy of a picked method,
 * or a library method nobody picked, becomes a teaching slide again (domain
 * widgets such as a code lab stay). The closing quiz goes last, the podcast
 * right after the opening slide, the mind map right before the quiz, and a
 * teaching slide that can move separates two method scenes left back to back.
 * The scene count never grows past the ceiling here.
 */
import {
  LESSON_METHODS,
  isLessonMethodId,
  lessonMethodOfScene,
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

  // Placement order: the podcast first (it claims the early slot), then the
  // mind map (it claims the late one), then the rest as the teacher picked
  // them, spread through what is left.
  const rank = (id: LessonMethodId) =>
    PLACEMENT[id] === 'early' ? -2 : PLACEMENT[id] === 'late' ? -1 : picked.indexOf(id);
  const missing = () => picked.filter((id) => !placed.has(id)).sort((a, b) => rank(a) - rank(b));

  // 2. Retarget spare interactive scenes.
  for (const id of missing()) {
    const index = spare.shift();
    if (index === undefined) break;
    result[index] = asMethodScene(result[index]!, id);
    placed.set(id, index);
  }

  const methodIndexes = () => [...placed.values()];
  /** Convertible teaching slides between the opening and the closing scene. */
  const slideCandidates = (minGap: number) =>
    result
      .map((outline, index) => ({ outline, index }))
      .filter(
        ({ outline, index }) =>
          index >= 1 &&
          index <= result.length - 2 &&
          isConvertibleSlide(outline) &&
          gap(index, methodIndexes()) >= minGap,
      )
      .map(({ index }) => index);
  const insertAt = (at: number, id: LessonMethodId, source: SceneOutline) => {
    result.splice(at, 0, asMethodScene({ ...source, id: `${source.id}-${id}` }, id));
    for (const [method, index] of placed) {
      if (index >= at) placed.set(method, index + 1);
    }
    placed.set(id, at);
  };
  const room = () => options.maxScenes === undefined || result.length < options.maxScenes;

  // 3. Convert teaching slides that keep a teaching scene between method
  //    scenes (never the opening or the closing scene).
  for (const id of missing()) {
    const index = pickSlide(slideCandidates(2), methodIndexes(), id);
    if (index === undefined) break;
    result[index] = asMethodScene(result[index]!, id);
    placed.set(id, index);
  }

  // 4. No such slide left: add a scene right after a teaching slide ("teach,
  //    then do"), where the scene after it is not a method scene either. The
  //    lesson grows by one scene; the run's ceiling is respected.
  for (const id of missing()) {
    if (!room()) break;
    const points = result
      .map((outline, index) => ({ outline, at: index + 1 }))
      .filter(
        ({ outline, at }) =>
          at <= result.length - 1 &&
          outline.type === 'slide' &&
          !outline.widgetType &&
          !methodIndexes().includes(at - 1) &&
          !methodIndexes().includes(at),
      )
      .map(({ at }) => at);
    const at = pickSlide(points, methodIndexes(), id);
    if (at === undefined) break;
    insertAt(at, id, result[at - 1]!);
  }

  // 5. Still missing: a method the teacher picked beats the spacing. While
  //    there is room, add it after a teaching slide even if a method scene
  //    follows (the slide survives, which keeps more of the lesson's teaching
  //    than converting it would); at the ceiling, convert a remaining slide;
  //    with no slide at all, add it before the closing scene.
  for (const id of missing()) {
    if (!room()) break;
    const points = result
      .map((outline, index) => ({ outline, at: index + 1 }))
      .filter(
        ({ outline, at }) =>
          at <= result.length - 1 && outline.type === 'slide' && !outline.widgetType,
      )
      .map(({ at }) => at);
    const at = pickSlide(points, methodIndexes(), id);
    if (at === undefined) break;
    insertAt(at, id, result[at - 1]!);
  }
  for (const id of missing()) {
    const index = pickSlide(slideCandidates(1), methodIndexes(), id);
    if (index === undefined) break;
    result[index] = asMethodScene(result[index]!, id);
    placed.set(id, index);
  }
  for (const id of missing()) {
    if (!room()) break;
    const at = Math.max(1, result.length - 1);
    const source =
      [...result.slice(0, at)].reverse().find((outline) => outline.type === 'slide') ??
      result[at - 1] ??
      result[0]!;
    insertAt(at, id, source);
  }

  // 6. Exactly once: a further copy of a picked method, or a library method
  //    nobody picked, goes back to being the teaching slide it was planned
  //    from (its title, description and key points stay).
  const kept = new Set(placed.values());
  result.forEach((outline, index) => {
    if (!kept.has(index) && !outline.widgetOutline?.startPhase && lessonMethodOfScene(outline)) {
      result[index] = asTeachingSlide(outline);
    }
  });

  // 7. The lesson's slots: the closing quiz last, the podcast right after the
  //    opening slide, the mind map as the recap before the quiz.
  placeInSlots(result);
  // 8. Teach, then do: a teaching slide that can move goes between two
  //    method scenes that ended up back to back.
  separateMethodScenes(result);

  return result.map((outline, index) => ({ ...outline, order: index }));
}

/** A scene's picked method once coverage tagged it, or undefined. */
function taggedMethod(outline: SceneOutline | undefined): LessonMethodId | undefined {
  if (outline?.type !== 'interactive') return undefined;
  const tag = outline.widgetOutline?.lessonMethod;
  return isLessonMethodId(tag) ? tag : undefined;
}

/** A library-method scene as the plain teaching slide it was planned from. */
function asTeachingSlide(outline: SceneOutline): SceneOutline {
  const {
    widgetType: _widgetType,
    widgetOutline: _widgetOutline,
    interactiveConfig: _interactiveConfig,
    quizConfig: _quizConfig,
    ...rest
  } = outline;
  return { ...rest, type: 'slide' };
}

function move(list: SceneOutline[], from: number, to: number): void {
  if (from === to) return;
  const [scene] = list.splice(from, 1);
  list.splice(to, 0, scene!);
}

function placeInSlots(list: SceneOutline[]): void {
  const lastQuiz = list.findLastIndex((outline) => outline.type === 'quiz');
  if (lastQuiz >= 0) move(list, lastQuiz, list.length - 1);
  const podcast = list.findIndex((outline) => taggedMethod(outline) === 'podcast');
  if (podcast >= 0 && podcast !== 1 && list.length > 2) move(list, podcast, 1);
  const mindmap = list.findIndex((outline) => taggedMethod(outline) === 'mindmap');
  if (mindmap >= 0 && list.length > 2) {
    // Before the closing quiz; without one, before the closing scene (the
    // lesson-mix guarantee appends the quiz after it).
    move(list, mindmap, list.length - 2);
  }
}

function isTeachingSlide(outline: SceneOutline | undefined): boolean {
  return outline?.type === 'slide' && !outline.widgetType && !outline.widgetOutline?.startPhase;
}

function separateMethodScenes(list: SceneOutline[]): void {
  const isMethod = (index: number) => taggedMethod(list[index]) !== undefined;
  for (let guard = 0; guard < list.length; guard += 1) {
    const pair = list.findIndex((_, index) => isMethod(index) && isMethod(index + 1));
    if (pair < 0) return;
    // Any teaching slide but the opening and the closing one whose leaving
    // joins no two method scenes, nearest to the pair first.
    const candidates = list
      .map((_, index) => index)
      .filter(
        (index) =>
          index >= 1 &&
          index <= list.length - 2 &&
          isTeachingSlide(list[index]) &&
          !(isMethod(index - 1) && isMethod(index + 1)),
      )
      .sort((a, b) => Math.abs(a - pair) - Math.abs(b - pair));
    const from = candidates[0];
    if (from === undefined) return;
    move(list, from, from < pair ? pair : pair + 1);
  }
}
