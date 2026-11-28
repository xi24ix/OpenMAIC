/**
 * The sample-lesson kit: everything a lesson definition
 * (`content/sample-lessons/<slug>/lesson.mjs`) builds its scenes with, and the
 * build that turns a definition into the persisted document the workspace
 * seeds (`public/sample-lessons/<slug>/ar.json`).
 *
 * The author's guide is `content/sample-lessons/README.md`.
 *
 * Narration: every spoken line (a `speech(...)` action, a podcast turn) gets a
 * file name derived from its voice and text, `audio/<sha256(voice\ntext)[:16]>.mp3`,
 * stamped on the action as both `audioId` and `audioUrl` (the legacy pair the
 * classroom's audio player resolves a static URL through, the same pair the
 * agent runtime stamps, see `lib/server/agent-runtime/scene-tts.ts`). The
 * audio itself comes from `synthesize-audio.mjs`.
 */
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

import {
  PODCAST_COHOST_VOICE,
  podcastWidgetConfig,
  renderPodcastHtml,
} from '../../packages/@openmaic/generation/dist/podcast.js';

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../..');
export const CONTENT = join(ROOT, 'content/sample-lessons');
export const PUBLIC = join(ROOT, 'public/sample-lessons');

/**
 * A fixed timestamp: the seed re-keys ids and times per owner, and a stable
 * file keeps rebuilds diff-free.
 */
export const NOW = 1795824000000;

/** The co-host voice when neither the lesson nor the environment names one. */
const DEFAULT_COHOST_VOICE = 'default';

// ── Environment (voice ids, the Fish key) ──

function parseEnvFile(path) {
  if (!existsSync(path)) return {};
  const out = {};
  for (const line of readFileSync(path, 'utf8').split(/\r?\n/)) {
    const match = /^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/.exec(line);
    if (!match) continue;
    let value = match[2];
    if (/^(['"]).*\1$/.test(value)) value = value.slice(1, -1);
    else value = value.replace(/\s+#.*$/, '');
    out[match[1]] = value;
  }
  return out;
}

/** The main checkout's root when this one is a git worktree (where `.env*` live). */
function mainCheckout() {
  try {
    const common = execFileSync(
      'git',
      ['rev-parse', '--path-format=absolute', '--git-common-dir'],
      {
        cwd: ROOT,
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'ignore'],
      },
    ).trim();
    return dirname(common);
  } catch {
    return ROOT;
  }
}

let envCache = null;
/**
 * `process.env` first, then `.env.local` and `.env` of this checkout and of the
 * main checkout (a worktree has none of its own). Values are never printed.
 */
export function sampleEnv() {
  if (envCache) return envCache;
  const roots = [...new Set([ROOT, mainCheckout()])];
  const files = roots.flatMap((root) => [join(root, '.env.local'), join(root, '.env')]);
  const merged = {};
  for (const file of files.reverse()) Object.assign(merged, parseEnvFile(file));
  for (const [key, value] of Object.entries(process.env)) if (value) merged[key] = value;
  envCache = merged;
  return merged;
}

/** The narrator and co-host voice ids of a lesson. */
export function lessonVoices(definition) {
  const env = sampleEnv();
  const narrator = definition.voices?.narrator || env.FISH_VOICE_ID;
  if (!narrator) {
    throw new Error(
      `[${definition.slug}] no narrator voice: set FISH_VOICE_ID (.env.local) or the lesson's voices.narrator`,
    );
  }
  const cohost = definition.voices?.cohost || env.SAMPLE_COHOST_VOICE_ID || DEFAULT_COHOST_VOICE;
  return { narrator, cohost };
}

/** The deterministic file name of one spoken line. */
export function audioFileName(voice, text) {
  return `${createHash('sha256').update(`${voice}\n${text}`).digest('hex').slice(0, 16)}.mp3`;
}

// ── Themes ──

/** Ohm's navy look, the default theme. */
export const NAVY_THEME = {
  background: '#0B1030',
  ink: '#EEF0FF',
  muted: '#B9BFE8',
  accents: ['#F4796B', '#A78BFA', '#5FD39A', '#F5B942'],
  font: 'Cairo',
  surface: 'rgba(255,255,255,0.06)',
};

// ── Widget pages ──

/**
 * A hand-built widget page, marked responsive: the classroom then gives it its
 * slot's real pixels instead of the scaled 1280×720 logical viewport generated
 * pages get (`lib/interactive/logical-viewport.ts`), so it is usable on a phone.
 */
const RESPONSIVE_META = '<meta name="maic-viewport" content="responsive">';

function loadWidget(dir, name) {
  const file = join(dir, name.endsWith('.html') ? name : `${name}.html`);
  const html = readFileSync(file, 'utf8');
  if (html.includes('name="maic-viewport"')) return html;
  if (!/<head[^>]*>/i.test(html)) throw new Error(`${file} has no <head>`);
  return html.replace(/<head[^>]*>/i, (head) => `${head}\n${RESPONSIVE_META}`);
}

/** The widget config a page embeds (`<script id="widget-config">`), or `{ type }`. */
export function widgetConfigOf(html, type) {
  const match = html.match(
    /<script type="application\/json" id="widget-config">([\s\S]*?)<\/script>/,
  );
  if (!match) return { type };
  try {
    return { ...JSON.parse(match[1]), type };
  } catch {
    return { type };
  }
}

const roundRect = (w, h, r) =>
  `M ${r} 0 L ${w - r} 0 Q ${w} 0 ${w} ${r} L ${w} ${h - r} Q ${w} ${h} ${w - r} ${h} L ${r} ${h} Q 0 ${h} 0 ${h - r} L 0 ${r} Q 0 0 ${r} 0 Z`;

/**
 * The kit one lesson builds with: slide helpers bound to its theme, action
 * helpers that number ids in creation order and voice every spoken line, and
 * scene builders.
 */
export function createKit({ slug, dir, theme: themeInput, voices }) {
  const theme = { ...NAVY_THEME, ...themeInput };
  const { ink, font, background, accents, surface } = theme;
  /** Every spoken line, in creation order: `{ file, text, voice }`. */
  const lines = [];
  const audioBase = `/sample-lessons/${slug}/audio`;

  // ── Slide helpers (canvas 1000 × 562.5, the platform's slide viewport) ──

  const p = (html, { size = 20, color = ink, bold = false, align = 'right', ltr = false } = {}) =>
    `<p style="font-size:${size}px;color:${color};${bold ? 'font-weight:bold;' : ''}text-align:${align};${ltr ? 'direction:ltr;' : 'direction:rtl;'}">${html}</p>`;

  const text = (id, left, top, width, height, content) => ({
    id,
    type: 'text',
    left,
    top,
    width,
    height,
    rotate: 0,
    content,
    defaultFontName: font,
    defaultColor: ink,
    lineHeight: 1.5,
    vAlign: 'top',
  });

  const box = (id, left, top, width, height, { fill, radius = 18, outline, content } = {}) => ({
    id,
    type: 'shape',
    left,
    top,
    width,
    height,
    rotate: 0,
    viewBox: [width, height],
    path: roundRect(width, height, Math.min(radius, height / 2, width / 2)),
    fixedRatio: false,
    fill: fill ?? surface,
    ...(outline ? { outline: { style: 'solid', width: 1.5, color: outline } } : {}),
    ...(content
      ? {
          text: {
            content,
            defaultFontName: font,
            defaultColor: ink,
            align: 'middle',
            lineHeight: 1.45,
          },
        }
      : {}),
  });

  const canvas = (id, elements) => ({
    id,
    viewportSize: 1000,
    viewportRatio: 0.5625,
    theme: {
      backgroundColor: background,
      themeColors: [...accents, ink],
      fontColor: ink,
      fontName: font,
    },
    background: { type: 'solid', color: background },
    elements,
  });

  // ── Actions ──

  let actionSeq = 0;
  const aid = (prefix) => `${prefix}_${++actionSeq}`;

  const voiced = (value, voice) => {
    const file = audioFileName(voice, value);
    lines.push({ file, text: value, voice });
    const url = `${audioBase}/${file}`;
    return { audioId: url, audioUrl: url };
  };

  /** A narrated line in the narrator's voice (or `{ cohost: true }` for the co-host's). */
  const speech = (value, { cohost = false } = {}) => ({
    id: aid('s'),
    type: 'speech',
    text: value,
    ...(cohost ? { voice: PODCAST_COHOST_VOICE } : {}),
    ...voiced(value, cohost ? voices.cohost : voices.narrator),
  });
  const spotlight = (elementId) => ({
    id: aid('a'),
    type: 'spotlight',
    elementId,
    dimOpacity: 0.35,
  });
  const highlight = (target, content) => ({
    id: aid('w'),
    type: 'widget_highlight',
    target,
    content,
  });
  const setState = (state) => ({ id: aid('w'), type: 'widget_setState', state });

  // ── Scenes ──

  const slide = ({ title, canvas: slideCanvas, actions = [] }) => ({
    type: 'slide',
    title,
    content: { type: 'slide', canvas: slideCanvas },
    actions,
  });

  /** A widget page of this lesson's folder (`<name>.html`), its HTML and config. */
  const widget = (name, widgetType) => {
    const html = loadWidget(dir, name);
    return { html, config: widgetConfigOf(html, widgetType) };
  };

  const interactive = ({ title, page, widgetType, actions = [] }) => {
    const { html, config } = typeof page === 'string' ? widget(page, widgetType) : page;
    return {
      type: 'interactive',
      title,
      content: { type: 'interactive', url: '', html, widgetType, widgetConfig: config },
      actions,
    };
  };

  /**
   * A podcast scene from its script, rendered by the renderer generated
   * podcasts use; each turn moves the page to itself, then is spoken (the
   * student's turns by the co-host), exactly like `podcastActions`.
   */
  const podcast = ({ title, script }) => {
    const actions = script.turns.flatMap((turn, index) => [
      setState({ turn: index }),
      speech(turn.text, { cohost: turn.speaker === 'student' }),
    ]);
    return {
      type: 'interactive',
      title: title ?? script.title,
      content: {
        type: 'interactive',
        url: '',
        html: renderPodcastHtml(script),
        widgetType: 'podcast',
        widgetConfig: podcastWidgetConfig(script),
      },
      actions,
    };
  };

  const quiz = ({ title, questions, actions = [] }) => ({
    type: 'quiz',
    title,
    content: {
      type: 'quiz',
      questions: questions.map((question, index) => ({
        id: question.id ?? `q${index + 1}`,
        type: question.type ?? 'single',
        question: question.question,
        options: question.options.map((option, optionIndex) =>
          typeof option === 'string'
            ? { label: option, value: String.fromCharCode(65 + optionIndex) }
            : option,
        ),
        answer: question.answer,
        analysis: question.analysis,
        points: question.points ?? 10,
        hasAnswer: true,
      })),
    },
    actions,
  });

  return {
    theme,
    p,
    text,
    box,
    canvas,
    speech,
    spotlight,
    highlight,
    setState,
    slide,
    widget,
    interactive,
    podcast,
    quiz,
    lines,
  };
}

// ── Lessons ──

/** The slugs that have a `lesson.mjs`. */
export function lessonSlugs() {
  return readdirSync(CONTENT)
    .filter((name) => existsSync(join(CONTENT, name, 'lesson.mjs')))
    .sort();
}

export async function loadDefinition(slug) {
  const file = join(CONTENT, slug, 'lesson.mjs');
  if (!existsSync(file))
    throw new Error(`no lesson definition at content/sample-lessons/${slug}/lesson.mjs`);
  const definition = (await import(pathToFileURL(file).href)).default;
  if (!definition || typeof definition.build !== 'function') {
    throw new Error(`${slug}/lesson.mjs must export default { ..., build(kit) }`);
  }
  return { ...definition, slug };
}

/**
 * Build one lesson in memory: the persisted document and its spoken lines. Throws on a scene count over `maxScenes`.
 */
export async function buildLesson(slug) {
  const definition = await loadDefinition(slug);
  const voices = lessonVoices(definition);
  const kit = createKit({ slug, dir: join(CONTENT, slug), theme: definition.theme, voices });
  const built = definition.build(kit);
  const sceneList = Array.isArray(built) ? built : built.scenes;
  if (definition.maxScenes && sceneList.length > definition.maxScenes) {
    throw new Error(
      `[${slug}] ${sceneList.length} scenes, more than maxScenes ${definition.maxScenes}`,
    );
  }
  const stageId = definition.stageId ?? `sample-${slug}-ar`;
  const scenes = sceneList.map((scene, index) => {
    const { type, title, content, actions } = scene;
    return {
      id: scene.id ?? `scene-${index + 1}`,
      type,
      title,
      content,
      actions,
      order: index + 1,
      stageId,
      outlineId: `p${index + 1}`,
      createdAt: NOW,
      updatedAt: NOW,
    };
  });
  const document = {
    dslVersion: '0.3.0',
    stage: {
      id: stageId,
      name: definition.title,
      description: definition.description,
      languageDirective:
        definition.languageDirective ?? 'اكتب كل محتوى الدرس بالعربية الفصحى المبسّطة.',
      ...(definition.agents
        ? {
            agentIds: definition.agents.map((agent) => agent.id),
            generatedAgentConfigs: definition.agents,
          }
        : {}),
      createdAt: NOW,
      updatedAt: NOW,
    },
    scenes,
    outline: {
      outlines: [],
      requirement: definition.requirement ?? definition.title,
      generationComplete: true,
    },
  };
  return { definition, document, lines: kit.lines };
}

/** A lesson's entry in `public/sample-lessons/index.json`. */
export function manifestEntry(definition) {
  return {
    slug: definition.slug,
    title: definition.shortTitle ?? definition.title,
    audience: definition.audience ?? '',
    accent: definition.accent ?? definition.theme?.accents?.[0] ?? NAVY_THEME.accents[0],
    src: `/sample-lessons/${definition.slug}/ar.json`,
  };
}

/** The spoken lines of a built lesson whose mp3 is missing or empty. */
export function missingAudio(slug, lines) {
  const dir = join(PUBLIC, slug, 'audio');
  return lines.filter(({ file }) => {
    const path = join(dir, file);
    return !existsSync(path) || statSync(path).size === 0;
  });
}
