/**
 * The lesson-methods library: the ways a lesson can be taught that a teacher
 * picks from on the home page. One dependency-free module shared by the
 * browser (the library dialog, the composer chips, the outline review badges)
 * and the server (run input validation, the outline directive, the coverage
 * guarantee), so the two can never disagree about which methods exist or what
 * scene each one becomes.
 *
 * A method is realized as ONE interactive scene of a fixed widget type: the
 * generated lesson gets exactly one scene for every method the teacher picked
 * (and none for a method nobody picked), with teaching slides and a closing
 * quiz around them.
 */
import type { WidgetType } from '@openmaic/dsl';

export const LESSON_METHOD_IDS = ['simulation', 'game', 'model3d', 'podcast', 'mindmap'] as const;

export type LessonMethodId = (typeof LESSON_METHOD_IDS)[number];

/** A run may carry every method once. */
export const MAX_LESSON_METHODS = LESSON_METHOD_IDS.length;

/**
 * The most methods the home library lets a teacher pick: each pick takes a
 * slot of a lesson of the standard's size (see `shape.ts`). The server keeps
 * accepting {@link MAX_LESSON_METHODS}.
 */
export const MAX_PICKED_LESSON_METHODS = 3;

/** A selection as the library holds it: clean, and at most {@link MAX_PICKED_LESSON_METHODS}. */
export function normalizePickedLessonMethods(value: unknown): LessonMethodId[] {
  return normalizeLessonMethods(value).slice(0, MAX_PICKED_LESSON_METHODS);
}

/** How widely Arab teachers already use the method (research, Nov 2026). */
export type LessonMethodPopularity = 'top' | 'high' | 'rising';

/** The filter chips of the library dialog. */
export type LessonMethodKind = 'interactive' | 'visual' | 'audio' | 'review';

export interface LessonMethod {
  id: LessonMethodId;
  /** The widget the method's scene is generated as. */
  widgetType: WidgetType;
  kind: LessonMethodKind;
  popularity: LessonMethodPopularity;
  /** Looping silent preview (5–6 s) and its still, under `public/lesson-methods`. */
  preview: { video: string; poster: string };
  /** Accent the card and the scene badge are tinted with (a CSS color). */
  accent: string;
  /** Roughly how long the scene adds to generation, in seconds (shown as a hint). */
  generationSeconds: number;
}

const preview = (name: string) => ({
  video: `/lesson-methods/${name}.mp4`,
  poster: `/lesson-methods/${name}.jpg`,
});

export const LESSON_METHODS: readonly LessonMethod[] = [
  {
    id: 'simulation',
    widgetType: 'simulation',
    kind: 'interactive',
    popularity: 'top',
    preview: preview('simulation'),
    accent: '#f4796b',
    generationSeconds: 45,
  },
  {
    id: 'game',
    widgetType: 'game',
    kind: 'interactive',
    popularity: 'high',
    preview: preview('game'),
    accent: '#f5b942',
    generationSeconds: 45,
  },
  {
    id: 'model3d',
    widgetType: 'visualization3d',
    kind: 'visual',
    popularity: 'rising',
    preview: preview('model3d'),
    accent: '#5ec8e5',
    generationSeconds: 60,
  },
  {
    id: 'podcast',
    widgetType: 'podcast',
    kind: 'audio',
    popularity: 'high',
    preview: preview('podcast'),
    accent: '#a78bfa',
    generationSeconds: 30,
  },
  {
    id: 'mindmap',
    widgetType: 'diagram',
    kind: 'review',
    popularity: 'high',
    preview: preview('mindmap'),
    accent: '#5fd39a',
    generationSeconds: 35,
  },
];

const BY_ID = new Map<string, LessonMethod>(LESSON_METHODS.map((method) => [method.id, method]));

export function isLessonMethodId(value: unknown): value is LessonMethodId {
  return typeof value === 'string' && BY_ID.has(value);
}

export function lessonMethod(id: LessonMethodId): LessonMethod {
  return BY_ID.get(id)!;
}

/**
 * A clean method selection from anything a caller holds (stored browser state,
 * a request body): known ids only, first occurrence wins, library order kept
 * as picked, capped at {@link MAX_LESSON_METHODS}.
 */
export function normalizeLessonMethods(value: unknown): LessonMethodId[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<LessonMethodId>();
  for (const entry of value) {
    if (isLessonMethodId(entry)) seen.add(entry);
    if (seen.size >= MAX_LESSON_METHODS) break;
  }
  return [...seen];
}

/**
 * The method an outline scene realizes, or undefined for a plain scene: the
 * tag the coverage pass writes (`widgetOutline.lessonMethod`) when present,
 * else the scene's widget type. The classroom and the outline review use it to
 * badge a scene with its method.
 */
export function lessonMethodOfScene(scene: {
  type?: string;
  widgetType?: string;
  widgetOutline?: { lessonMethod?: unknown; diagramType?: unknown } | null;
}): LessonMethodId | undefined {
  if (scene.type !== 'interactive') return undefined;
  const tagged = scene.widgetOutline?.lessonMethod;
  if (isLessonMethodId(tagged)) return tagged;
  const match = LESSON_METHODS.find((method) => method.widgetType === scene.widgetType);
  if (!match) return undefined;
  // A diagram is the mind-map method only when it is a mind map.
  if (match.id === 'mindmap' && scene.widgetOutline?.diagramType !== 'mindmap') return undefined;
  return match.id;
}
