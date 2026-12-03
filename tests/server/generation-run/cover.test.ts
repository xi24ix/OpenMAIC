import { describe, expect, it } from 'vitest';

import { validateAppScene } from '@/lib/document-store/validators';
import {
  buildCoverScene,
  contrast,
  coverLanguage,
  coverOrder,
  coverPalette,
  coverPoints,
  coverSubtitle,
} from '@/lib/server/generation/run/cover';
import type { SceneOutline } from '@/lib/types/generation';

function outline(order: number, title: string, type: SceneOutline['type'] = 'slide'): SceneOutline {
  return { id: `o${order}`, type, title, description: '', keyPoints: [], order } as SceneOutline;
}

const ARABIC = [
  outline(1, 'لماذا يصعب دفع العربة الممتلئة؟'),
  outline(2, 'القوة والكتلة والتسارع'),
  outline(3, 'مختبر العربة', 'interactive'),
  outline(4, 'كيف نحسب الكمية المجهولة؟'),
  outline(5, 'تحدي الكمية المفقودة', 'interactive'),
  outline(6, 'خلاصة الدرس'),
  outline(7, 'اختبر فهمك', 'quiz'),
];

const DIRECTIVE = [
  '- Visual concept: x',
  '- Palette (use ONLY these hexes): #f8fafc, #1e293b, #2563eb, #f97316, #16a34a',
  '- Background mode: light',
  '- Motion personality: calm',
].join('\n');

type Element = {
  type: string;
  left: number;
  top: number;
  width: number;
  height: number;
  content?: string;
  defaultColor?: string;
};

function elementsOf(scene: ReturnType<typeof buildCoverScene>): Element[] {
  return (scene.content as unknown as { canvas: { elements: Element[] } }).canvas.elements;
}

describe('the cover scene', () => {
  it('is a valid slide of the course title, a subtitle and the main points, before every scene', () => {
    const scene = buildCoverScene({
      stageId: 'stage-1',
      courseTitle: 'قانون نيوتن الثاني',
      outlines: ARABIC,
      requirement: 'اشرح قانون نيوتن الثاني لطلاب الصف التاسع',
      languageDirective: 'قدّم الدرس باللغة العربية',
      designDirective: DIRECTIVE,
      order: coverOrder(ARABIC),
    });
    expect(validateAppScene(scene).valid).toBe(true);
    expect(scene.type).toBe('slide');
    expect(scene.stageId).toBe('stage-1');
    expect(scene.order).toBe(0);
    expect(scene.title).toBe('قانون نيوتن الثاني');
    const texts = elementsOf(scene)
      .filter((element) => element.type === 'text')
      .map((element) => element.content ?? '');
    const all = texts.join('\n');
    expect(all).toContain('قانون نيوتن الثاني');
    expect(all).toContain('الصف التاسع');
    // Five points at most; the quiz gives way when there are more scenes.
    expect(all).toContain('لماذا يصعب دفع العربة الممتلئة؟');
    expect(all).toContain('تحدي الكمية المفقودة');
    expect(all).not.toContain('اختبر فهمك');
    expect(all).not.toContain('خلاصة الدرس');
    // Right-to-left for an Arabic lesson.
    expect(texts.filter((text) => /direction:rtl/.test(text)).length).toBeGreaterThan(3);
    expect(all).not.toContain('direction:ltr');
    // One templated narration line in the lesson's language, no audio.
    const speeches = (scene.actions ?? []).filter((action) => action.type === 'speech');
    expect(speeches).toHaveLength(1);
    expect((speeches[0] as { text: string }).text).toContain('قانون نيوتن الثاني');
    expect((speeches[0] as { audioId?: string }).audioId).toBeUndefined();
    // Every element stays on the canvas horizontally (decoration aside).
    for (const element of elementsOf(scene).filter((e) => e.type === 'text')) {
      expect(element.left).toBeGreaterThanOrEqual(0);
      expect(element.left + element.width).toBeLessThanOrEqual(1000);
    }
  });

  it('sets large type and keeps every line on the slide, even for a long title', () => {
    const sizes = (scene: ReturnType<typeof buildCoverScene>) =>
      elementsOf(scene)
        .filter((e) => e.type === 'text')
        .map((e) => Number(/font-size:(\d+)px/.exec(e.content ?? '')?.[1] ?? 0));
    const short = buildCoverScene({
      stageId: 's',
      courseTitle: 'قانون نيوتن الثاني',
      outlines: ARABIC,
      requirement: 'اشرح قانون نيوتن الثاني لطلاب الصف التاسع',
      designDirective: DIRECTIVE,
      order: 0,
    });
    const shortSizes = sizes(short);
    expect(Math.max(...shortSizes)).toBeGreaterThanOrEqual(48);
    // Chip, label and every point text read at 20px or more (badge digits aside).
    expect(shortSizes.filter((size) => size >= 20).length).toBeGreaterThanOrEqual(7);
    const long = buildCoverScene({
      stageId: 's',
      courseTitle: 'قانون نيوتن الثاني للحركة وتطبيقاته العملية في الحياة اليومية والمختبر المدرسي',
      outlines: ARABIC,
      requirement: 'اشرح',
      order: 0,
    });
    for (const scene of [short, long]) {
      const texts = elementsOf(scene).filter((e) => e.type === 'text');
      for (const element of texts) {
        expect(element.top).toBeGreaterThanOrEqual(0);
        expect(element.top + element.height).toBeLessThanOrEqual(562.5);
        expect(element.left).toBeGreaterThanOrEqual(0);
        expect(element.left + element.width).toBeLessThanOrEqual(1000);
      }
    }
    // A two-line title leaves room for four points.
    const longPoints = elementsOf(long).filter(
      (e) => e.type === 'text' && /^<p[^>]*><strong>\d<\/strong>/.test(e.content ?? ''),
    );
    expect(longPoints.length).toBeGreaterThanOrEqual(3);
    expect(longPoints.length).toBeLessThanOrEqual(4);
    const speech = long.actions!.find((action) => action.type === 'speech') as { text: string };
    expect(speech.text).toContain(`${longPoints.length} محاور`);
  });

  it('reads left-to-right, in English, for an English lesson', () => {
    const scene = buildCoverScene({
      stageId: 's',
      courseTitle: "Newton's Second Law",
      outlines: [
        outline(0, 'Force and mass'),
        outline(1, 'Acceleration'),
        outline(2, 'Quiz', 'quiz'),
      ],
      requirement: "Explain Newton's second law to grade 9 students",
      languageDirective: 'Teach in English.',
      order: -1,
    });
    const all = elementsOf(scene)
      .map((element) => element.content ?? '')
      .join('\n');
    expect(all).toContain('direction:ltr');
    expect(all).not.toContain('direction:rtl');
    expect(all).toContain('Grade 9');
    expect(all).toContain('Quiz');
    const speech = scene.actions!.find((action) => action.type === 'speech') as { text: string };
    expect(speech.text).toMatch(/^Welcome!/);
    expect(speech.text).toContain('3 main ideas');
  });

  it('takes an order before every outline, whatever their numbering', () => {
    expect(coverOrder(ARABIC)).toBe(0);
    expect(coverOrder([outline(0, 'a'), outline(1, 'b')])).toBe(-1);
    expect(coverOrder([])).toBe(0);
  });

  it('keeps text readable against the palette background, light or dark', () => {
    const light = coverPalette(DIRECTIVE);
    expect(light.background).toBe('#f8fafc');
    expect(contrast(light.ink, light.background)).toBeGreaterThanOrEqual(7);
    expect(contrast(light.accentInk, light.accent)).toBeGreaterThanOrEqual(3);
    const dark = coverPalette(DIRECTIVE.replace('light', 'dark'));
    expect(dark.background).toBe('#1e293b');
    expect(contrast(dark.ink, dark.background)).toBeGreaterThanOrEqual(7);
    // No palette: a calm default.
    expect(coverPalette(undefined).background).toBe('#f8fafc');
  });

  it('detects the lesson language from its script, then from the directive', () => {
    expect(coverLanguage({ texts: ['قانون نيوتن'] })).toBe('ar');
    expect(coverLanguage({ texts: ['牛顿第二定律'] })).toBe('zh');
    expect(coverLanguage({ texts: ['ニュートンの法則'] })).toBe('ja');
    expect(
      coverLanguage({ texts: ['La deuxième loi'], languageDirective: 'Enseigner en français' }),
    ).toBe('fr');
    expect(coverLanguage({ texts: ['Second law'] })).toBe('en');
  });

  it('names a grade only when the request does', () => {
    expect(coverSubtitle('اشرح قانون أوم لطلاب الصف العاشر')).toBe('الصف العاشر');
    expect(coverSubtitle('Explain photosynthesis for grade 7')).toBe('Grade 7');
    expect(coverSubtitle('Explain photosynthesis')).toBeNull();
  });

  it('lists unique titles, at most five', () => {
    const points = coverPoints([...ARABIC, outline(8, 'القوة والكتلة والتسارع')]);
    expect(points).toHaveLength(5);
    expect(new Set(points).size).toBe(5);
  });
});
