/**
 * The first-run tour's steps, in order. `WorkspaceTour` plays whatever is here,
 * so adding, removing or reordering a step is an edit to this list, plus its
 * copy in the locale files (`workspace.tour.<id>.title` and `.body`).
 *
 * A step says:
 * - `view`: where the workspace should be while it shows (`home`, `courses`,
 *   or `classroom`: the built-in course open in the pane). Omitted keeps
 *   whatever the previous step left on screen. The workspace only moves when
 *   the user moves the tour (Next, Back, or the lit element's own click), and
 *   the light only moves once the new target has settled on screen.
 * - `target`: what to light up. Each inner list is a set of selectors whose
 *   boxes are united; the first set that matches anything wins, which is how a
 *   step covers both the expanded and the folded rail. `null` centres the card
 *   with no cut-out.
 * - `passThrough`: the lit element takes a real click, and that click is the
 *   step's way forward (the app navigates itself, as it always would).
 * - `nextLabel`: the Next button's own words, when Next does something visible
 *   (opening the course).
 * - `lines`: short icon-led lines under the body.
 * - `action`: the card's main button: open the built-in course for real, or
 *   the example prompts that send at once (the tour's last step).
 * - `needsGuide`: left out when the deployment has no built-in course or the
 *   viewer removed it from My courses.
 * - `beside`: `start` lines the card's top up with a small target's, so the
 *   card never covers what sits above it (the Create button under the methods
 *   bar).
 */

import type { LucideIcon } from 'lucide-react';

export type TourView = 'home' | 'courses' | 'classroom';

/** One selector, or a selector with a cap on how many of its matches count. */
export type TourTarget = string | { readonly selector: string; readonly max: number };

export interface TourStep {
  readonly id: string;
  readonly view?: TourView;
  readonly target: readonly (readonly TourTarget[])[] | null;
  readonly passThrough?: boolean;
  readonly nextLabel?: string;
  readonly lines?: readonly { readonly icon: LucideIcon; readonly key: string }[];
  readonly action?: 'openGuide' | 'examples';
  readonly needsGuide?: boolean;
  readonly beside?: 'center' | 'start';
}

// Alostad's home surface inside the shell (`components/home/alostad-shell-extensions.tsx`):
// the lesson composer of either interface style.
const HOME = '[data-testid="workspace-home-surface"]';

/**
 * Alostad's first-run tour, six steps: the home is walked in the order a
 * teacher uses it (what to type, where the curriculum is, how the lesson is
 * taught, what Create does), and one last step points at the rail, where
 * finished lessons and the knowledge base live. Short on purpose: a tour
 * nobody finishes teaches nothing.
 */
export const TOUR_STEPS: readonly TourStep[] = [
  { id: 'welcome', view: 'home', target: null },
  {
    id: 'prompt',
    view: 'home',
    target: [[`${HOME} .w3-composer`], [`${HOME} .aurora-composer`]],
  },
  {
    id: 'curriculum',
    view: 'home',
    target: [[`${HOME} [data-testid="curriculum-lesson-launcher"]`]],
  },
  {
    id: 'methods',
    view: 'home',
    target: [
      [`${HOME} [data-tour="lesson-methods-bar"]`],
      [`${HOME} [data-testid="lesson-methods-trigger"]`],
    ],
  },
  {
    id: 'create',
    view: 'home',
    target: [[`${HOME} .w3-cta`], [`${HOME} [data-testid="home-generate"]`]],
    beside: 'start',
  },
  {
    id: 'rail',
    view: 'home',
    // the expanded rail, the folded rail, or (phones) the bar's menu button
    target: [
      ['[data-testid="pro-nav-destinations"]'],
      ['[data-testid="pro-nav-rail-mini"]'],
      ['[data-testid="pro-mobile-menu"]'],
    ],
  },
];

/**
 * The last step's example prompts (`workspace.tour.examples.<id>.label` and
 * `.prompt`): short topics that generate quickly, learners first, one teacher.
 */
export const TOUR_EXAMPLES = ['sky', 'interest', 'teach'] as const;
