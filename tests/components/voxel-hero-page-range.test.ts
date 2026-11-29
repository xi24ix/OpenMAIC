import { describe, expect, it } from 'vitest';

import { formatPageRange } from '@/components/home/voxel-hero';

describe('formatPageRange (the prompt box PDF token)', () => {
  it('folds consecutive pages into ranges', () => {
    expect(formatPageRange([1, 2, 3])).toBe('1–3');
    expect(formatPageRange([1, 2, 3, 5, 7, 8])).toBe('1–3, 5, 7–8');
  });

  it('sorts and de-duplicates the picked pages', () => {
    expect(formatPageRange([8, 7, 1, 1, 3, 2])).toBe('1–3, 7–8');
  });

  it('keeps a single page as is and uses the given separator', () => {
    expect(formatPageRange([4])).toBe('4');
    expect(formatPageRange([1, 4], '، ')).toBe('1، 4');
  });

  it('returns nothing for no pages', () => {
    expect(formatPageRange([])).toBe('');
  });
});
