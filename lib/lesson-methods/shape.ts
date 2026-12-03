/**
 * The shape of a lesson built around the teacher's method picks: which scene
 * comes where. One dependency-free module, so the outline directive (server),
 * the curriculum flow's scene ceiling and the library's "shape of your lesson"
 * strip (browser) can never disagree.
 *
 * Every picked method sits in its natural slot of the lesson standard's arc:
 * the podcast joins the hook, the mind map is the recap, and a simulation,
 * game or 3D model is a "do" scene right after the teaching slide that
 * introduces it. The rest is the standard: teaching slides and a closing quiz,
 * always last.
 */
import { MAX_PICKED_LESSON_METHODS, normalizeLessonMethods, type LessonMethodId } from './catalog';

/** Where a method's scene sits in the lesson arc. */
export type LessonMethodSlot = 'hook' | 'do' | 'recap';

export const LESSON_METHOD_SLOTS: Record<LessonMethodId, LessonMethodSlot> = {
  simulation: 'do',
  game: 'do',
  model3d: 'do',
  podcast: 'hook',
  mindmap: 'recap',
};

/**
 * The lesson standard's size (mirrors `LESSON_STANDARD_SCENES` in
 * `lib/server/lesson-standard.ts`, which the browser cannot import; a test
 * keeps the two equal).
 */
export const METHOD_LESSON_SCENES = { min: 5, max: 7 } as const;

export type LessonShapeScene =
  /** The opening slide; `teaches` when it also introduces the first "do" scene. */
  | { kind: 'hook'; teaches?: boolean }
  | { kind: 'teach' }
  | { kind: 'method'; method: LessonMethodId }
  | { kind: 'recap' }
  | { kind: 'quiz' };

/**
 * The most scenes a lesson with `count` picks may have: the standard's size
 * for up to three picks; above that (the server accepts every method once)
 * a teaching slide per method still fits.
 */
export function methodLessonCeiling(count: number): number {
  return count <= MAX_PICKED_LESSON_METHODS ? METHOD_LESSON_SCENES.max : count * 2 + 1;
}

function build(
  picked: readonly LessonMethodId[],
  { mergeHook, dropRecap }: { mergeHook: boolean; dropRecap: boolean },
): LessonShapeScene[] {
  const doMethods = picked.filter((id) => LESSON_METHOD_SLOTS[id] === 'do');
  const scenes: LessonShapeScene[] = [{ kind: 'hook', ...(mergeHook ? { teaches: true } : {}) }];
  if (picked.includes('podcast')) scenes.push({ kind: 'method', method: 'podcast' });
  doMethods.forEach((method, index) => {
    if (!(mergeHook && index === 0)) scenes.push({ kind: 'teach' });
    scenes.push({ kind: 'method', method });
  });
  if (doMethods.length === 0) scenes.push({ kind: 'teach' });
  if (picked.includes('mindmap')) scenes.push({ kind: 'method', method: 'mindmap' });
  else if (!dropRecap) scenes.push({ kind: 'recap' });
  scenes.push({ kind: 'quiz' });
  return scenes;
}

/**
 * The lesson the picks produce, scene by scene; empty without picks (the
 * engine then plans its own mix). Within the ceiling: when the full arc is
 * too long, the plain recap slide goes first (the quiz recaps), then the hook
 * also teaches the first idea. A lesson shorter than the standard gets one
 * more teaching slide.
 */
export function lessonShapeFor(methods: readonly LessonMethodId[] | undefined): LessonShapeScene[] {
  const picked = normalizeLessonMethods(methods ?? []);
  if (picked.length === 0) return [];
  const ceiling = methodLessonCeiling(picked.length);
  let scenes = build(picked, { mergeHook: false, dropRecap: false });
  if (scenes.length > ceiling) scenes = build(picked, { mergeHook: false, dropRecap: true });
  if (scenes.length > ceiling) scenes = build(picked, { mergeHook: true, dropRecap: true });
  while (scenes.length < METHOD_LESSON_SCENES.min) {
    // Before the recap (or the mind map), after the teaching already there.
    scenes.splice(scenes.length - 2, 0, { kind: 'teach' });
  }
  return scenes;
}

/**
 * The scenes a lesson needs to give every picked method its own scene in its
 * slot: the length of {@link lessonShapeFor}. Callers that cap a run's scenes
 * (the curriculum flow) raise their cap to this; 0 without picks.
 */
export function scenesForMethods(methods: readonly LessonMethodId[] | undefined): number {
  return lessonShapeFor(methods).length;
}
