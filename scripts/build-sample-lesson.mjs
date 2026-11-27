#!/usr/bin/env node
/**
 * Builds Alostad's sample lesson — «قانون أوم» (Ohm's law, Grade 10 physics) —
 * into the persisted document the workspace seeds into every new library
 * (`public/sample-lessons/ohm-law/ar.json`, see
 * `components/home/alostad-shell-extensions.tsx` and
 * `lib/workbench/guide-course.ts`).
 *
 * The lesson is authored, not generated: it is the showcase of the lesson
 * methods library, one scene per method (podcast dialogue, interactive
 * simulation, 3D model, educational game, mind map) between teaching slides
 * and a closing quiz — the same shape a generated lesson takes when a teacher
 * picks all five methods.
 *
 * Sources live in `content/sample-lessons/ohm-law/`:
 *   - `simulation.html`, `model3d.html`, `game.html`, `mindmap.html`: the
 *     hand-built widget pages (each a self-contained document);
 *   - the podcast page is rendered from the script below by the same renderer
 *     generated podcasts use (`@openmaic/generation`'s `renderPodcastHtml`).
 *
 * Run after `pnpm build:packages`:  node scripts/build-sample-lesson.mjs
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  PODCAST_COHOST_VOICE,
  podcastWidgetConfig,
  renderPodcastHtml,
} from '../packages/@openmaic/generation/dist/podcast.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SRC = join(ROOT, 'content/sample-lessons/ohm-law');
const OUT = join(ROOT, 'public/sample-lessons/ohm-law');
const AUDIO = '/sample-lessons/ohm-law/audio';

// A fixed timestamp: the seed re-keys ids and times per owner, and a stable
// file keeps rebuilds diff-free.
const NOW = 1795824000000;
const STAGE_ID = 'sample-ohm-law-ar';

/**
 * A hand-built widget page, marked responsive: the classroom then gives it its
 * slot's real pixels instead of the scaled 1280×720 logical viewport generated
 * pages get (`lib/interactive/logical-viewport.ts`), so it is usable on a phone.
 */
const RESPONSIVE_META = '<meta name="maic-viewport" content="responsive">';
const widget = (name) => {
  const html = readFileSync(join(SRC, `${name}.html`), 'utf8');
  if (html.includes('name="maic-viewport"')) return html;
  if (!/<head[^>]*>/i.test(html)) throw new Error(`${name}.html has no <head>`);
  return html.replace(/<head[^>]*>/i, (head) => `${head}\n${RESPONSIVE_META}`);
};

/** The widget config a page embeds (`<script id="widget-config">`), or `{ type }`. */
function widgetConfigOf(html, type) {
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

// ── Slide helpers (canvas 1000 × 562.5, the platform's slide viewport) ──

const INK = '#EEF0FF';
const MUTED = '#B9BFE8';
const NAVY = '#0B1030';
const CORAL = '#F4796B';
const PERI = '#A78BFA';
const MINT = '#5FD39A';
const AMBER = '#F5B942';
const FONT = 'Cairo';

const roundRect = (w, h, r) =>
  `M ${r} 0 L ${w - r} 0 Q ${w} 0 ${w} ${r} L ${w} ${h - r} Q ${w} ${h} ${w - r} ${h} L ${r} ${h} Q 0 ${h} 0 ${h - r} L 0 ${r} Q 0 0 ${r} 0 Z`;

const p = (html, { size = 20, color = INK, bold = false, align = 'right', ltr = false } = {}) =>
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
  defaultFontName: FONT,
  defaultColor: INK,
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
  fill: fill ?? 'rgba(255,255,255,0.06)',
  ...(outline ? { outline: { style: 'solid', width: 1.5, color: outline } } : {}),
  ...(content
    ? {
        text: {
          content,
          defaultFontName: FONT,
          defaultColor: INK,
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
    backgroundColor: NAVY,
    themeColors: [CORAL, PERI, MINT, AMBER, INK],
    fontColor: INK,
    fontName: FONT,
  },
  background: { type: 'solid', color: NAVY },
  elements,
});

let actionSeq = 0;
const aid = (prefix) => `${prefix}_${++actionSeq}`;
const speech = (textValue, audio) => ({
  id: aid('s'),
  type: 'speech',
  text: textValue,
  ...(audio ? { audioId: `${AUDIO}/${audio}`, audioUrl: `${AUDIO}/${audio}` } : {}),
});
const spotlight = (elementId) => ({ id: aid('a'), type: 'spotlight', elementId, dimOpacity: 0.35 });
const highlight = (target, content) => ({
  id: aid('w'),
  type: 'widget_highlight',
  target,
  content,
});
const setState = (state) => ({ id: aid('w'), type: 'widget_setState', state });

// ── Scene 1: the opening slide ──

const intro = canvas('ohm-intro', [
  box('i_badge', 690, 58, 250, 36, {
    fill: 'rgba(167,139,250,0.18)',
    outline: 'rgba(167,139,250,0.5)',
    content: p('الفيزياء · الصف العاشر', {
      size: 15,
      color: '#D9CCFF',
      bold: true,
      align: 'center',
    }),
  }),
  text('i_title', 440, 108, 500, 84, p('قانون أوم', { size: 56, bold: true })),
  text(
    'i_question',
    400,
    196,
    540,
    92,
    p('لماذا يسطع المصباح حين نزيد الجهد،<br>ويخفت حين نزيد المقاومة؟', { size: 23, color: MUTED }),
  ),
  box('i_goal1', 650, 318, 290, 52, {
    outline: 'rgba(244,121,107,0.55)',
    content: p('تتعرّف الكميات الثلاث', { size: 17, bold: true, align: 'center' }),
  }),
  box('i_goal2', 650, 384, 290, 52, {
    outline: 'rgba(167,139,250,0.55)',
    content: p('تستخدم العلاقة بينها', { size: 17, bold: true, align: 'center' }),
  }),
  box('i_goal3', 650, 450, 290, 52, {
    outline: 'rgba(95,211,154,0.55)',
    content: p('تتنبّأ بما يحدث في الدائرة', { size: 17, bold: true, align: 'center' }),
  }),
  // The three quantities as a visual lockup on the reading direction's far side.
  box('i_panel', 60, 96, 330, 406, {
    fill: 'rgba(255,255,255,0.05)',
    outline: 'rgba(255,255,255,0.12)',
    radius: 28,
  }),
  box('i_v', 165, 126, 120, 120, {
    fill: CORAL,
    radius: 60,
    content: p('V', { size: 54, color: '#1A0F12', bold: true, align: 'center', ltr: true }),
  }),
  box('i_i', 92, 290, 120, 120, {
    fill: PERI,
    radius: 60,
    content: p('I', { size: 54, color: '#1A0F12', bold: true, align: 'center', ltr: true }),
  }),
  box('i_r', 238, 290, 120, 120, {
    fill: AMBER,
    radius: 60,
    content: p('R', { size: 54, color: '#1A0F12', bold: true, align: 'center', ltr: true }),
  }),
  text(
    'i_times',
    200,
    318,
    50,
    60,
    p('×', { size: 40, color: MUTED, bold: true, align: 'center', ltr: true }),
  ),
  text(
    'i_equals',
    200,
    244,
    50,
    50,
    p('=', { size: 36, color: MUTED, bold: true, align: 'center', ltr: true }),
  ),
  text(
    'i_caption',
    80,
    430,
    290,
    50,
    p('الجهد = التيار × المقاومة', { size: 19, color: INK, bold: true, align: 'center' }),
  ),
]);

// ── Scene 3: the law ──

const quantity = (id, left, color, symbol, name, unit, meaning) => [
  box(`${id}_card`, left, 150, 280, 196, { outline: color, radius: 22 }),
  box(`${id}_dot`, left + 196, 170, 64, 64, {
    fill: color,
    radius: 32,
    content: p(symbol, { size: 34, color: '#1A0F12', bold: true, align: 'center', ltr: true }),
  }),
  text(`${id}_name`, left + 16, 172, 172, 36, p(name, { size: 22, bold: true })),
  text(`${id}_unit`, left + 16, 208, 172, 30, p(unit, { size: 16, color: MUTED })),
  text(`${id}_meaning`, left + 20, 254, 240, 80, p(meaning, { size: 17.5, color: INK })),
];

const law = canvas('ohm-law', [
  text('l_title', 300, 52, 640, 60, p('ثلاث كميات تحكم كل دائرة', { size: 36, bold: true })),
  text(
    'l_sub',
    300,
    104,
    640,
    36,
    p('كل واحدة منها تُقاس بوحدة، وبينها علاقة واحدة بسيطة.', { size: 18, color: MUTED }),
  ),
  ...quantity(
    'l_v',
    660,
    CORAL,
    'V',
    'فرق الجهد',
    'يُقاس بالفولت',
    'القوة التي تدفع الشحنات في الدائرة.',
  ),
  ...quantity(
    'l_i',
    360,
    PERI,
    'I',
    'شدة التيار',
    'تُقاس بالأمبير',
    'كمية الشحنة التي تمرّ في كل ثانية.',
  ),
  ...quantity(
    'l_r',
    60,
    AMBER,
    'R',
    'المقاومة',
    'تُقاس بالأوم',
    'ممانعة المادة لمرور التيار فيها.',
  ),
  box('l_formula', 60, 372, 880, 76, {
    fill: 'rgba(244,121,107,0.14)',
    outline: 'rgba(244,121,107,0.6)',
    radius: 24,
    content: p('V = I × R', { size: 38, bold: true, align: 'center', ltr: true }),
  }),
  text(
    'l_example',
    60,
    462,
    880,
    44,
    p('مثال: جهد اثني عشر فولتًا على مقاومة أربعة أوم يُمرّ تيارًا شدّته ثلاثة أمبير.', {
      size: 19,
      color: MUTED,
      align: 'center',
    }),
  ),
]);

// ── Scene 2: the podcast ──

const podcastScript = {
  title: 'لماذا يسخن شاحن الهاتف؟',
  hosts: { teacher: 'الأستاذ', student: 'سارة' },
  dir: 'rtl',
  labels: {
    show: 'بودكاست الدرس',
    teacherRole: 'المعلّم',
    studentRole: 'الطالبة',
    didYouKnow: 'هل تعلم؟',
    recap: 'خلاصة الحلقة',
    play: 'تشغيل',
    pause: 'إيقاف مؤقت',
    next: 'التالي',
    previous: 'السابق',
    showAll: 'عرض الحوار كاملًا',
  },
  turns: [
    {
      speaker: 'student',
      kind: 'hook',
      text: 'أستاذ، لاحظت أن شاحن هاتفي يسخن وهو يعمل. من أين تأتي هذه الحرارة؟',
    },
    {
      speaker: 'teacher',
      text: 'سؤال ممتاز يا سارة. داخل الشاحن تيار كهربائي يمرّ في أسلاك ومكوّنات تقاومه، وهذه المقاومة تحوّل جزءًا من الطاقة إلى حرارة.',
    },
    { speaker: 'student', text: 'وما التيار أصلًا؟ أسمع الكلمة كثيرًا ولا أتخيّلها.' },
    {
      speaker: 'teacher',
      text: 'تخيّلي ماءً يجري في أنبوب. التيار هو كمية الشحنات التي تعبر السلك في كل ثانية، ونقيسه بالأمبير.',
    },
    { speaker: 'student', text: 'وما الذي يدفع هذه الشحنات لتتحرّك؟' },
    {
      speaker: 'teacher',
      text: 'يدفعها فرق الجهد، وهو مثل ضغط الماء في الأنبوب. كلما زاد الجهد اندفعت الشحنات بقوة أكبر، ونقيسه بالفولت.',
    },
    { speaker: 'student', text: 'إذن المقاومة مثل تضييق الأنبوب؟ كلما ضاق مرّ ماء أقل؟' },
    {
      speaker: 'teacher',
      text: 'بالضبط. المقاومة تعيق مرور التيار، ونقيسها بالأوم. إذا زادت المقاومة والجهد ثابت، قلّ التيار.',
    },
    {
      speaker: 'teacher',
      kind: 'didYouKnow',
      text: 'العالم الألماني جورج أوم اكتشف هذه العلاقة قبل نحو مئتي سنة، وسُمّيت وحدة المقاومة باسمه.',
    },
    { speaker: 'student', text: 'فهمت. الجهد يدفع، والمقاومة تعيق، والتيار هو النتيجة.' },
    {
      speaker: 'teacher',
      kind: 'recap',
      text: 'أحسنتِ. هذا هو قانون أوم: فرق الجهد يساوي شدة التيار مضروبة في المقاومة. والآن سنجرّبه بأيدينا.',
    },
  ],
  takeaways: [
    'التيار: كمية الشحنات التي تمرّ في الثانية، ويُقاس بالأمبير.',
    'فرق الجهد يدفع الشحنات، ويُقاس بالفولت.',
    'المقاومة تعيق التيار، وتُقاس بالأوم.',
    'الجهد = التيار × المقاومة.',
  ],
};

const podcastTurnActions = podcastScript.turns.flatMap((turn, index) => [
  setState({ turn: index }),
  {
    id: aid('s'),
    type: 'speech',
    text: turn.text,
    ...(turn.speaker === 'student' ? { voice: PODCAST_COHOST_VOICE } : {}),
  },
]);

// ── Assemble the scenes ──

const simulationHtml = widget('simulation');
const model3dHtml = widget('model3d');
const gameHtml = widget('game');
const mindmapHtml = widget('mindmap');
const mindmapConfig = widgetConfigOf(mindmapHtml, 'diagram');
const mindmapOrder = Array.isArray(mindmapConfig.revealOrder) ? mindmapConfig.revealOrder : [];
/** The map's branch nodes (children of the centre), in reveal order. */
const mindmapBranches = (Array.isArray(mindmapConfig.nodes) ? mindmapConfig.nodes : [])
  .filter((node) => node.parentId && node.parentId === mindmapOrder[0])
  .map((node) => node.id);

const interactive = (html, widgetType) => ({
  type: 'interactive',
  url: '',
  html,
  widgetType,
  widgetConfig: widgetConfigOf(html, widgetType),
});

const scenes = [
  {
    id: 'scene-1',
    type: 'slide',
    title: 'قانون أوم',
    content: { type: 'slide', canvas: intro },
    actions: [
      spotlight('i_title'),
      speech(
        'أهلًا بكم. درس اليوم عن قانون أوم، القانون الذي يفسّر ما يحدث في كل دائرة كهربائية حولنا.',
      ),
      spotlight('i_question'),
      speech('فكّروا في هذا السؤال: لماذا يسطع المصباح حين نزيد الجهد، ويخفت حين نزيد المقاومة؟'),
      spotlight('i_panel'),
      speech(
        'في نهاية الدرس ستعرفون الكميات الثلاث، والعلاقة بينها، وستتنبّؤون بما يحدث في الدائرة قبل تشغيلها.',
      ),
    ],
  },
  {
    id: 'scene-2',
    type: 'interactive',
    title: 'بودكاست: لماذا يسخن شاحن الهاتف؟',
    content: {
      type: 'interactive',
      url: '',
      html: renderPodcastHtml(podcastScript),
      widgetType: 'podcast',
      widgetConfig: podcastWidgetConfig(podcastScript),
    },
    actions: podcastTurnActions,
  },
  {
    id: 'scene-3',
    type: 'slide',
    title: 'ثلاث كميات تحكم كل دائرة',
    content: { type: 'slide', canvas: law },
    actions: [
      spotlight('l_v_card'),
      speech('الكمية الأولى فرق الجهد، ورمزه في، ويُقاس بالفولت. هو القوة التي تدفع الشحنات.'),
      spotlight('l_i_card'),
      speech(
        'الثانية شدة التيار، ورمزها آي، وتُقاس بالأمبير. هي كمية الشحنة التي تمرّ في كل ثانية.',
      ),
      spotlight('l_r_card'),
      speech('والثالثة المقاومة، ورمزها آر، وتُقاس بالأوم. هي ممانعة المادة لمرور التيار.'),
      spotlight('l_formula'),
      speech('إنّه قانون أوم: فرقُ الجُهد يساوي التيار مضروبًا في المقاومة.', 'ohm-law.mp3'),
    ],
  },
  {
    id: 'scene-4',
    type: 'interactive',
    title: 'محاكاة: حرّك الجهد والمقاومة',
    content: interactive(simulationHtml, 'simulation'),
    actions: [
      speech(
        'الآن دوركم. هذه دائرة حقيقية تتحكّمون فيها. أجيبوا أولًا عن سؤال التوقّع، ثم جرّبوا.',
      ),
      highlight('#predict', 'توقّع أولًا، ثم تحقّق بالتجربة.'),
      // 6 V then 10 V on 4 Ω: a demo that leaves the «3 A» challenge unsolved.
      setState({ unlock: true, resistance: 4, voltage: 6 }),
      highlight('#v-slider', 'حرّك فرق الجهد.'),
      setState({ voltage: 10 }),
      speech(
        'حرّكْ فرقَ الجُهد… فيزداد التيار، ويتوهّج المصباح، ويرتسم أمامك خطٌّ مستقيم.',
        'raise-voltage.mp3',
      ),
      setState({ resistance: 8 }),
      highlight('#r-slider', 'ضاعف المقاومة وراقب التيار.'),
      speech('ضاعِفِ المقاومة… فيقلّ التيار إلى النصف، ويخفت الضوء.', 'double-resistance.mp3'),
      highlight('#challenge', 'التحدّي: اجعل شدة التيار ثلاثة أمبير.'),
      speech('جرّبوا الآن التحدّي: اجعلوا شدة التيار ثلاثة أمبير. هناك أكثر من حل صحيح.'),
    ],
  },
  {
    id: 'scene-5',
    type: 'interactive',
    title: 'مجسّم ثلاثي الأبعاد: داخل السلك',
    content: interactive(model3dHtml, 'visualization3d'),
    actions: [
      speech('لنرَ ما يحدث داخل السلك نفسه. دوّروا المجسّم بأصابعكم وقرّبوه.'),
      setState({ focus: 'battery' }),
      speech('البطارية تدفع الإلكترونات في الدائرة، مثل مضخّة تدفع الماء.'),
      setState({ focus: 'resistor', resistance: 'high' }),
      speech(
        'عند المقاومة تتصادم الإلكترونات بذرّات المادة فتتباطأ. كلما كبرت المقاومة قلّ التيار في الدائرة كلها.',
      ),
      setState({ focus: 'lamp' }),
      speech('ولأن التيار قلّ، خفت المصباح. غيّروا المقاومة إلى منخفضة وشاهدوا الفرق.'),
      setState({ focus: 'all', resistance: 'low' }),
    ],
  },
  {
    id: 'scene-6',
    type: 'interactive',
    title: 'لعبة: مهندس الدوائر',
    content: interactive(gameHtml, 'game'),
    actions: [
      speech(
        'اختبرْ نفسك: اثنا عشر فولتًا، وأربعة أوم… كم التيار؟ ثلاثة أمبير!',
        'test-yourself.mp3',
      ),
      highlight('#start-btn', 'اضغط «ابدأ» وأصلح الدوائر قبل انتهاء الوقت.'),
      speech('أنتم الآن مهندسو دوائر. ثلاث جولات: أوجدوا التيار، ثم الجهد، ثم المقاومة. بالتوفيق.'),
    ],
  },
  {
    id: 'scene-7',
    type: 'interactive',
    title: 'خريطة ذهنية: قانون أوم',
    content: interactive(mindmapHtml, 'diagram'),
    actions: [
      speech('قبل الاختبار، لنجمع الدرس كله في خريطة واحدة.'),
      ...mindmapBranches.flatMap((id, index) => [
        setState({ [id]: true }),
        speech(
          [
            'نبدأ بالكميات الثلاث: الجهد والتيار والمقاومة.',
            'ثم العلاقة التي تربطها، بصورها الثلاث.',
            'وماذا يتغيّر حين نغيّر الجهد أو المقاومة.',
            'وكيف نقيس: الأميتر على التوالي، والفولتميتر على التوازي.',
            'وأخيرًا أين نرى القانون في حياتنا.',
          ][index] ?? 'وهذا فرع آخر من الخريطة.',
        ),
      ]),
      setState({ revealAll: true }),
      speech('انقروا على أي عنصر لتقرؤوا تفاصيله، ثم انتقلوا إلى الاختبار.'),
    ],
  },
  {
    id: 'scene-8',
    type: 'quiz',
    title: 'اختبار قصير',
    content: {
      type: 'quiz',
      questions: [
        {
          id: 'q1',
          type: 'single',
          question: 'دائرة فيها بطارية جهدها 12 V ومقاومة مقدارها 4 Ω. ما شدة التيار؟',
          options: [
            { label: '3 A', value: 'A' },
            { label: '8 A', value: 'B' },
            { label: '16 A', value: 'C' },
            { label: '48 A', value: 'D' },
          ],
          answer: ['A'],
          analysis: 'التيار = الجهد ÷ المقاومة = 12 ÷ 4 = 3 A.',
          points: 10,
          hasAnswer: true,
        },
        {
          id: 'q2',
          type: 'single',
          question: 'إذا ضاعفنا المقاومة وبقي الجهد ثابتًا، فإن شدة التيار:',
          options: [
            { label: 'تتضاعف', value: 'A' },
            { label: 'تقلّ إلى النصف', value: 'B' },
            { label: 'لا تتغيّر', value: 'C' },
            { label: 'تصبح صفرًا', value: 'D' },
          ],
          answer: ['B'],
          analysis: 'التيار يتناسب عكسيًّا مع المقاومة: مقاومة مضاعفة تعني نصف التيار.',
          points: 10,
          hasAnswer: true,
        },
        {
          id: 'q3',
          type: 'single',
          question: 'يمرّ تيار شدته 2 A في مقاومة مقدارها 5 Ω. ما فرق الجهد بين طرفيها؟',
          options: [
            { label: '2.5 V', value: 'A' },
            { label: '7 V', value: 'B' },
            { label: '10 V', value: 'C' },
            { label: '0.4 V', value: 'D' },
          ],
          answer: ['C'],
          analysis: 'الجهد = التيار × المقاومة = 2 × 5 = 10 V.',
          points: 10,
          hasAnswer: true,
        },
        {
          id: 'q4',
          type: 'single',
          question: 'كيف يوصَل الأميتر في الدائرة ليقيس شدة التيار؟',
          options: [
            { label: 'على التوازي مع المصباح', value: 'A' },
            { label: 'على التوالي في مسار التيار', value: 'B' },
            { label: 'بين قطبي البطارية مباشرة', value: 'C' },
            { label: 'لا يوصَل بالدائرة', value: 'D' },
          ],
          answer: ['B'],
          analysis: 'الأميتر يوصَل على التوالي ليمرّ فيه التيار نفسه الذي نريد قياسه.',
          points: 10,
          hasAnswer: true,
        },
      ],
    },
    actions: [speech('أربعة أسئلة سريعة للتأكّد من الفهم. خذوا وقتكم، ومع كل إجابة شرح قصير.')],
  },
].map((scene, index) => ({
  ...scene,
  order: index + 1,
  stageId: STAGE_ID,
  outlineId: `p${index + 1}`,
  createdAt: NOW,
  updatedAt: NOW,
}));

const document = {
  dslVersion: '0.3.0',
  stage: {
    id: STAGE_ID,
    name: 'قانون أوم — درس تجريبي بالطرق الخمس',
    description:
      'درس فيزياء للصف العاشر يعرض طرق الدرس الخمس في الأستاذ: بودكاست حواري، محاكاة تفاعلية، مجسّم ثلاثي الأبعاد، لعبة تعليمية وخريطة ذهنية.',
    languageDirective: 'اكتب كل محتوى الدرس بالعربية الفصحى المبسّطة.',
    agentIds: ['sample-teacher', 'sample-sara', 'sample-khalid'],
    generatedAgentConfigs: [
      {
        id: 'sample-teacher',
        name: 'الأستاذ',
        role: 'teacher',
        color: '#f4796b',
        avatar: '/avatars/assist.png',
        priority: 10,
        persona:
          'معلّم فيزياء صبور يشرح بجمل قصيرة وأمثلة من الحياة اليومية، ويترك للطلاب أن يجرّبوا قبل أن يعطيهم القاعدة.',
      },
      {
        id: 'sample-sara',
        name: 'سارة',
        role: 'student',
        color: '#a78bfa',
        avatar: '/avatars/teacher-2.png',
        priority: 5,
        persona:
          'طالبة فضولية تسأل السؤال الذي يدور في ذهن الجميع، وتحب أن تربط الدرس بما تراه في البيت.',
      },
      {
        id: 'sample-khalid',
        name: 'خالد',
        role: 'student',
        color: '#5fd39a',
        avatar: '/avatars/curious.png',
        priority: 5,
        persona: 'طالب عملي يحب التجربة، ويلخّص ما فهمه بكلماته بعد كل مشهد.',
      },
    ],
    createdAt: NOW,
    updatedAt: NOW,
  },
  scenes,
  outline: {
    outlines: [],
    requirement: 'قانون أوم للصف العاشر بالطرق الخمس',
    generationComplete: true,
  },
};

mkdirSync(OUT, { recursive: true });
writeFileSync(join(OUT, 'ar.json'), `${JSON.stringify(document)}\n`);
const bytes = Buffer.byteLength(JSON.stringify(document));
console.log(
  `[sample-lesson] ${scenes.length} scenes → public/sample-lessons/ohm-law/ar.json (${(bytes / 1024).toFixed(0)} KiB)`,
);
