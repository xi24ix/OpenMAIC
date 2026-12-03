/**
 * The lesson standard in the assembled prompts: the scene-content step's
 * widget and slide prompts and the scene-actions step's prompt, captured at
 * the model call (mocked — no provider is reached).
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { GENUI_RESPONSIVE_META_TAG } from '@/lib/interactive/logical-viewport';
import { generateSceneActions } from '@/lib/server/generation/steps/scene-actions';
import { generateSceneContent } from '@/lib/server/generation/steps/scene-content';
import type { SceneOutline } from '@/lib/types/generation';

import { fakeModel, testLogger } from './helpers';

const mocks = vi.hoisted(() => ({ callLLM: vi.fn() }));
vi.mock('@/lib/ai/llm', () => ({ callLLM: mocks.callLLM, streamLLM: vi.fn() }));

const ctx = {
  log: testLogger(),
  workspaceId: null,
  resolveVisionImages: async (images: readonly { id: string; src: string }[]) => [...images],
};

const DIRECTIVE =
  '- Palette (use ONLY these hexes): #f7fafc, #1f2a44, #2f80ed\n- Background mode: light';

function prompts(): { system: string; user: string }[] {
  return mocks.callLLM.mock.calls.map(([params]) => ({
    system: (params as { system: string }).system,
    user: (params as { prompt: string }).prompt,
  }));
}

const simulation: SceneOutline = {
  id: 'sim',
  type: 'interactive',
  title: 'محاكاة قانون أوم',
  description: 'حرّك الجهد والمقاومة',
  keyPoints: ['الجهد يدفع', 'المقاومة تعيق'],
  order: 2,
  widgetType: 'simulation',
  widgetOutline: { concept: 'قانون أوم', keyVariables: ['الجهد', 'المقاومة'] },
};

describe('lesson standard in the assembled prompts', () => {
  beforeEach(() => {
    mocks.callLLM.mockReset();
  });

  it('gives the widget writer the responsive, one-task contract and the lesson palette', async () => {
    mocks.callLLM.mockResolvedValue({
      text: '<!DOCTYPE html><html lang="ar" dir="rtl"><head></head><body><button>ابدأ</button></body></html>',
    });
    await generateSceneContent(
      {
        outline: simulation,
        languageDirective: 'Teach in Arabic.',
        designDirective: DIRECTIVE,
        model: fakeModel(),
      },
      ctx,
    );
    const all = prompts()
      .map(({ system, user }) => `${system}\n${user}`)
      .join('\n');
    expect(all).toContain(GENUI_RESPONSIVE_META_TAG);
    expect(all).toContain('ONE clear task');
    expect(all).toContain('#f7fafc, #1f2a44, #2f80ed');
    expect(all).toContain('never switch to a dark theme the directive did not choose');
    // The page contract: controls and visual both visible on small frames.
    expect(all).toContain('375×520');
    expect(all).toContain('fully visible and never overlap');
    // Labels follow the lesson language; no utility framework is required.
    expect(all).not.toMatch(/[\u4e00-\u9fff]/);
    expect(all).not.toContain('md:flex-row');
    expect(all).not.toContain('max-h-[40vh]');
    expect(all).toContain('in the course language');
    // The REVEAL_ELEMENT sample follows the hidden-attribute rule.
    expect(all).not.toContain("style.display = ''");
  });

  it('gives the game writer labels in the course language', async () => {
    mocks.callLLM.mockResolvedValue({
      text: '<!DOCTYPE html><html lang="ar" dir="rtl"><head></head><body><button>ابدأ</button></body></html>',
    });
    await generateSceneContent(
      {
        outline: {
          ...simulation,
          id: 'game',
          widgetType: 'game',
          widgetOutline: { gameType: 'puzzle' },
        },
        languageDirective: 'Teach in Arabic.',
        designDirective: DIRECTIVE,
        model: fakeModel(),
      },
      ctx,
    );
    const all = prompts()
      .map(({ system, user }) => `${system}\n${user}`)
      .join('\n');
    expect(all).not.toMatch(/[\u4e00-\u9fff]/);
    expect(all).toContain('label in the course language');
  });

  it('gives the slide writer the shared palette and the theme rules', async () => {
    mocks.callLLM.mockResolvedValue({
      text: JSON.stringify({ elements: [], background: { type: 'solid', color: '#f7fafc' } }),
    });
    await generateSceneContent(
      {
        outline: {
          id: 'teach',
          type: 'slide',
          title: 'ثلاث كميات',
          description: 'الجهد والتيار والمقاومة',
          keyPoints: ['الجهد'],
          order: 1,
        },
        languageDirective: 'Teach in Arabic.',
        designDirective: DIRECTIVE,
        model: fakeModel(),
      },
      ctx,
    );
    const user = prompts()[0]!.user;
    expect(user).toContain('#f7fafc, #1f2a44, #2f80ed');
    expect(user).toContain('Lesson standard (every scene of this lesson)');
    expect(user).toContain('Western digits');
    expect(user).toContain('Spoken narration instead says every number, unit and formula in words');
    // A slide prompt never carries the widget page contract.
    expect(user).not.toContain(GENUI_RESPONSIVE_META_TAG);
  });

  it('gives the actions writer the narration rules', async () => {
    mocks.callLLM.mockResolvedValue({
      text: JSON.stringify([{ type: 'text', content: 'فكّروا في هذا السؤال.' }]),
    });
    await generateSceneActions(
      {
        outline: { ...simulation, type: 'slide', widgetType: undefined, widgetOutline: undefined },
        allOutlines: [simulation],
        content: { elements: [], background: { type: 'solid', color: '#fff' } } as never,
        stageId: 'stage',
        languageDirective: 'Teach in Arabic.',
        model: fakeModel(),
      },
      ctx,
    );
    const all = prompts()
      .map(({ system, user }) => `${system}\n${user}`)
      .join('\n');
    expect(all).toContain('Teach in Arabic.');
    expect(all).toContain('Narration standard:');
    expect(all).toContain('Modern Standard Arabic');
    // On-screen digits and notation; spoken numbers and formulas in words.
    expect(all).toContain('Digits and formula notation are for on-screen text only');
    expect(all).toContain('unless the language directive asks for numbers in words');
  });
});
