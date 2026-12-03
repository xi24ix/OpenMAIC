// @vitest-environment jsdom
/**
 * A tour step must name controls the viewer can see. The home's prompt box
 * folds some pickers behind «المزيد» when it is narrow, so a step with
 * `compactWhen` says its `.bodyCompact` copy while that selector matches
 * something on screen, and its `.body` copy otherwise.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/hooks/use-i18n', () => ({ useI18n: () => ({ t: (key: string) => key }) }));

import { WorkspaceTour } from '@/components/workbench/workspace/WorkspaceTour';
import { TOUR_STEPS, type TourStep } from '@/components/workbench/workspace/tour-steps';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const STEPS: TourStep[] = [{ id: 'curriculum', target: null, compactWhen: '#more' }];

let root: Root;
let more: HTMLButtonElement;

async function frames(n = 3) {
  for (let i = 0; i < n; i += 1) {
    await act(async () => {
      await new Promise((resolve) => requestAnimationFrame(() => resolve(null)));
    });
  }
}

/** jsdom lays nothing out: give «المزيد» a box, or take it away. */
function setShown(shown: boolean) {
  more.getBoundingClientRect = () =>
    ({ width: shown ? 80 : 0, height: shown ? 44 : 0, x: 0, y: 0 }) as DOMRect;
}

const body = () => document.querySelector('.ws-tour-body')?.textContent;

beforeEach(async () => {
  more = document.createElement('button');
  more.id = 'more';
  document.body.appendChild(more);
  setShown(false);
  const host = document.createElement('div');
  host.className = 'ws-root';
  document.body.appendChild(host);
  root = createRoot(host);
  await act(async () => {
    root.render(
      createElement(WorkspaceTour, {
        steps: STEPS,
        onNavigate: () => {},
        onEnd: () => {},
        onSendExample: () => {},
      }),
    );
  });
  await frames();
});

afterEach(async () => {
  await act(async () => root.unmount());
  document.body.innerHTML = '';
});

it('says the full copy while every picker is on screen', () => {
  expect(body()).toBe('workspace.tour.curriculum.body');
});

it('says the compact copy while the box folds its pickers behind «المزيد»', async () => {
  setShown(true);
  await frames();
  expect(body()).toBe('workspace.tour.curriculum.bodyCompact');
  setShown(false);
  await frames();
  expect(body()).toBe('workspace.tour.curriculum.body');
});

describe('the first-run tour copy', () => {
  const dir = join(process.cwd(), 'lib/i18n/locales');
  const compactSteps = TOUR_STEPS.filter((step) => step.compactWhen).map((step) => step.id);

  it('has steps that change their copy on a folded box', () => {
    expect(compactSteps).toEqual(expect.arrayContaining(['curriculum', 'methods']));
  });

  for (const file of readdirSync(dir).filter((name) => name.endsWith('.json'))) {
    it(`${file} has the compact copy of every such step`, () => {
      const tour = JSON.parse(readFileSync(join(dir, file), 'utf8')).workspace.tour;
      for (const id of compactSteps) {
        expect(typeof tour[id].bodyCompact).toBe('string');
        expect(tour[id].bodyCompact.length).toBeGreaterThan(0);
      }
    });
  }
});
