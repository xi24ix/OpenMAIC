/**
 * Outline: plan a course's scenes from the requirements, the material and
 * the research, streaming each scene outline as the model writes it. The
 * logic of 1.1.x's POST /api/generate/scene-outlines-stream; a run streams
 * the step's events to the browser.
 *
 * Interactive mode and the server-enabled task engine mode keep their own
 * prompt templates; standard generation is byte-identical to the generation
 * package's outline prompt. The stream is retried on the same model, then
 * once on the stage's fallback model, and every retry is reported as an event.
 */
import { attachedModelFallback, fallbackMaxOutputTokens } from '@/lib/ai/model-fallbacks';
import { callLLM, streamLLM } from '@/lib/ai/llm';
import {
  type FallbackResolution,
  shouldFallbackFor,
  logFallbackFired,
} from '@/lib/server/llm-fallback';
import { buildPrompt, PROMPT_IDS } from '@/lib/prompts';
import {
  formatImageDescription,
  formatImagePlaceholder,
  buildVisionUserContent,
  buildOutlinePrompt,
  uniquifyMediaElementIds,
  formatTeacherPersonaForPrompt,
} from '@openmaic/generation';
import type { AgentInfo } from '@openmaic/generation';
import { DEFAULT_LANGUAGE_DIRECTIVE } from '@openmaic/generation';
import {
  formatDesignDirective,
  normalizeDesignDirective,
  type DesignDirective,
} from '@openmaic/generation';
import { MAX_PDF_CONTENT_CHARS, MAX_VISION_IMAGES } from '@/lib/constants/generation';
import { prepareVisionImages } from '@/lib/server/generation/vision-images';
import { MAX_OUTLINE_SCENES, normalizeSceneOutlines } from '@/lib/server/generation/outline-schema';
import { nanoid } from 'nanoid';
import type {
  UserRequirements,
  PdfImage,
  SceneOutline,
  ImageMapping,
} from '@/lib/types/generation';
import { resolveServerGenerationCapabilities } from '@/lib/server/generation-capabilities';
import {
  isNonRetryableHostFailure,
  isProviderQuotaRefusal,
} from '@/lib/server/generation-run-hooks/runtime';
import { sortDocumentImagesForVision } from '@/lib/document/bundle';
import { resolveVocationalActive } from '@/lib/config/feature-flags';
import {
  lessonStandardOutlineDirective,
  lessonStandardSceneTarget,
} from '@/lib/server/lesson-standard';
import { hasLessonMethodsDirective } from '@/lib/server/lesson-methods';

import {
  StepAbortedError,
  StepRefusal,
  type OwnerStepContext,
  type StepContext,
  type StepLanguageModel,
  type WorkspaceStepContext,
} from './context';

// Stream attempts before the fallback round takes over (upstream 1.5's value:
// two retries = three attempts on the primary). The outline is the run's
// highest-leverage call — one flaky stream here shapes the whole lesson.
const MAX_STREAM_RETRIES = 2;
// Hard ceiling on the accumulated stream buffer. Legitimate outline JSON is
// small (tens of KB); anything past this is a runaway/degenerate generation
// and must not be allowed to grow the heap unbounded.
const MAX_OUTLINE_STREAM_BYTES = 512 * 1024;

/**
 * Extract the languageDirective from the streamed wrapper JSON.
 * Matches `"languageDirective":"<value>"` in partial JSON like:
 *   {"languageDirective":"Teach in English...","outlines":[...
 */
function extractLanguageDirective(buffer: string): string | null {
  // The directive is the first key of the wrapper object, so it can only ever
  // appear in the head of the buffer. Bound the scan to keep this O(1) per
  // streamed chunk — it is called on the full, growing buffer on every chunk,
  // which is otherwise O(n²) over the stream.
  const head = buffer.length > 8192 ? buffer.slice(0, 8192) : buffer;
  const match = head.match(/"languageDirective"\s*:\s*"((?:[^"\\]|\\.)*)"/);
  if (!match) return null;
  try {
    return JSON.parse(`"${match[1]}"`);
  } catch {
    return match[1];
  }
}

/**
 * Extract the courseTitle from the streamed wrapper JSON.
 * Same head-bound scan as `extractLanguageDirective` — the title is a
 * top-level key near the start of the wrapper object, so it only appears in
 * the buffer head. Returns the decoded title, or null if not yet streamed.
 */
const COURSE_TITLE_RE = /"courseTitle"\s*:\s*"((?:[^"\\]|\\.)*)"/;

// Normalize a captured title identically to the non-streaming parser
// (@openmaic/generation outline parser): ignore whitespace-only titles and cap
// length defensively so a hallucinating model cannot push a blank or unbounded
// value into the stage name. Returning null lets callers fall back / keep scanning.
function normalizeStreamedTitle(raw: string): string | null {
  let title: string;
  try {
    title = JSON.parse(`"${raw}"`);
  } catch {
    title = raw;
  }
  const normalized = title.trim();
  return normalized ? normalized.slice(0, 120) : null;
}

function extractCourseTitle(buffer: string): string | null {
  const head = buffer.length > 8192 ? buffer.slice(0, 8192) : buffer;
  const match = head.match(COURSE_TITLE_RE);
  return match ? normalizeStreamedTitle(match[1]) : null;
}

/**
 * Extract the designDirective from the streamed wrapper JSON. Unlike the two
 * string directives above, the directive is an object, so it is recovered by
 * a balanced-brace scan (string-aware) starting at its key. The scan re-runs
 * per chunk until found; it is bounded to the 16 KB head, where the wrapper
 * directives live — normal shape is `"designDirective":{...},"outlines":[`.
 */
const DESIGN_DIRECTIVE_KEY_RE = /"designDirective"\s*:\s*\{/;

function extractDesignDirective(buffer: string): DesignDirective | null {
  const head = buffer.length > 16384 ? buffer.slice(0, 16384) : buffer;
  const match = head.match(DESIGN_DIRECTIVE_KEY_RE);
  if (!match || match.index === undefined) return null;
  const start = match.index + match[0].length - 1;
  let depth = 0;
  let inString = false;
  let escaped = false;
  for (let i = start; i < head.length; i++) {
    const char = head[i];
    if (escaped) {
      escaped = false;
      continue;
    }
    if (char === '\\' && inString) {
      escaped = true;
      continue;
    }
    if (char === '"') inString = !inString;
    if (inString) continue;
    if (char === '{') depth++;
    else if (char === '}') {
      depth--;
      if (depth === 0) {
        try {
          const raw: unknown = JSON.parse(head.substring(start, i + 1));
          return normalizeDesignDirective(raw);
        } catch {
          return null;
        }
      }
    }
  }
  return null; // Object not complete in the head yet — scan again next chunk.
}

/**
 * Full-buffer fallback, run once after the stream completes: recovers a title
 * the model emitted after the `outlines` array or beyond the 8KB head window —
 * cases the head-bound `extractCourseTitle` scan would miss. Only invoked when
 * the streaming scan produced nothing, so the extra full-buffer regex is paid once.
 */
function extractCourseTitleFromComplete(buffer: string): string | null {
  const match = buffer.match(COURSE_TITLE_RE);
  return match ? normalizeStreamedTitle(match[1]) : null;
}

/**
 * Incremental JSON array parser.
 * Extracts complete top-level objects from a partially-streamed JSON array,
 * resuming from `scanFrom` (an index into `buffer`) so the growing buffer is
 * scanned only ONCE across the whole stream — O(n) total instead of O(n²).
 * Supports both a flat array `[{...},{...}]` and a wrapper object
 * `{"languageDirective":"...","outlines":[{...},{...}]}`, with or without a
 * markdown ```json fence (the array is located by content, not by stripping).
 * Returns newly found objects plus the index to resume scanning from next time.
 */
/**
 * The first `[` of `buffer` that is NOT inside a JSON string. A naive
 * `buffer.indexOf('[')` mislocates the outlines array when the wrapper's
 * earlier text (a language directive, a title) contains a `[`.
 */
function firstArrayStart(buffer: string): number {
  let inString = false;
  let escaped = false;
  for (let i = 0; i < buffer.length; i++) {
    const char = buffer[i];
    if (escaped) escaped = false;
    else if (char === '\\' && inString) escaped = true;
    else if (char === '"') inString = !inString;
    else if (char === '[' && !inString) return i;
  }
  return -1;
}

function extractNewOutlines(
  buffer: string,
  scanFrom: number,
): { outlines: SceneOutline[]; scanFrom: number } {
  const results: SceneOutline[] = [];

  let i: number;
  if (scanFrom > 0) {
    // Resume just past the last fully-parsed object (between array elements,
    // so not inside a string and at brace depth 0).
    i = scanFrom;
  } else {
    // Locate the outlines array opening once.
    const outlinesKeyIdx = buffer.indexOf('"outlines"');
    const arrayStart =
      outlinesKeyIdx >= 0 ? buffer.indexOf('[', outlinesKeyIdx) : firstArrayStart(buffer);
    if (arrayStart === -1) return { outlines: results, scanFrom: 0 };
    i = arrayStart + 1;
  }

  let depth = 0;
  let objectStart = -1;
  let inString = false;
  let escaped = false;
  let consumed = i; // index just past the last fully-parsed object

  for (; i < buffer.length; i++) {
    const char = buffer[i];

    if (escaped) {
      escaped = false;
      continue;
    }
    if (char === '\\' && inString) {
      escaped = true;
      continue;
    }
    if (char === '"') {
      inString = !inString;
      continue;
    }
    if (inString) continue;

    if (char === '{') {
      if (depth === 0) objectStart = i;
      depth++;
    } else if (char === '}') {
      depth--;
      if (depth === 0 && objectStart >= 0) {
        try {
          results.push(JSON.parse(buffer.substring(objectStart, i + 1)));
        } catch {
          // Incomplete or invalid JSON — skip
        }
        objectStart = -1;
        consumed = i + 1;
      }
    }
  }

  return { outlines: results, scanFrom: consumed };
}

function normalizeTaskEngineProceduralOutline(
  outline: SceneOutline,
  requirement: string,
): SceneOutline {
  const widgetOutline = outline.widgetOutline ?? {};

  return {
    ...outline,
    type: 'interactive',
    widgetType: 'procedural-skill',
    widgetOutline: {
      ...widgetOutline,
      procedureType: widgetOutline.procedureType ?? 'inspection',
      task: widgetOutline.task || requirement,
      tools:
        widgetOutline.tools && widgetOutline.tools.length > 0
          ? widgetOutline.tools
          : ['required PPE', 'task checklist'],
      steps:
        widgetOutline.steps && widgetOutline.steps.length > 0
          ? widgetOutline.steps
          : ['Confirm task conditions', 'Select required tools', 'Complete safety check'],
      successCriteria:
        widgetOutline.successCriteria && widgetOutline.successCriteria.length > 0
          ? widgetOutline.successCriteria
          : ['Required checks completed', 'Unsafe conditions are not ignored'],
      errorConsequences:
        widgetOutline.errorConsequences && widgetOutline.errorConsequences.length > 0
          ? widgetOutline.errorConsequences
          : ['Unsafe or incorrect actions require stopping and rechecking'],
    },
  };
}

function normalizeTaskEngineSlideOutline(outline: SceneOutline): SceneOutline {
  const normalized: SceneOutline = {
    ...outline,
    type: 'slide',
  };
  delete normalized.widgetType;
  delete normalized.widgetOutline;
  delete normalized.interactiveConfig;
  return normalized;
}

const ORDINARY_WIDGET_TYPES = new Set(['simulation', 'diagram', 'code', 'game', 'visualization3d']);

function normalizeTaskEngineOutline(outline: SceneOutline, requirement: string): SceneOutline {
  if (outline.type === 'slide') {
    return normalizeTaskEngineSlideOutline(outline);
  }

  if (outline.type === 'interactive' && outline.widgetType === 'procedural-skill') {
    return normalizeTaskEngineProceduralOutline(outline, requirement);
  }

  if (
    outline.type === 'interactive' &&
    outline.widgetType &&
    ORDINARY_WIDGET_TYPES.has(outline.widgetType)
  ) {
    return outline;
  }

  return normalizeTaskEngineSlideOutline(outline);
}

function sanitizeNonTaskEngineOutline(outline: SceneOutline): SceneOutline {
  if (outline.widgetType !== 'procedural-skill') {
    return outline;
  }

  const widgetOutline = { ...(outline.widgetOutline ?? {}) };
  delete widgetOutline.procedureType;
  delete widgetOutline.task;
  delete widgetOutline.tools;
  delete widgetOutline.steps;
  delete widgetOutline.successCriteria;
  delete widgetOutline.errorConsequences;

  // procedural-skill is gated behind taskEngineMode to protect ordinary MAIC generation.
  return {
    ...outline,
    type: 'interactive',
    widgetType: 'diagram',
    description: outline.description
      ? `${outline.description} Present this as a process or structure diagram.`
      : 'Present this topic as a process or structure diagram.',
    widgetOutline,
  };
}

function ensureUniqueOutlineId(outline: SceneOutline, usedIds: Set<string>): SceneOutline {
  const candidate = typeof outline.id === 'string' && outline.id.trim() ? outline.id : undefined;
  if (candidate && !usedIds.has(candidate)) {
    usedIds.add(candidate);
    return outline;
  }

  let id = nanoid();
  while (usedIds.has(id)) {
    id = nanoid();
  }
  usedIds.add(id);
  return { ...outline, id };
}

export interface OutlineInput {
  requirements: UserRequirements;
  pdfText?: string;
  pdfImages?: PdfImage[];
  imageMapping?: ImageMapping;
  researchContext?: string;
  /** Course-design skill guidance, appended to the teacher context. */
  skillContext?: string;
  agents?: AgentInfo[];
  /** The scene-outlines-stream stage's model. */
  model: StepLanguageModel;
  /**
   * The caller's scene-count budget, rendered into the templates' Scene Count
   * section. The run still trims to it after the intro explosion; the target
   * makes the plan fit instead of losing its tail scenes.
   */
  maxScenes?: number;
  /**
   * Whether the outline may plan generated images and videos, as far as the
   * caller is concerned (default true). It only opts out: the workspace's
   * image and video slots decide whether media is offered at all.
   */
  allowImageGeneration?: boolean;
  allowVideoGeneration?: boolean;
}

/** The prompts and attachments one outline generation streams from. */
export interface PreparedOutline {
  model: StepLanguageModel;
  requirement: string;
  taskEngineMode: boolean;
  prompts: { system: string; user: string };
  /** The images attached to the prompt, resolved to data URLs or concrete URLs. */
  visionImages?: Array<{ id: string; src: string; width?: number; height?: number }>;
}

/** What the outline step reports while the model writes. */
export type OutlineEvent =
  | { type: 'languageDirective'; data: string }
  | { type: 'courseTitle'; data: string }
  | { type: 'designDirective'; data: string }
  | { type: 'outline'; data: SceneOutline; index: number }
  /** A retry of the stream; `fallback` names the fallback model when it switched to one. */
  | { type: 'retry'; attempt: number; maxAttempts: number; fallback?: string };

export interface OutlineResult {
  outlines: SceneOutline[];
  languageDirective: string;
  courseTitle: string | undefined;
  /** Formatted per-course design directive; formatted fallback when the outline stage produced none. */
  designDirective?: string;
  taskEngineMode: boolean;
}

export type OutlineRefusal = 'prompt-unavailable';

/** Every attempt failed to produce an outline; the message is the last failure. */
export class OutlineGenerationError extends Error {
  constructor(message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = 'OutlineGenerationError';
  }
}

/**
 * Build the outline prompts: resolve the vision images, read whether the
 * slots offer media, and pick the template for the mode.
 */
async function prepareOutline(
  input: OutlineInput,
  ctx: OwnerStepContext & WorkspaceStepContext,
): Promise<PreparedOutline> {
  const { pdfText, pdfImages, imageMapping, researchContext, agents, model } = input;
  const { modelInfo, modelString } = model;
  // A short free-prompt request gets one bounded enrichment pass into a
  // structured teaching brief before the outline prompt is built (see
  // enrichRequirement). Prepared requirements — the curriculum picker's —
  // are already grounded and pass through untouched.
  const requirements: UserRequirements =
    input.requirements.requirementPrepared === true
      ? input.requirements
      : {
          ...input.requirements,
          requirement: await enrichRequirement(input.requirements.requirement, model, ctx),
        };

  // Build user profile string for language inference context
  const userProfileText =
    requirements.userNickname || requirements.userBio
      ? `## Student Profile\n\nStudent: ${requirements.userNickname || 'Unknown'}${requirements.userBio ? ` — ${requirements.userBio}` : ''}\n\nConsider this student's background when designing the course. Adapt difficulty, examples, and teaching approach accordingly.\n\n---`
      : '';

  // Detect vision capability
  const hasVision = !!modelInfo?.capabilities?.vision;

  // Build prompt (same logic as generateSceneOutlinesFromRequirements)
  let availableImagesText = 'No images available';
  let visionImages: PreparedOutline['visionImages'];
  // N3: the RESOLVED slice, threaded into the standard buildOutlinePrompt
  // branch below. The vision resolution drops images the server cannot
  // resolve; the standard branch must rebuild its placeholder text from the
  // same resolved set so a dropped image drops its text mention AND its
  // attachment there too.
  let resolvedPdfImages: PdfImage[] | undefined;
  let resolvedImageMapping: ImageMapping | undefined;

  if (pdfImages && pdfImages.length > 0) {
    if (hasVision && imageMapping) {
      // Vision mode: split into vision images (first N) and text-only (rest)
      const sortedImages = sortDocumentImagesForVision(pdfImages);
      const allWithSrc = sortedImages.filter((img) => imageMapping[img.id]);
      const visionSlice = allWithSrc.slice(0, MAX_VISION_IMAGES);
      const textOnlySlice = allWithSrc.slice(MAX_VISION_IMAGES);
      const noSrcImages = sortedImages.filter((img) => !imageMapping[img.id]);

      // Server-backed transport: `imageMapping` values are allocated asset
      // ids, so the vision srcs reach here as ids. Resolve them to the same
      // bytes the base64 path would send BEFORE prompt assembly, keeping the
      // vision prompt byte-identical in both modes (RFC #1153 part 2 B). An
      // id the server cannot resolve is dropped here, so the placeholder
      // text below never promises an image that will not be attached.
      // Preparation (decode + re-encode) bounds each attachment to the
      // provider's payload: an image that cannot fit is dropped the same way,
      // keeping the `[see attached]` promises honest.
      const resolvedVisionImages = await prepareVisionImages(
        await ctx.resolveVisionImages(
          visionSlice.map((img) => ({
            id: img.id,
            src: imageMapping[img.id],
            ...(img.width !== undefined ? { width: img.width } : {}),
            ...(img.height !== undefined ? { height: img.height } : {}),
          })),
        ),
        ctx.log,
      );
      const resolvedIds = new Set(resolvedVisionImages.map((img) => img.id));
      const visionImageById = new Map(sortedImages.map((img) => [img.id, img] as const));
      const visionDescriptions = resolvedVisionImages.map((img) =>
        formatImagePlaceholder(visionImageById.get(img.id) ?? { ...img, pageNumber: 1, src: '' }),
      );
      const textDescriptions = [...textOnlySlice, ...noSrcImages].map((img) =>
        formatImageDescription(img),
      );
      availableImagesText = [...visionDescriptions, ...textDescriptions].join('\n');

      visionImages = resolvedVisionImages.map((img) => ({
        id: img.id,
        src: img.src,
        ...(img.width !== undefined ? { width: img.width } : {}),
        ...(img.height !== undefined ? { height: img.height } : {}),
      }));

      // N3: the standard branch (buildOutlinePrompt) rebuilds its own
      // placeholder text from pdfImages × imageMapping — feed it the RESOLVED
      // set: unresolvable vision images removed from the slice and a mapping
      // naming only the resolved ids, so its `[see attached]` promises match
      // the attachments this step attaches exactly.
      const visionSliceIds = new Set(visionSlice.map((img) => img.id));
      resolvedPdfImages = pdfImages.filter(
        (img) => !visionSliceIds.has(img.id) || resolvedIds.has(img.id),
      );
      resolvedImageMapping = Object.fromEntries(
        Object.entries(imageMapping).filter(([id]) => resolvedIds.has(id)),
      );
      // Shift-in is IMPOSSIBLE here by construction (unlike the scene-content
      // step's re-slice): `visionImages` — the ONLY attachments this step
      // sends — IS the resolved slice, resolved once from the original
      // `visionSlice` and never re-sliced, so a dropped image admits NO new
      // image into the attachments; and `resolvedImageMapping` names only
      // the resolved slice's ids, so the standard branch's `[see attached]`
      // text matches the attachments exactly (images beyond the slice and
      // no-src images keep plain descriptions because their mapping entries
      // are stripped).
    } else {
      // Text-only mode: full descriptions
      availableImagesText = pdfImages.map((img) => formatImageDescription(img)).join('\n');
    }
  }

  // Build media snippet conditions based on enabled flags.
  // The workspace's image and video slots decide whether the outline may
  // plan media (the same facts the generation pipeline and the capabilities
  // endpoint read). The caller may still opt out; it never turns on what the
  // slots do not offer.
  const capabilities = await resolveServerGenerationCapabilities(ctx.workspaceId);
  const imageGenerationEnabled =
    capabilities.imageGeneration && input.allowImageGeneration !== false;
  const videoGenerationEnabled =
    capabilities.videoGeneration && input.allowVideoGeneration !== false;
  const mediaGenerationEnabled = imageGenerationEnabled || videoGenerationEnabled;
  const hasSourceImages = (pdfImages?.length ?? 0) > 0;

  // Check if Interactive Mode or server-enabled Task Engine mode is enabled.
  const interactiveMode = requirements.interactiveMode ?? false;
  const taskEngineMode = resolveVocationalActive(requirements);

  // Build teacher context from agents (if available), the lesson standard
  // (the platform's default lesson method: arc, size, theme) and any selected
  // course-design skills, which come last so a skill can refine the standard.
  // The vocational task engine plans procedures to its own template's shape,
  // so the standard's arc stays out of it.
  const teacherContext = [
    formatTeacherPersonaForPrompt(agents),
    taskEngineMode ? undefined : lessonStandardOutlineDirective(),
    input.skillContext?.trim(),
  ]
    .filter(Boolean)
    .join('\n\n');
  // Standard outline generation is byte-identical to the package path. The
  // two app-only modes retain their own templates but share the same inputs.
  // The standard branch receives the N3 RESOLVED slice (unresolvable vision
  // The caller's scene-count target, so the model plans a course that fits
  // the budget the run enforces later (the fit trims trailing scenes — the
  // summary and the quiz — so an over-budget plan loses its tail).
  // A budget above the lesson standard's size is a ceiling, not a target.
  const sceneCountTarget = lessonStandardSceneTarget(input.maxScenes, MAX_OUTLINE_SCENES);

  // images removed, mapping naming only resolved ids) so its placeholder
  // text never promises an image this step will not attach.
  let prompts: { system: string; user: string } | null = buildOutlinePrompt(requirements, {
    pdfText,
    pdfImages: resolvedPdfImages ?? pdfImages,
    visionEnabled: hasVision,
    imageMapping: resolvedImageMapping ?? imageMapping,
    imageGenerationEnabled,
    videoGenerationEnabled,
    researchContext,
    teacherContext,
    sceneCountTarget,
  });

  if (taskEngineMode || interactiveMode) {
    const promptId = taskEngineMode
      ? PROMPT_IDS.TASK_ENGINE_OUTLINES
      : PROMPT_IDS.INTERACTIVE_OUTLINES;
    prompts = buildPrompt(promptId, {
      requirement: requirements.requirement,
      pdfContent: pdfText ? pdfText.substring(0, MAX_PDF_CONTENT_CHARS) : 'None',
      availableImages: availableImagesText,
      researchContext: researchContext || 'None',
      hasSourceImages,
      imageEnabled: imageGenerationEnabled,
      videoEnabled: videoGenerationEnabled,
      mediaEnabled: mediaGenerationEnabled,
      sceneCountTarget,
      teacherContext,
      userProfile: userProfileText,
      // Picked lesson methods decide the interactive scenes: the template's
      // widget quota gives way to the directive the requirement carries.
      lessonMethodsPicked: hasLessonMethodsDirective(requirements.requirement),
    });
  }

  if (!prompts) {
    throw new StepRefusal<OutlineRefusal>('prompt-unavailable', 'Prompt template not found');
  }

  ctx.log.info(
    `Generating outlines: "${requirements.requirement.substring(0, 50)}" [model=${modelString}]`,
  );

  return {
    model,
    requirement: requirements.requirement,
    taskEngineMode,
    prompts,
    ...(visionImages ? { visionImages } : {}),
  };
}

/**
 * Stream the outline generation: report the language directive, the course
 * title and each outline as they appear, retry an empty or failed stream, and
 * return the outlines, or throw OutlineGenerationError when every attempt
 * failed (StepAbortedError when the caller went away).
 */
async function streamOutlines(
  prepared: PreparedOutline,
  ctx: StepContext<OutlineEvent>,
): Promise<OutlineResult> {
  const { model, prompts, visionImages, taskEngineMode, requirement } = prepared;
  const { model: languageModel, modelInfo, thinkingConfig } = model;
  const { log, signal } = ctx;
  const emit = (event: OutlineEvent) => ctx.emit?.(event);

  // Retryable-failure fallback: after the same-model retries are
  // exhausted, retry once on the stage's configured fallback model.
  let streamParams = visionImages?.length
    ? {
        model: languageModel,
        system: prompts.system,
        messages: [
          {
            role: 'user' as const,
            content: buildVisionUserContent(prompts.user, visionImages),
          },
        ],
        maxOutputTokens: modelInfo?.outputWindow,
        // Tear down the upstream LLM request when the caller goes away,
        // instead of letting it run to completion for nobody.
        abortSignal: signal,
        // The outline step owns the retry budget below; disable the SDK's
        // per-stream retries so one retry cannot multiply into three requests.
        maxRetries: 0,
      }
    : {
        model: languageModel,
        system: prompts.system,
        prompt: prompts.user,
        maxOutputTokens: modelInfo?.outputWindow,
        abortSignal: signal,
        // Keep network retries inside the explicit, bounded outline policy.
        maxRetries: 0,
      };
  let fellBack = false;
  // Shared decision (shared retryable-error + empty-output check) and the
  // shared log line live in lib/server/llm-fallback.ts — one place, same
  // semantics as the non-streaming callLLM path.
  const maybeFallback = async (error: unknown, text?: string): Promise<boolean> => {
    if (fellBack) return false;
    // The fallback only protects primaries the SERVER resolved (routed
    // stage or server-configured provider). A client-supplied x-model
    // with a garbage key must never be allowed to burn the operator's
    // fallback key by failing on purpose.
    if (!model.serverManaged) {
      log.warn('Outline fallback skipped: the model was not server-resolved');
      return false;
    }
    if (!shouldFallbackFor(error, text)) {
      log.warn('Outline fallback skipped: the failure is not fallback-worthy', {
        message: error instanceof Error ? error.message : String(error ?? ''),
      });
      return false;
    }
    let fallback: FallbackResolution | null | undefined;
    try {
      // The slot's own fallback: the model came from a capability slot.
      fallback = await attachedModelFallback(languageModel)?.();
    } catch (attachError) {
      // Misconfigured fallback provider — keep the real error instead of
      // surfacing e.g. "API key required for provider: …" to the caller.
      log.warn('Outline fallback unavailable: the fallback model failed to resolve', attachError);
      return false;
    }
    if (!fallback) {
      log.warn('Outline fallback unavailable: the slot carries no fallback model');
      return false;
    }
    // The caller's output cap belongs to the primary model: clamp it to what
    // the fallback itself can produce, so its stream cannot be cut mid-JSON.
    streamParams = {
      ...streamParams,
      model: fallback.model,
      maxOutputTokens: fallbackMaxOutputTokens(streamParams.maxOutputTokens, fallback.outputWindow),
    };
    fellBack = true;
    logFallbackFired(
      'scene-outlines-stream',
      error,
      model.modelString ?? '?',
      fallback.modelString,
    );
    emit({
      type: 'retry',
      attempt: MAX_STREAM_RETRIES + 1,
      maxAttempts: MAX_STREAM_RETRIES + 1,
      fallback: fallback.modelString,
    });
    return true;
  };

  let parsedOutlines: SceneOutline[] = [];
  let languageDirective: string | null = null;
  let courseTitle: string | null = null;
  let designDirective: DesignDirective | null = null;
  let lastError: string | undefined;
  let lastCause: unknown;

  for (
    let attempt = 1;
    attempt <= MAX_STREAM_RETRIES + 1 && !(fellBack && attempt > 1);
    attempt++
  ) {
    lastCause = undefined;
    try {
      let fullText = '';
      // In UTF-8 bytes, the unit of the cap (and of the outline normalizer's).
      let fullTextBytes = 0;
      let scanFrom = 0;
      parsedOutlines = [];
      languageDirective = null;
      courseTitle = null;
      designDirective = null;
      const usedOutlineIds = new Set<string>();
      // Consume the FULL stream, not just textStream: errors that
      // happen before the stream starts (a 401, an invalid key) and
      // the finish reason (content-filter) are surfaced as stream
      // parts, NOT as throws — with textStream alone they silently
      // look like an empty response and would reach the empty-output
      // fallback path.
      let streamError: unknown = undefined;
      let finishReason: string | undefined = undefined;
      // This step retries and falls back itself (maybeFallback).
      const fullStream = streamLLM(streamParams, 'scene-outlines-stream', thinkingConfig, {
        enabled: false,
      }).fullStream;

      for await (const part of fullStream) {
        // Stop doing work the moment the caller goes away — otherwise
        // generation keeps running and buffering for nobody.
        if (signal?.aborted) throw new StepAbortedError();

        if (part.type === 'error') {
          streamError = part.error;
          continue;
        }
        if (part.type === 'finish') {
          finishReason = part.finishReason;
          continue;
        }
        if (part.type !== 'text-delta') continue;
        const chunk = part.text;

        fullText += chunk;
        fullTextBytes += Buffer.byteLength(chunk, 'utf8');

        if (fullTextBytes > MAX_OUTLINE_STREAM_BYTES) {
          log.warn(
            `Outline stream exceeded ${MAX_OUTLINE_STREAM_BYTES} bytes (bytes=${fullTextBytes}); stopping read and finalizing with ${parsedOutlines.length} outline(s)`,
          );
          break;
        }

        // Try to extract language directive early
        if (!languageDirective) {
          languageDirective = extractLanguageDirective(fullText);
          if (languageDirective) emit({ type: 'languageDirective', data: languageDirective });
        }

        // Try to extract course title early (same pattern as languageDirective)
        if (!courseTitle) {
          courseTitle = extractCourseTitle(fullText);
          if (courseTitle) emit({ type: 'courseTitle', data: courseTitle });
        }

        // Try to extract the design directive early (balanced scan, per chunk
        // until its object closes in the head window)
        if (!designDirective) {
          designDirective = extractDesignDirective(fullText);
          if (designDirective) {
            emit({ type: 'designDirective', data: formatDesignDirective(designDirective) });
          }
        }

        // Try to extract new outlines from the accumulated text,
        // resuming the scan from where the previous chunk left off.
        const { outlines: newOutlines, scanFrom: nextScanFrom } = extractNewOutlines(
          fullText,
          scanFrom,
        );
        scanFrom = nextScanFrom;
        for (const outline of newOutlines) {
          if (parsedOutlines.length >= MAX_OUTLINE_SCENES) break;
          // Ensure ID and order
          const enrichedBase = {
            ...outline,
            order: parsedOutlines.length + 1,
          };
          const normalized = taskEngineMode
            ? normalizeTaskEngineOutline(enrichedBase, requirement)
            : sanitizeNonTaskEngineOutline(enrichedBase);
          const enriched = ensureUniqueOutlineId(normalized, usedOutlineIds);
          parsedOutlines.push(enriched);
          emit({ type: 'outline', data: enriched, index: parsedOutlines.length - 1 });
        }
        if (parsedOutlines.length >= MAX_OUTLINE_SCENES) {
          log.warn(
            `Outline reached ${MAX_OUTLINE_SCENES} scenes; stopping read and finalizing with them`,
          );
          break;
        }
      }

      // A host failure no retry helps fails the step as it is, even after
      // some outlines streamed: they are not the outline the model meant.
      if (streamError !== undefined && isNonRetryableHostFailure(streamError)) throw streamError;

      // Validate: got outlines the run can commit?
      if (parsedOutlines.length > 0) {
        if (!courseTitle) {
          // The head-bound streaming scan can miss a title the model
          // placed after the outlines array or past the 8KB head window;
          // recover it from the now-complete response before finalizing.
          courseTitle = extractCourseTitleFromComplete(fullText);
        }
        // The step commits one normal form: an outline the run refuses
        // (every entry a fragment the repair dropped, the size over the
        // cap) is not one, so it is retried here with the empty-output
        // cadence instead of pausing the run on an unusable stream. The
        // repair pass keeps the usable scenes; what is left unusable a
        // fresh attempt may write correctly. An attempt that dropped
        // entries is retried for the same reason: usable scenes may have
        // survived, but the streamed outline was still not the one the
        // model meant — the drift shapes the strict pass discarded (an
        // unwrapped intro draft, a bare MediaGeneration) signal a broken
        // schema, and a fresh attempt may carry the scenes complete. When
        // no roll remains, this step's final commit below recovers what
        // the repair can.
        const check = normalizeSceneOutlines(parsedOutlines);
        if (check.ok && check.value.length === parsedOutlines.length) {
          parsedOutlines = check.value;
          break;
        }
        if (check.ok) {
          lastError = `The generated outline kept ${check.value.length} of ${parsedOutlines.length} streamed entries; the missing ones were fragments`;
          log.warn(`Outlines attempt ${attempt}: ${lastError}`);
        } else {
          lastError = `The generated outline is unusable: ${check.message}`;
          log.warn(`Outlines attempt ${attempt}: ${lastError}`);
        }
      }

      // Classify before treating anything as an "empty output": a
      // stream error (a 401 that failed before the stream started) is
      // a real failure that must surface to the caller, and a
      // content-filter finish is a safety refusal — neither may reach
      // the empty-output fallback path.
      if (streamError !== undefined) {
        // Thrown and streamed failures share the same retry/fallback decision.
        throw streamError;
      } else if (finishReason === 'content-filter') {
        lastError = 'LLM response blocked by content filter';
        log.warn(
          `Outlines attempt ${attempt}: content-filter finish — not retrying, not falling back`,
        );
        break;
      } else {
        // Streamed but unusable, or empty — both retry here with the same
        // cadence. A streamed outline already left its specific message in
        // `lastError`; an empty one gets the parse/empty message.
        const unusable = parsedOutlines.length > 0;
        if (!unusable) {
          lastError = fullText.trim()
            ? 'LLM response could not be parsed into outlines'
            : 'LLM returned empty response';
        }
        log.warn(
          `Outlines attempt ${attempt} diagnostics: textLen=${fullText.length}, outlines=${parsedOutlines.length}, languageDirective=${languageDirective ? 'yes' : 'no'}, preview=${JSON.stringify(fullText.slice(0, 240))}`,
        );

        // The fallback round is the last attempt: it is not retried.
        if (!fellBack && attempt <= MAX_STREAM_RETRIES) {
          log.warn(
            `${unusable ? 'Unusable outlines' : 'Empty outlines'} (attempt ${attempt}/${MAX_STREAM_RETRIES + 1}), retrying...`,
          );
          // Report that a retry is happening
          emit({ type: 'retry', attempt, maxAttempts: MAX_STREAM_RETRIES + 1 });
        } else if (await maybeFallback(undefined, unusable ? '' : fullText)) {
          // Same-model retries exhausted and the response was unusable or
          // empty: retry once on the fallback model (loop is re-entered
          // via attempt reset below).
          //
          // An unusable outline qualifies as an empty usable output — it
          // counts as emptiness to `shouldFallbackFor`, so the fallback
          // model gets the roll a stream of fragments would otherwise
          // never earn (an unusable outline is not empty TEXT).
          attempt = 0;
          continue;
        }
      }
    } catch (error) {
      // The caller went away (AbortError from the propagated signal):
      // stop immediately, don't burn retries re-running generation.
      if (signal?.aborted) throw new StepAbortedError();
      if (isNonRetryableHostFailure(error)) throw error;
      lastCause = error;
      lastError = error instanceof Error ? error.message : String(error);
      log.warn(
        `Outlines stream error detail (attempt ${attempt}/${MAX_STREAM_RETRIES + 1}): ${lastError}`,
      );

      // No retry of this model serves an exhausted quota, and the fallback
      // round is the last attempt.
      if (!isProviderQuotaRefusal(error) && !fellBack && attempt <= MAX_STREAM_RETRIES) {
        log.warn(`Stream error (attempt ${attempt}/${MAX_STREAM_RETRIES + 1}), retrying...`, error);
        emit({ type: 'retry', attempt, maxAttempts: MAX_STREAM_RETRIES + 1 });
        continue;
      }

      // Same-model retries exhausted or skipped: retry once on the fallback
      // model when the failure allows it.
      if (await maybeFallback(error)) {
        attempt = 0;
        continue;
      }
      break;
    }
  }

  if (parsedOutlines.length === 0) {
    // All retries exhausted, no outlines produced
    log.error(`Outline generation failed: ${lastError}`);
    throw new OutlineGenerationError(lastError || 'Failed to generate outlines', {
      cause: lastCause,
    });
  }

  // The step's result is the normal form the run commits. Streams the loop
  // accepted with a check guarantee it; a stream that reaches the commit
  // bound (a content-filter finish, retries and fallback spent, or an
  // attempt the rolls could not replace and whose strict pass dropped
  // entries) falls one step further: the last-resort repair reroutes the
  // drift shapes it can — the unwrapped animation-explainer draft, the
  // bare MediaGeneration — into the scenes they meant to be, keeping
  // everything the strict pass kept. One recovered intro beats a run that
  // never starts; nothing recoverable fails with why.
  const strict = normalizeSceneOutlines(parsedOutlines);
  if (strict.ok && strict.value.length === parsedOutlines.length) {
    parsedOutlines = strict.value;
  } else {
    const salvaged = normalizeSceneOutlines(parsedOutlines, { lastResort: true });
    if (salvaged.ok) {
      const streamed = parsedOutlines.length;
      const strictKept = strict.ok ? strict.value.length : 0;
      parsedOutlines = salvaged.value;
      log.warn(
        strict.ok
          ? `Outline repair after the rolls: the last-resort repair kept ${salvaged.value.length} of ${streamed} streamed entries (the strict pass kept ${strictKept})`
          : `Outline salvage after the last roll: the last-resort repair yielded ${salvaged.value.length} usable scene(s)`,
      );
    } else if (strict.ok) {
      parsedOutlines = strict.value;
    } else {
      log.error(`Outline generation failed: ${strict.message}`);
      throw new OutlineGenerationError(`The generated outline is unusable: ${strict.message}`, {
        cause: lastCause,
      });
    }
  }

  return {
    // Replace sequential gen_img_N/gen_vid_N with globally unique IDs
    outlines: uniquifyMediaElementIds(parsedOutlines),
    languageDirective: languageDirective || DEFAULT_LANGUAGE_DIRECTIVE,
    courseTitle: courseTitle || undefined,
    designDirective: formatDesignDirective(designDirective),
    taskEngineMode,
  };
}

/** Prepare and stream one outline generation. */
export async function generateOutlines(
  input: OutlineInput,
  ctx: OwnerStepContext<OutlineEvent> & WorkspaceStepContext<OutlineEvent>,
): Promise<OutlineResult> {
  return streamOutlines(await prepareOutline(input, ctx), ctx);
}

/** The longest free-prompt requirement the enrichment still bothers with: a longer one already carries structure. */
const ENRICHMENT_MAX_REQUIREMENT_CHARS = 800;
/**
 * The one-shot enrichment call's deadline; the raw requirement is the
 * fallback, so failing is free. It sits on the critical path before the
 * outline, so it is kept short, and it holds: the call has no model fallback
 * that could run past it.
 */
export const ENRICHMENT_TIMEOUT_MS = 8_000;
const ENRICHMENT_SYSTEM = `You turn a short lesson request into a compact teaching brief for a lesson-outline planner. Answer with 4 short labeled lines, nothing else:
OBJECTIVE: what the learner will be able to do after the lesson (one sentence)
TOPICS: 3-5 sub-topics to cover, comma-separated, in teaching order
ENGAGEMENT: one concrete interactive/visual idea that fits the subject (what the learner selects, moves, builds or watches move)
TONE: one sentence on tone and level for the audience.
Write in the same language as the request. Never invent facts, curriculum standards or brand names. Never answer with anything but the four lines.`;

/**
 * One bounded requirement-enrichment call for SHORT free-prompt requests: the
 * outline planner does far better from a structured brief ("objective, topics,
 * engagement, tone") than from a one-liner like "علمني الجاذبية". Skipped for
 * prepared requirements (the curriculum picker already grounds them), for long
 * ones (structure already present), and on any failure — the raw requirement
 * is the fallback, so the step can never become worse at generating because
 * of this call. One attempt, no retries: the outline's own retry budget is
 * what protects the run, and doubling it here would double the outline's
 * worst case for a nice-to-have. No model fallback either: a fallback round
 * would start after the deadline aborted the primary (with a fresh signal),
 * so the cap would not hold and the call would run twice.
 */
export async function enrichRequirement(
  requirement: string,
  model: StepLanguageModel,
  ctx: OwnerStepContext & WorkspaceStepContext,
): Promise<string> {
  const raw = requirement.trim();
  if (raw.length >= ENRICHMENT_MAX_REQUIREMENT_CHARS) return requirement;
  const { log, signal } = ctx;
  const startedAt = Date.now();
  try {
    const timeout = AbortSignal.timeout(ENRICHMENT_TIMEOUT_MS);
    const abortSignal = signal ? AbortSignal.any([signal, timeout]) : timeout;
    const result = await callLLM(
      {
        model: model.model,
        system: ENRICHMENT_SYSTEM,
        prompt: raw,
        maxOutputTokens: 400,
        abortSignal,
        maxRetries: 0,
        temperature: 0.4,
      },
      'outline-requirement-enrichment',
      undefined,
      undefined,
      { enabled: false },
    );
    const text = (result.text ?? '').trim();
    if (!text || text.length > 2_000 || /^(OBJECTIVE|TOPICS)/i.test(text) === false) {
      // Not the four-line shape (a refusal, chatter, a wrong language wrapper):
      // the raw requirement is safer than a malformed brief.
      log.warn(
        `Requirement enrichment skipped: the answer did not fit the brief shape (textLen=${text.length})`,
      );
      return requirement;
    }
    log.info(`Requirement enriched in ${Date.now() - startedAt}ms (textLen=${text.length})`);
    return `## Teaching Brief (auto-prepared from the request)\n\n${text}\n\n## Original Request\n\n${raw}`;
  } catch (error) {
    log.warn('Requirement enrichment skipped:', error);
    return requirement;
  }
}
