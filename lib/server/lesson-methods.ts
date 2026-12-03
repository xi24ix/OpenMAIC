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
import {
  LESSON_METHOD_SLOTS,
  lessonShapeFor,
  type LessonShapeScene,
} from '@/lib/lesson-methods/shape';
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

// The rules every interactive page follows (phone first, right-to-left
// layout, joined Arabic letters, instant feedback) are the lesson standard's
// widget contract (`lesson-standard.ts`), applied to every interactive scene
// whether or not a method was picked; a brief here is only what the method
// adds on top.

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
      'One scene that turns practice into a playable challenge built only from this lesson’s content. Place it after the concept it practises has been taught. Use gameType "puzzle" or "action" (or "strategy"/"card"), never "quiz": the lesson already ends with a quiz scene.',
    outlineShape:
      '{"type":"interactive","widgetType":"game","widgetOutline":{"gameType":"puzzle"|"action"|"strategy"|"card","challenge":"...","playerControls":["..."]}}',
    brief: [
      'A real game loop, not a styled quiz: 3 rounds or rooms of rising difficulty, a visible score, and a streak or lives counter.',
      'Every item comes from this lesson’s key points only; keep the items in ONE array at the top of the script so a teacher can edit them.',
      'After a wrong answer show the correct one with a one-sentence explanation before moving on; after a right answer celebrate briefly and add points.',
      'A visible timer or progress track, a final screen with the score and what to review, and a "play again" control that reshuffles.',
    ],
    widgetOutline: (concept) => ({ gameType: 'puzzle', concept, challenge: concept }),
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
      'One scene that is a short audio conversation between the teacher and a curious student about the lesson’s central idea, opening with an everyday question. It is the hook: it comes right after the opening slide.',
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
      'One scene that maps the whole lesson: the central concept with its main branches and their details, revealed branch by branch. It is the recap, right before the closing quiz.',
    outlineShape:
      '{"type":"interactive","widgetType":"diagram","widgetOutline":{"diagramType":"mindmap","concept":"...","nodeCount":12}}',
    brief: [
      'A mind map that grows from the central concept: 3-4 main branches, each with up to 2 short leaf nodes, 12 nodes at most in total (root included); node labels are 1-4 words.',
      'Each node carries a one-sentence detail shown when the learner taps it; branches use distinct colours that stay consistent between a branch and its leaves.',
      'The map reveals branch by branch in teaching order, and the learner can step forward, step back, and show the whole map.',
    ],
    widgetOutline: (concept) => ({ concept, diagramType: 'mindmap' }),
  },
};

export function lessonMethodPlan(id: LessonMethodId): LessonMethodPlan {
  return PLANS[id];
}

/**
 * The quality bar a method adds to its scene, one requirement per entry (the
 * lesson standard's widget contract comes on top, see `withLessonStandard`).
 */
export function lessonMethodBrief(id: LessonMethodId): string[] {
  return [...PLANS[id].brief];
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
 * The heading the directive opens with. The outline step reads it off the
 * requirement to know that methods were picked (the template then drops its
 * own widget quota): the directive rides the requirement text, see
 * `runRequirements`.
 */
export const LESSON_METHODS_DIRECTIVE_HEADING =
  '## Lesson Methods (picked by the teacher from the methods library)';

/** Whether a requirement carries the method directive. */
export function hasLessonMethodsDirective(requirement: string | undefined): boolean {
  return !!requirement?.includes(LESSON_METHODS_DIRECTIVE_HEADING);
}

/** One line of the planned lesson, as the directive lists it. */
function shapeLine(scene: LessonShapeScene): string {
  switch (scene.kind) {
    case 'hook':
      return scene.teaches
        ? 'Hook slide: one question from the learner’s own world and the lesson’s goals, then the one idea the next scene needs.'
        : 'Hook slide: one question from the learner’s own world and the lesson’s goals.';
    case 'teach':
      return 'Teaching slide: the one idea the next scene needs.';
    case 'recap':
      return 'Recap slide: gathers the whole lesson.';
    case 'quiz':
      return 'Closing quiz: 3-4 short questions, each with an explanation. Always the LAST scene.';
    case 'method': {
      const role = { hook: ' (the hook conversation)', recap: ' (the recap)', do: '' }[
        LESSON_METHOD_SLOTS[scene.method]
      ];
      return `${PLANS[scene.method].label}${role}.`;
    }
  }
}

/**
 * The teacher's method picks as one directive block for the outline model:
 * the scene each method becomes (and its JSON shape), and the whole lesson
 * scene by scene ({@link lessonShapeFor}). Empty when no method was picked
 * (the engine then keeps its own mix).
 */
export function lessonMethodsDirective(methods: readonly LessonMethodId[] | undefined): string {
  const picked = normalizeLessonMethods(methods ?? []);
  if (picked.length === 0) return '';
  const lines = picked.map(
    (id) =>
      `- ${PLANS[id].label} — ${PLANS[id].outline}\n  Outline shape: ${PLANS[id].outlineShape}`,
  );
  const shape = lessonShapeFor(picked);
  const others = LESSON_METHODS.filter((method) => !picked.includes(method.id)).map(
    (method) => PLANS[method.id].label,
  );
  return [
    '',
    '',
    LESSON_METHODS_DIRECTIVE_HEADING,
    '',
    picked.length === 1
      ? 'The teacher picked this method. It MUST appear EXACTLY ONCE, as one scene of its own:'
      : `The teacher picked these ${picked.length} methods. Each one MUST appear EXACTLY ONCE, as one scene of its own:`,
    '',
    ...lines,
    '',
    `Plan this lesson of ${shape.length} scenes, in this order:`,
    ...shape.map((scene, index) => `${index + 1}. ${shapeLine(scene)}`),
    '',
    'Rules:',
    '- Never plan a picked method twice, and never fold two methods into one scene.',
    ...(others.length > 0
      ? [
          `- Plan no other method from the library (${others.join(', ')}): every other scene is a teaching slide or the quiz. A domain widget (such as a code lab) only when the subject cannot be taught without it.`,
        ]
      : []),
    '- This overrides the template’s widget quota (its share of interactive scenes and its required simulation and game) and every widget-type preference elsewhere (selection guides, teaching-style biases): the picked list is the only source of interactive scenes.',
    '- If a hard scene limit is smaller, keep every method scene and the closing quiz, and drop teaching slides first.',
  ].join('\n');
}

/** The widget type a method's scene is generated as. */
export function methodWidgetType(id: LessonMethodId): NonNullable<SceneOutline['widgetType']> {
  return lessonMethod(id).widgetType;
}

export { scenesForMethods } from '@/lib/lesson-methods/shape';
