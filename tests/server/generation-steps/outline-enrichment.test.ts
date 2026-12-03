import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ENRICHMENT_TIMEOUT_MS, enrichRequirement } from '@/lib/server/generation/steps/outline';

import { fakeModel, testLogger } from './helpers';

const mocks = vi.hoisted(() => ({ callLLM: vi.fn(), streamLLM: vi.fn() }));
vi.mock('@/lib/ai/llm', () => ({ callLLM: mocks.callLLM, streamLLM: mocks.streamLLM }));

const BRIEF = 'OBJECTIVE: o\nTOPICS: a, b\nENGAGEMENT: e\nTONE: t';

function ctx(signal?: AbortSignal) {
  return { log: testLogger(), signal } as unknown as Parameters<typeof enrichRequirement>[2];
}

describe('requirement enrichment', () => {
  beforeEach(() => {
    mocks.callLLM.mockReset();
  });

  it('is a short, single call with no model fallback', async () => {
    mocks.callLLM.mockResolvedValue({ text: BRIEF });
    const enriched = await enrichRequirement('Teach fractions', fakeModel(), ctx());
    expect(enriched).toContain('## Teaching Brief');
    expect(enriched).toContain('Teach fractions');
    expect(ENRICHMENT_TIMEOUT_MS).toBeLessThanOrEqual(8_000);
    expect(mocks.callLLM).toHaveBeenCalledTimes(1);
    const [params, source, , , fallbackOptions] = mocks.callLLM.mock.calls[0]!;
    expect(source).toBe('outline-requirement-enrichment');
    expect(params.maxRetries).toBe(0);
    expect(params.abortSignal).toBeInstanceOf(AbortSignal);
    // A fallback round would run after the deadline with a fresh signal.
    expect(fallbackOptions).toEqual({ enabled: false });
  });

  it(
    'gives up at its deadline and goes on with the raw requirement',
    async () => {
      // The model never answers: only the deadline ends the call.
      mocks.callLLM.mockImplementation(
        (params: { abortSignal: AbortSignal }) =>
          new Promise((_, reject) => {
            params.abortSignal.addEventListener('abort', () =>
              reject(new DOMException('The operation was aborted', 'AbortError')),
            );
          }),
      );
      const started = Date.now();
      const result = await enrichRequirement('Teach fractions', fakeModel(), ctx());
      const elapsed = Date.now() - started;
      expect(result).toBe('Teach fractions');
      expect(elapsed).toBeGreaterThanOrEqual(ENRICHMENT_TIMEOUT_MS - 50);
      expect(elapsed).toBeLessThan(ENRICHMENT_TIMEOUT_MS + 1_500);
      expect(mocks.callLLM).toHaveBeenCalledTimes(1);
    },
    ENRICHMENT_TIMEOUT_MS + 5_000,
  );

  it('skips on a failure or an answer that is not the brief', async () => {
    mocks.callLLM.mockRejectedValueOnce(new Error('503'));
    expect(await enrichRequirement('Teach fractions', fakeModel(), ctx())).toBe('Teach fractions');
    mocks.callLLM.mockResolvedValueOnce({ text: 'Sure! Here is a lesson…' });
    expect(await enrichRequirement('Teach fractions', fakeModel(), ctx())).toBe('Teach fractions');
  });

  it('is not called for a long requirement', async () => {
    const long = 'x'.repeat(900);
    expect(await enrichRequirement(long, fakeModel(), ctx())).toBe(long);
    expect(mocks.callLLM).not.toHaveBeenCalled();
  });
});
