/**
 * What each lesson method asks of the generation pipeline: the instruction the
 * outline model plans its scene from, the quality bar the widget page writer
 * builds to, and the minimal widget outline a scene converted by the coverage
 * guarantee starts with.
 *
 * The briefs distil the prompt library the methods were researched from (the
 * prompts Arab teachers pass around for Claude Artifacts / Gemini Canvas
 * lessons) into requirements the widget templates can honor: explore first,
 * instant feedback, big touch targets, Arabic-safe layout.
 *
 * Dependency-free on purpose (like `learner-support.ts`): the engine, the
 * coverage pass and the tests import it without the run's services.
 */
import {
  LESSON_METHODS,
  isLessonMethodId,
  lessonMethod,
  normalizeLessonMethods,
  type LessonMethodId,
} from '@/lib/lesson-methods/catalog';
import type { SceneOutline } from '@/lib/types/generation';

type WidgetOutline = NonNullable<SceneOutline['widgetOutline']>;

interface LessonMethodPlan {
  /** The name the directive calls the method by. */
  label: string;
  /** What the outline model must plan for the method's scene. */
  outline: string;
  /** The outline JSON the scene takes (shown to the outline model verbatim). */
  outlineShape: string;
  /** The quality bar the widget page is built to, one requirement per entry. */
  brief: readonly string[];
  /** The widget outline a converted slide starts with (the concept comes from the slide). */
  widgetOutline: (concept: string) => WidgetOutline;
}

/**
 * Rules every method scene follows, appended to each brief. They are the
 * "Arabic add-on" of the prompt library, phrased so a non-Arabic course
 * ignores the direction rules instead of obeying them.
 */
const SHARED_BRIEF: readonly string[] = [
  'Phone first: usable at 360px wide with no horizontal scrolling, touch targets at least 44px, text at least 16px.',
  'When the course language is right-to-left (Arabic): set dir="rtl" on the page, use logical CSS properties (margin-inline, padding-inline, inset-inline), mirror directional controls (arrows, progress, sliders read right to left), and wrap every number, unit, formula and Latin term in an element with dir="ltr" so it never reorders mid-sentence.',
  'Never animate Arabic text letter by letter and never apply letter-spacing to it: letters must stay joined. Animate whole words or whole lines only.',
  'Give instant, specific feedback for every learner action; never leave an interaction without a visible response.',
];

const PLANS: Record<LessonMethodId, LessonMethodPlan> = {
  simulation: {
    label: 'INTERACTIVE SIMULATION',
    outline:
      'One scene where the learner changes the concept’s real variables and watches the result respond live. Pick the part of the lesson that has a cause-and-effect relationship or a formula.',
    outlineShape:
      '{"type":"interactive","widgetType":"simulation","widgetOutline":{"concept":"...","keyVariables":["..."],"designIdea":"..."}}',
    brief: [
      'Explore first: 2-3 controls (sliders or toggles) for the real variables, each with a live numeric readout and unit.',
      'A live visual that responds instantly to every control: an animated model of the system, and a graph or gauge of the relationship when the concept has one.',
      'Open with a one-line "predict first" question the learner answers before touching a control, then let the simulation confirm or correct the prediction.',
      'One guided challenge with a target to reach ("make the current 3 A") and a clear success state.',
      'A reset control, and the governing rule or formula shown and updated with the current values.',
    ],
    widgetOutline: (concept) => ({ concept }),
  },
  game: {
    label: 'EDUCATIONAL GAME',
    outline:
      'One scene that turns practice into a playable challenge built only from this lesson’s content. Place it after the concept it practises has been taught.',
    outlineShape:
      '{"type":"interactive","widgetType":"game","widgetOutline":{"gameType":"quiz"|"puzzle"|"strategy"|"card"|"action","challenge":"...","playerControls":["..."]}}',
    brief: [
      'A real game loop, not a styled quiz: 3 rounds or rooms of rising difficulty, a visible score, and a streak or lives counter.',
      'Every item comes from this lesson’s key points only; keep the items in ONE array at the top of the script so a teacher can edit them.',
      'After a wrong answer show the correct one with a one-sentence explanation before moving on; after a right answer celebrate briefly and add points.',
      'A visible timer or progress track, a final screen with the score and what to review, and a "play again" control that reshuffles.',
    ],
    widgetOutline: (concept) => ({ gameType: 'quiz', concept, challenge: concept }),
  },
  model3d: {
    label: '3D MODEL',
    outline:
      'One scene with a real three-dimensional model the learner turns and inspects. Pick the object, structure or system of the lesson that has a shape worth seeing from every side.',
    outlineShape:
      '{"type":"interactive","widgetType":"visualization3d","widgetOutline":{"visualizationType":"molecular"|"solar"|"anatomy"|"geometry"|"physics"|"custom","objects":["..."],"interactions":["rotate","zoom","tap a part"]}}',
    brief: [
      'A real 3D scene (Three.js): drag to rotate, pinch or scroll to zoom, with sensible limits so the model is never lost.',
      'Every important part carries a label in the course language; tapping a part opens a short card (name, one-sentence role).',
      'A "guided tour" control that moves the camera through the parts in teaching order, one part per step, and can be stopped at any time.',
      'Light enough for a phone: simple geometry, no heavy textures, the render loop paused when the page is hidden.',
    ],
    widgetOutline: (concept) => ({
      visualizationType: 'custom',
      concept,
      interactions: ['rotate', 'zoom', 'tap a part for its explanation', 'guided tour'],
    }),
  },
  podcast: {
    label: 'PODCAST DIALOGUE',
    outline:
      'One scene that is a short audio conversation between the teacher and a curious student about the lesson’s central idea, opening with an everyday question. Good as the hook near the start or as the recap before the quiz.',
    outlineShape:
      '{"type":"interactive","widgetType":"podcast","widgetOutline":{"concept":"...","hook":"the everyday question the conversation opens with"}}',
    brief: [
      'Two voices: the teacher and one curious student. The student asks what a real learner would ask; the teacher answers plainly.',
      'Open with a question from everyday life, include one short "did you know?" moment, and close with a recap of the takeaways.',
      'Short turns of one or two sentences each, written to be heard: numbers and symbols spelled as words, every new term explained the moment it appears.',
    ],
    widgetOutline: (concept) => ({ concept }),
  },
  mindmap: {
    label: 'MIND MAP',
    outline:
      'One scene that maps the whole lesson: the central concept with its main branches and their details, revealed branch by branch. Best as the review scene before the closing quiz.',
    outlineShape:
      '{"type":"interactive","widgetType":"diagram","widgetOutline":{"diagramType":"mindmap","concept":"...","nodeCount":12}}',
    brief: [
      'A mind map that grows from the central concept: 4-7 main branches, each with 2-3 short leaf nodes; node labels are 1-4 words.',
      'Each node carries a one-sentence detail shown when the learner taps it; branches use distinct colours that stay consistent between a branch and its leaves.',
      'The map reveals branch by branch in teaching order, and the learner can step forward, step back, and show the whole map.',
    ],
    widgetOutline: (concept) => ({ concept, diagramType: 'mindmap' }),
  },
};

export function lessonMethodPlan(id: LessonMethodId): LessonMethodPlan {
  return PLANS[id];
}

/** The full quality bar of a method's scene, one requirement per entry. */
export function lessonMethodBrief(id: LessonMethodId): string[] {
  return [...PLANS[id].brief, ...SHARED_BRIEF];
}

/**
 * The widget outline a scene carries for its method: the method's defaults
 * under whatever the outline model planned, plus the method tag. The tag is
 * what later steps key on: the content step turns it into the method's brief
 * ({@link withMethodBrief}), the classroom into a badge.
 */
export function methodWidgetOutline(
  id: LessonMethodId,
  concept: string,
  planned?: SceneOutline['widgetOutline'],
): WidgetOutline {
  return {
    ...PLANS[id].widgetOutline(concept),
    ...(planned ?? {}),
    ...(id === 'mindmap' ? { diagramType: 'mindmap' as const } : {}),
    lessonMethod: id,
  };
}

/**
 * The outline as the widget page writer should read it: a scene tagged with a
 * library method gains that method's quality bar as `teachingMethodRequirements`.
 * The key rides the open widget outline, so it reaches every widget prompt as
 * additional design requirements without a template change (see
 * `formatAdditionalWidgetRequirements`). Applied at content time rather than
 * stored, so a committed outline stays lean and a brief can improve without
 * touching stored runs. A scene without the tag is returned unchanged.
 */
export function withMethodBrief(outline: SceneOutline): SceneOutline {
  const id = outline.widgetOutline?.lessonMethod;
  if (outline.type !== 'interactive' || !isLessonMethodId(id) || !outline.widgetOutline) {
    return outline;
  }
  return {
    ...outline,
    widgetOutline: {
      ...outline.widgetOutline,
      teachingMethodRequirements: lessonMethodBrief(id),
    },
  };
}

/**
 * The teacher's method picks as one directive block for the outline model:
 * which scenes to plan, in which JSON shape, and how to arrange them. Empty
 * when no method was picked (the engine then keeps its own mix).
 */
export function lessonMethodsDirective(methods: readonly LessonMethodId[] | undefined): string {
  const picked = normalizeLessonMethods(methods ?? []);
  if (picked.length === 0) return '';
  const lines = picked.map((id, index) => {
    const plan = PLANS[id];
    return `${index + 1}. ${plan.label} — ${plan.outline}\n   Outline shape: ${plan.outlineShape}`;
  });
  const others = LESSON_METHODS.filter((method) => !picked.includes(method.id)).map(
    (method) => PLANS[method.id].label,
  );
  return [
    '',
    '',
    '## Lesson Methods (picked by the teacher from the methods library)',
    '',
    `The teacher chose ${picked.length === 1 ? 'this method' : `these ${picked.length} methods`}. Plan the lesson so that EACH one appears as exactly one scene of its own:`,
    '',
    ...lines,
    '',
    `Lesson size: plan at least ${picked.length * 2 + 2} scenes — an opening slide, then for each method a short teaching slide followed by that method's scene, then the closing quiz. This overrides any smaller scene count suggested elsewhere, unless a hard scene limit is given.`,
    '',
    'Arrangement rules:',
    '- Each picked method is ONE scene; never plan the same method twice, and never fold two methods into one scene.',
    '- Teach before the learner does: a short teaching slide introduces the idea a method scene then lets the learner explore, play, inspect, hear or map.',
    '- Never place two method scenes back to back when a teaching slide can sit between them; spread them across the lesson.',
    '- Give every method scene a different part of the lesson, so no two scenes repeat the same content.',
    '- Keep the closing quiz; the remaining scenes are teaching slides.',
    ...(others.length > 0
      ? [
          `- Do not plan scenes in methods the teacher did not pick (${others.join(', ')}), nor any other interactive widget type, unless the lesson cannot be taught without it.`,
        ]
      : []),
  ].join('\n');
}

/** The widget type a method's scene is generated as. */
/**
 * The scenes a lesson needs to give every picked method its own scene with a
 * teaching slide before it: an opening slide, a slide + scene per method, and
 * the closing quiz. Callers that cap a run's scenes (the curriculum flow)
 * raise their cap to this.
 */
export function scenesForMethods(count: number): number {
  return count > 0 ? count * 2 + 2 : 0;
}

export function methodWidgetType(id: LessonMethodId): NonNullable<SceneOutline['widgetType']> {
  return lessonMethod(id).widgetType;
}
