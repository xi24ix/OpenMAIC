/**
 * The lesson's cover scene: built from the confirmed outline with no model
 * call, so the course document (and with it the classroom) can exist as soon
 * as the outline is confirmed. The real scenes generate behind it.
 *
 * The cover is a slide: the course title, a short subtitle (the grade or
 * audience when the request names one), and 3–5 main points taken from the
 * outline's scene titles, drawn with the lesson's design palette and laid out
 * for the lesson's reading direction (right-to-left for Arabic-script
 * lessons). It carries one short templated narration line in the lesson's
 * language; it is not part of the outline, so it never counts toward the
 * scene cap, the lesson mix, or the scene numbering the models see.
 */
import { nanoid } from 'nanoid';

import type { SceneOutline } from '@/lib/types/generation';
import type { Scene } from '@/lib/types/stage';

export type CoverLanguage =
  | 'ar'
  | 'en'
  | 'fr'
  | 'es'
  | 'de'
  | 'pt'
  | 'ru'
  | 'vi'
  | 'zh'
  | 'ja'
  | 'ko'
  | 'fa'
  | 'he'
  | 'ur';

const RTL_LANGUAGES: ReadonlySet<CoverLanguage> = new Set(['ar', 'fa', 'he', 'ur']);

/**
 * The lesson's language, from the text the learner will read (the title and
 * the scene titles) and, for Latin-script lessons, the outline's language
 * directive. Script first: it is what decides the reading direction.
 */
export function coverLanguage(input: {
  texts: readonly string[];
  languageDirective?: string;
}): CoverLanguage {
  const text = input.texts.join(' ');
  const count = (pattern: RegExp) => (text.match(pattern) ?? []).length;
  const scripts: Array<[CoverLanguage, number]> = [
    ['ar', count(/[؀-ۿݐ-ݿࢠ-ࣿ]/g)],
    ['he', count(/[֐-׿]/g)],
    ['ja', count(/[぀-ヿ]/g)],
    ['ko', count(/[가-힯]/g)],
    ['zh', count(/[一-鿿]/g)],
    ['ru', count(/[Ѐ-ӿ]/g)],
  ];
  const latin = count(/[A-Za-zÀ-ɏ]/g);
  const [script, letters] = scripts.reduce((best, entry) => (entry[1] > best[1] ? entry : best));
  if (letters > 0 && letters >= latin) {
    if (script === 'ar') {
      // Persian and Urdu share the script; their own letters tell them apart.
      if (/[گچژپ]/.test(text) && !/[ةى]/.test(text)) {
        return /[ٹڈڑںے]/.test(text) ? 'ur' : 'fa';
      }
      return 'ar';
    }
    if (script === 'zh' && count(/[぀-ヿ]/g) > 0) return 'ja';
    return script;
  }
  const directive = (input.languageDirective ?? '').toLowerCase();
  const named: Array<[CoverLanguage, RegExp]> = [
    ['fr', /\bfrench\b|fran[cç]ais/],
    ['es', /\bspanish\b|espa[nñ]ol/],
    ['de', /\bgerman\b|deutsch/],
    ['pt', /\bportuguese\b|portugu[eê]s/],
    ['vi', /\bvietnamese\b|ti[eế]ng vi[eệ]t/],
  ];
  for (const [language, pattern] of named) if (pattern.test(directive)) return language;
  if (/[ăâđêôơư]/i.test(text)) return 'vi';
  return 'en';
}

export function isRtlLanguage(language: CoverLanguage): boolean {
  return RTL_LANGUAGES.has(language);
}

interface CoverCopy {
  /** The eyebrow over the title when no grade or audience is known. */
  lesson: string;
  /** The label over the main points. */
  points: string;
  narration: (title: string, points: number) => string;
}

const COPY: Record<CoverLanguage, CoverCopy> = {
  ar: {
    lesson: 'درس تفاعلي',
    points: 'محاور الدرس',
    narration: (title, n) =>
      `أهلًا بكم! درسنا اليوم: ${title}. سنمرّ معًا على ${n} محاور رئيسية، خطوة بخطوة. هيا نبدأ.`,
  },
  fa: {
    lesson: 'درس تعاملی',
    points: 'محورهای درس',
    narration: (title, n) =>
      `سلام! درس امروز ما: ${title}. با هم ${n} محور اصلی را مرور می‌کنیم. شروع کنیم.`,
  },
  ur: {
    lesson: 'انٹرایکٹو سبق',
    points: 'سبق کے اہم نکات',
    narration: (title, n) =>
      `خوش آمدید! آج کا سبق: ${title}۔ ہم مل کر ${n} اہم نکات دیکھیں گے۔ چلیں شروع کرتے ہیں۔`,
  },
  he: {
    lesson: 'שיעור אינטראקטיבי',
    points: 'נושאי השיעור',
    narration: (title, n) =>
      `ברוכים הבאים! השיעור היום: ${title}. נעבור יחד על ${n} נושאים מרכזיים. בואו נתחיל.`,
  },
  en: {
    lesson: 'Interactive lesson',
    points: "What we'll cover",
    narration: (title, n) =>
      `Welcome! Today's lesson is ${title}. We'll work through ${n} main ideas together, step by step. Let's begin.`,
  },
  fr: {
    lesson: 'Leçon interactive',
    points: 'Au programme',
    narration: (title, n) =>
      `Bienvenue ! La leçon du jour : ${title}. Nous allons voir ensemble ${n} idées principales, pas à pas. Commençons.`,
  },
  es: {
    lesson: 'Lección interactiva',
    points: 'Lo que veremos',
    narration: (title, n) =>
      `¡Bienvenidos! La lección de hoy: ${title}. Veremos juntos ${n} ideas principales, paso a paso. Empecemos.`,
  },
  de: {
    lesson: 'Interaktive Lektion',
    points: 'Das erwartet dich',
    narration: (title, n) =>
      `Willkommen! Die heutige Lektion: ${title}. Wir gehen gemeinsam ${n} Hauptideen Schritt für Schritt durch. Los geht's.`,
  },
  pt: {
    lesson: 'Aula interativa',
    points: 'O que vamos ver',
    narration: (title, n) =>
      `Bem-vindos! A aula de hoje: ${title}. Vamos ver juntos ${n} ideias principais, passo a passo. Vamos começar.`,
  },
  ru: {
    lesson: 'Интерактивный урок',
    points: 'План урока',
    narration: (title, n) =>
      `Добро пожаловать! Сегодняшний урок: ${title}. Мы вместе разберём ${n} главные идеи, шаг за шагом. Начнём.`,
  },
  vi: {
    lesson: 'Bài học tương tác',
    points: 'Nội dung bài học',
    narration: (title, n) =>
      `Chào mừng các em! Bài học hôm nay: ${title}. Chúng ta sẽ cùng đi qua ${n} ý chính, từng bước một. Bắt đầu nhé.`,
  },
  zh: {
    lesson: '互动课程',
    points: '本课要点',
    narration: (title, n) =>
      `欢迎！今天的课程是：${title}。我们将一起一步步学习${n}个要点。让我们开始吧。`,
  },
  ja: {
    lesson: 'インタラクティブレッスン',
    points: 'このレッスンの内容',
    narration: (title, n) =>
      `ようこそ！今日のレッスンは「${title}」です。${n}つのポイントを一緒に一歩ずつ学びましょう。それでは始めましょう。`,
  },
  ko: {
    lesson: '인터랙티브 수업',
    points: '수업 내용',
    narration: (title, n) =>
      `환영합니다! 오늘의 수업은 ${title}입니다. ${n}가지 핵심 내용을 함께 차근차근 살펴봅시다. 시작해 볼까요?`,
  },
};

/** The cover's localized words (the eyebrow, the points label, the narration line). */
export function coverCopy(language: CoverLanguage): CoverCopy {
  return COPY[language];
}

/**
 * The grade or audience the request names, as a short subtitle ("الصف
 * التاسع", "Grade 9"); null when it names none.
 */
export function coverSubtitle(requirement: string): string | null {
  const text = requirement.replace(/\s+/g, ' ');
  const arabic =
    /(?:لـ?\s*)?(?:طلاب|طالبات|تلاميذ)?\s*(?:ال)?(صف|مرحلة)\s+(ال[؀-ۿ]+(?:\s+(?:ال)?(?:متوسط|ثانوي|ابتدائي|إعدادي)[؀-ۿ]*)?|\d+)/.exec(
      text,
    );
  if (arabic) {
    const word = arabic[1] === 'صف' ? 'الصف' : 'المرحلة';
    return `${word} ${arabic[2]}`.trim();
  }
  const english =
    /\b(?:grade|year|class)\s*(\d{1,2})\b/i.exec(text) ??
    /\b(\d{1,2})(?:st|nd|rd|th)[ -]grade\b/i.exec(text);
  if (english) return `Grade ${english[1]}`;
  const french = /\b(\d{1,2})(?:e|ème)\s+année\b/i.exec(text);
  if (french) return `${french[1]}e année`;
  return null;
}

/** At most five main points: the scene titles, in order, without the quiz when space is short. */
export function coverPoints(outlines: readonly SceneOutline[], max = 5): string[] {
  const clean = (title: string) => {
    const trimmed = title.replace(/\s+/g, ' ').trim();
    return trimmed.length > 70 ? `${trimmed.slice(0, 67).trimEnd()}…` : trimmed;
  };
  const seen = new Set<string>();
  const unique = outlines.filter((outline) => {
    const key = clean(outline.title ?? '');
    if (!key || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  const chosen = unique.length > max ? unique.filter((outline) => outline.type !== 'quiz') : unique;
  return chosen.slice(0, max).map((outline) => clean(outline.title));
}

// ── Colors ──

interface CoverPalette {
  background: string;
  ink: string;
  muted: string;
  accent: string;
  accentInk: string;
  secondary: string;
}

const DEFAULT_LIGHT: CoverPalette = {
  background: '#f8fafc',
  ink: '#0f172a',
  muted: '#475569',
  accent: '#2563eb',
  accentInk: '#ffffff',
  secondary: '#f97316',
};

function hexToRgb(hex: string): [number, number, number] | null {
  const match = /^#?([0-9a-f]{6}|[0-9a-f]{3})$/i.exec(hex.trim());
  if (!match) return null;
  const value =
    match[1]!.length === 3
      ? match[1]!
          .split('')
          .map((c) => c + c)
          .join('')
      : match[1]!;
  return [0, 2, 4].map((i) => parseInt(value.slice(i, i + 2), 16)) as [number, number, number];
}

function rgbToHex([r, g, b]: [number, number, number]): string {
  return `#${[r, g, b]
    .map((v) =>
      Math.round(Math.max(0, Math.min(255, v)))
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')}`;
}

function luminance(hex: string): number {
  const rgb = hexToRgb(hex);
  if (!rgb) return 0;
  const [r, g, b] = rgb.map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

function saturation(hex: string): number {
  const rgb = hexToRgb(hex);
  if (!rgb) return 0;
  const max = Math.max(...rgb);
  const min = Math.min(...rgb);
  return max === 0 ? 0 : (max - min) / max;
}

function mix(a: string, b: string, weight: number): string {
  const x = hexToRgb(a);
  const y = hexToRgb(b);
  if (!x || !y) return a;
  return rgbToHex(
    [0, 1, 2].map((i) => x[i]! * (1 - weight) + y[i]! * weight) as [number, number, number],
  );
}

/**
 * The cover's colors from the formatted design directive ("Palette (use ONLY
 * these hexes): …", "Background mode: light|dark"); a calm default without
 * one. Text always keeps a readable contrast against the background.
 */
export function coverPalette(designDirective?: string): CoverPalette {
  const line = designDirective?.split('\n').find((l) => /palette/i.test(l)) ?? '';
  const hexes = [...line.matchAll(/#[0-9a-f]{6}\b|#[0-9a-f]{3}\b/gi)].map((m) =>
    m[0].toLowerCase(),
  );
  if (hexes.length < 2) return DEFAULT_LIGHT;
  const dark = /background mode:\s*dark/i.test(designDirective ?? '');
  const byLight = [...hexes].sort((a, b) => luminance(b) - luminance(a));
  const background = dark ? byLight[byLight.length - 1]! : byLight[0]!;
  const others = hexes.filter((hex) => hex !== background);
  const ink = [...others].sort((a, b) => contrast(b, background) - contrast(a, background))[0]!;
  const readableInk = contrast(ink, background) >= 7 ? ink : dark ? '#f8fafc' : '#0f172a';
  const colorful = others
    .filter((hex) => hex !== ink && saturation(hex) > 0.25)
    .sort((a, b) => contrast(b, background) - contrast(a, background));
  const accent =
    colorful.find((hex) => contrast(hex, background) >= 3) ?? colorful[0] ?? DEFAULT_LIGHT.accent;
  const secondary = colorful.find((hex) => hex !== accent) ?? mix(accent, background, 0.45);
  const accentInk =
    contrast('#ffffff', accent) >= contrast('#0f172a', accent) ? '#ffffff' : '#0f172a';
  return {
    background,
    ink: readableInk,
    muted: mix(readableInk, background, 0.35),
    accent,
    accentInk,
    secondary,
  };
}

// ── Slide ──

const RECT = 'M 0 0 L 1 0 L 1 1 L 0 1 Z';
const CIRCLE = 'M 1 0.5 A 0.5 0.5 0 1 1 0 0.5 A 0.5 0.5 0 1 1 1 0.5 Z';
const ROUNDED =
  'M 0.1 0 L 0.9 0 Q 1 0 1 0.1 L 1 0.9 Q 1 1 0.9 1 L 0.1 1 Q 0 1 0 0.9 L 0 0.1 Q 0 0 0.1 0 Z';
const FONT = 'Microsoft YaHei';

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/** The id prefix of the cover's narration line (its clip's audio id carries it). */
export const COVER_SPEECH_PREFIX = 'cover_speech';

function id(prefix: string): string {
  return `${prefix}_${nanoid(8)}`;
}

export interface CoverSceneInput {
  stageId: string;
  courseTitle: string;
  outlines: readonly SceneOutline[];
  requirement: string;
  languageDirective?: string;
  designDirective?: string;
  /** The scene's order: before every outline's. */
  order: number;
  now?: number;
}

/** The cover scene for a confirmed outline. Pure apart from its ids. */
export function buildCoverScene(input: CoverSceneInput): Scene {
  const title = input.courseTitle.replace(/\s+/g, ' ').trim() || input.outlines[0]?.title || '';
  const points = coverPoints(input.outlines);
  const language = coverLanguage({
    texts: [title, ...points],
    languageDirective: input.languageDirective,
  });
  const rtl = isRtlLanguage(language);
  const copy = coverCopy(language);
  const subtitle = coverSubtitle(input.requirement) ?? copy.lesson;
  const colors = coverPalette(input.designDirective);
  const align = rtl ? 'right' : 'left';
  const dir = rtl ? 'rtl' : 'ltr';
  const paragraph = (text: string, size: number, extra = '') =>
    `<p style="font-size:${size}px;text-align:${align};direction:${dir};${extra}">${text}</p>`;

  const W = 1000;
  const H = 562.5;
  const margin = 56;
  // The text column takes ~63% of the slide, on the reading side; a small,
  // soft decoration sits on the other side and never competes with it.
  const contentWidth = 630;
  const columnLeft = rtl ? W - margin - contentWidth : margin;
  const mirror = (left: number, width: number) => (rtl ? W - left - width : left);
  // Rough glyph width per font pixel, generous so estimates never under-wrap.
  const glyph = rtl ? 0.48 : 0.52;
  const linesOf = (value: string, size: number, width: number) =>
    Math.max(1, Math.ceil((value.length * size * glyph) / width));

  // Title: large, at most two lines (three only for an unusually long title).
  let titleSize = title.length > 34 ? 48 : title.length > 22 ? 52 : 56;
  while (titleSize > 40 && linesOf(title, titleSize, contentWidth) > 2) titleSize -= 4;
  const titleLines = Math.min(3, linesOf(title, titleSize, contentWidth));
  const titleHeight = titleLines * titleSize * 1.25 + 10;

  const elements: Array<Record<string, unknown>> = [];
  const shape = (
    left: number,
    top: number,
    width: number,
    height: number,
    fill: string,
    path = RECT,
    extra: Record<string, unknown> = {},
  ) =>
    elements.push({
      id: id('shape'),
      type: 'shape',
      left,
      top,
      width,
      height,
      rotate: 0,
      viewBox: [1, 1],
      path,
      fill,
      fixedRatio: path === CIRCLE,
      ...extra,
    });
  const text = (
    left: number,
    top: number,
    width: number,
    height: number,
    content: string,
    color: string,
    extra: Record<string, unknown> = {},
  ) => {
    const elementId = id('text');
    elements.push({
      id: elementId,
      type: 'text',
      left,
      top,
      width,
      height,
      rotate: 0,
      content,
      defaultFontName: FONT,
      defaultColor: color,
      ...extra,
    });
    return elementId;
  };

  // Decoration, away from the text: a pale disc, a small secondary dot, and a
  // band along the reading edge.
  const sideWidth = W - margin - contentWidth - 12;
  const disc = Math.min(220, sideWidth - 60);
  const discLeft = mirror(W - 12 - (sideWidth + disc) / 2 - 10, disc);
  shape(discLeft, H - disc - 70, disc, disc, mix(colors.accent, colors.background, 0.9), CIRCLE);
  shape(
    mirror(W - 12 - (sideWidth + disc) / 2 - 10 + disc - 70, 56),
    H - disc - 100,
    56,
    56,
    mix(colors.secondary, colors.background, 0.55),
    CIRCLE,
  );
  shape(rtl ? W - 12 : 0, 0, 12, H, colors.accent);

  // Eyebrow (grade / audience), title, accent rule.
  let top = 36;
  const chipSize = 21;
  const chipHeight = 42;
  const pillWidth = Math.min(
    contentWidth,
    Math.max(160, Math.ceil(subtitle.length * chipSize * 0.56) + 48),
  );
  const pillLeft = rtl ? columnLeft + contentWidth - pillWidth : columnLeft;
  shape(pillLeft, top, pillWidth, chipHeight, mix(colors.accent, colors.background, 0.85), ROUNDED);
  text(
    pillLeft,
    top + 1,
    pillWidth,
    chipHeight - 2,
    `<p style="font-size:${chipSize}px;text-align:center;direction:${dir};"><strong>${escapeHtml(subtitle)}</strong></p>`,
    colors.accent,
    { vAlign: 'middle' },
  );
  top += chipHeight + 14;
  text(
    columnLeft,
    top,
    contentWidth,
    titleHeight,
    paragraph(`<strong>${escapeHtml(title)}</strong>`, titleSize, 'line-height:1.25;'),
    colors.ink,
  );
  top += titleHeight + 6;
  shape(rtl ? columnLeft + contentWidth - 110 : columnLeft, top, 110, 7, colors.accent, ROUNDED);
  top += 7 + 16;

  // The main points, numbered, in a column on the reading side. Five fit at
  // full size; a point that wraps (or a two-line title) leaves room for four.
  const labelHeight = 32;
  const bottom = H - 30;
  const gap = 16;
  let pointSize = 26;
  let shown = points;
  const layoutRows = (list: string[], size: number) => {
    const badge = Math.round(size * 1.6);
    const width = contentWidth - badge - gap;
    const rows = list.map((point) => {
      const lines = Math.min(2, linesOf(point, size, width));
      return { point, lines, height: Math.max(badge + 10, lines * size * 1.3 + 14) };
    });
    return { badge, width, rows, total: rows.reduce((sum, row) => sum + row.height, 0) };
  };
  let layout = layoutRows(shown, pointSize);
  const fits = () => top + labelHeight + 6 + layout.total <= bottom;
  if (layout.rows.some((row) => row.lines > 1) && shown.length > 4) {
    shown = shown.slice(0, 4);
    layout = layoutRows(shown, pointSize);
  }
  while (!fits() && shown.length > 4) {
    shown = shown.slice(0, -1);
    layout = layoutRows(shown, pointSize);
  }
  while (!fits() && pointSize > 24) {
    pointSize -= 2;
    layout = layoutRows(shown, pointSize);
  }
  while (!fits() && shown.length > 3) {
    shown = shown.slice(0, -1);
    layout = layoutRows(shown, pointSize);
  }

  text(
    columnLeft,
    top,
    contentWidth,
    labelHeight,
    paragraph(`<strong>${escapeHtml(copy.points)}</strong>`, 20, 'letter-spacing:0.01em;'),
    colors.muted,
  );
  top += labelHeight + 6;
  const { badge } = layout;
  layout.rows.forEach((row, index) => {
    const badgeTop = top + (row.height - badge) / 2;
    const badgeLeft = rtl ? columnLeft + contentWidth - badge : columnLeft;
    shape(badgeLeft, badgeTop, badge, badge, colors.accent, CIRCLE);
    text(
      badgeLeft,
      badgeTop,
      badge,
      badge,
      `<p style="font-size:${Math.round(badge * 0.5)}px;text-align:center;"><strong>${index + 1}</strong></p>`,
      colors.accentInk,
      { vAlign: 'middle' },
    );
    text(
      rtl ? columnLeft : columnLeft + badge + gap,
      top,
      layout.width,
      row.height,
      paragraph(escapeHtml(row.point), pointSize, 'line-height:1.3;'),
      colors.ink,
      { vAlign: 'middle' },
    );
    top += row.height;
  });

  const now = input.now ?? Date.now();
  return {
    id: nanoid(),
    stageId: input.stageId,
    type: 'slide',
    title,
    order: input.order,
    content: {
      type: 'slide',
      canvas: {
        id: nanoid(),
        viewportSize: W,
        viewportRatio: 0.5625,
        theme: {
          backgroundColor: colors.background,
          themeColors: [
            colors.accent,
            colors.secondary,
            colors.ink,
            colors.muted,
            colors.background,
          ],
          fontColor: colors.ink,
          fontName: FONT,
          outline: { color: colors.accent, style: 'solid', width: 2 },
          shadow: { h: 0, v: 0, blur: 10, color: '#000000' },
        },
        background: { type: 'solid', color: colors.background },
        elements,
      },
    },
    actions: [
      {
        id: id(COVER_SPEECH_PREFIX),
        type: 'speech',
        text: copy.narration(title, shown.length),
      },
    ],
    createdAt: now,
    updatedAt: now,
  } as unknown as Scene;
}

/** The order the cover takes: before every outline's. */
export function coverOrder(outlines: readonly SceneOutline[]): number {
  const orders = outlines.map((outline) => outline.order).filter(Number.isFinite);
  return orders.length > 0 ? Math.min(...orders) - 1 : 0;
}
