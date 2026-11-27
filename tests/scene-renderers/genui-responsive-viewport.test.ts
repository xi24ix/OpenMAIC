import { describe, expect, it } from 'vitest';

import {
  GENUI_LOGICAL_WIDTH,
  GENUI_RESPONSIVE_META_TAG,
  GENUI_RESPONSIVE_MIN_WIDTH,
  fitGenUiViewport,
  fitResponsiveGenUiViewport,
  isResponsiveGenUiPage,
} from '@/lib/interactive/logical-viewport';

const slot = (width: number, height: number) => ({ left: 10, top: 20, width, height });

describe('responsive interactive pages', () => {
  it('recognises the marker whatever the attribute order or quoting', () => {
    expect(isResponsiveGenUiPage(`<head>${GENUI_RESPONSIVE_META_TAG}</head>`)).toBe(true);
    expect(isResponsiveGenUiPage(`<meta content='responsive' name='maic-viewport' />`)).toBe(true);
    expect(isResponsiveGenUiPage('<META NAME="maic-viewport" CONTENT="responsive">')).toBe(true);
  });

  it('does not treat an ordinary page as responsive', () => {
    expect(isResponsiveGenUiPage('<meta name="viewport" content="width=device-width">')).toBe(
      false,
    );
    expect(isResponsiveGenUiPage('<meta name="maic-viewport" content="fixed">')).toBe(false);
    expect(isResponsiveGenUiPage('')).toBe(false);
    expect(isResponsiveGenUiPage(null)).toBe(false);
  });

  it('gives a responsive page its slot pixel for pixel on a phone', () => {
    const fitted = fitResponsiveGenUiViewport(slot(360, 640));
    expect(fitted.scale).toBe(1);
    expect(fitted.width).toBe(360);
    expect(fitted.height).toBe(640);
    expect(fitted.box).toEqual({ left: 10, top: 20, width: 360, height: 640 });
    expect(fitted.atFloor).toBe(false);
  });

  it('is what makes the difference on a phone: the logical viewport scales the same slot down', () => {
    const scaled = fitGenUiViewport(slot(360, 640));
    expect(scaled.width).toBeGreaterThanOrEqual(GENUI_LOGICAL_WIDTH);
    expect(scaled.scale).toBeLessThan(0.3);
  });

  it('scales only below the narrowest width a responsive page lays out for', () => {
    const fitted = fitResponsiveGenUiViewport(slot(GENUI_RESPONSIVE_MIN_WIDTH / 2, 400));
    expect(fitted.scale).toBeCloseTo(0.5);
    expect(fitted.width).toBeCloseTo(GENUI_RESPONSIVE_MIN_WIDTH);
    expect(fitted.height).toBeCloseTo(800);
  });

  it('collapses for a slot with no size', () => {
    expect(fitResponsiveGenUiViewport(slot(0, 300)).scale).toBe(0);
    expect(fitResponsiveGenUiViewport(slot(300, 0)).box.width).toBe(0);
  });
});
