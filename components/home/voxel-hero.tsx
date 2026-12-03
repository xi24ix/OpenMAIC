'use client';

/**
 * The voxel homepage hero: the 3d-final-ver design, laid out in design pixels
 * of the 1672x941 world art and scaled to the viewport (portrait swaps to a
 * flow layout, see app/world3d.css).
 *
 * The prompt box is the shared home composer (components/home/home-composer.tsx,
 * also used by the Aurora hero): one rounded container, the topic on top, what
 * was added as removable tokens, one toolbar row with Create inside it, and a
 * «المزيد» sheet for the pickers a narrow box folds away.
 *
 * Under the box sits the methods bar (how the lesson is taught: the five
 * library methods as one-tap tiles, plus the library's own trigger) on
 * tablets and up; phones reach the same library from the methods token.
 *
 * The pickers are the real composer controls, passed in as pre-built slots so
 * all generation logic stays in app/classic-home.tsx. Create hands back to the
 * same run starter; hovering/typing/clicking it feeds the world scene (portal
 * flare, lantern brightening, spark burst) through the .w3-cta / #w3-prompt
 * hooks.
 */
import { useEffect, useRef } from 'react';
import type { ReactNode } from 'react';
import { Check, MessagesSquare } from 'lucide-react';
import { LESSON_METHOD_ICONS } from '@/components/generation/lesson-methods-library';
import { HomeComposer, type HomeComposerProps } from '@/components/home/home-composer';
import { useI18n } from '@/lib/hooks/use-i18n';
import { LESSON_METHODS } from '@/lib/lesson-methods/catalog';

// Kept here for the callers and tests that import it from the hero.
export { formatPageRange } from '@/components/home/home-composer';

const DESIGN_H = 941;
/** Width of the hero's own column (methods bar 992px + breathing room). */
const CONTENT_W = 1080;

export function VoxelHero({
  methodsLibrarySlot,
  onOpenChat,
  ...composer
}: Omit<HomeComposerProps, 'variant' | 'className' | 'style'> & {
  /** The trigger that opens the methods library (previews and details). */
  methodsLibrarySlot: ReactNode;
  /** Present inside the workspace shell: opens its conversation composer. */
  onOpenChat?: () => void;
}) {
  const { t, locale } = useI18n();
  const uiRef = useRef<HTMLDivElement>(null);
  const { methods, onToggleMethod, methodsDisabled = false, error } = composer;

  // fit(): scale the 1672x941 stage to the viewport (portrait uses the flow
  // layout instead, see the media query in world3d.css).
  useEffect(() => {
    const ui = uiRef.current;
    if (!ui) return;
    const portrait = matchMedia('(max-aspect-ratio: 1/1), (max-width: 760px)');
    // The hero's own box, not the window: inside the workspace shell the hero
    // shares the row with the rail, and scaling to the window would overflow.
    const hero = ui.parentElement;
    const fit = () => {
      if (portrait.matches) {
        ui.style.removeProperty('--s');
        return;
      }
      const width = hero?.clientWidth || innerWidth;
      const height = hero?.clientHeight || innerHeight;
      // Fit the composition, not the art: everything interactive sits in the
      // middle CONTENT_W design pixels (the stage is centred, so its margins
      // may run off a narrow pane). A 1024px tablet then gets controls at
      // about 0.8 scale instead of 0.58.
      ui.style.setProperty('--s', String(Math.min(width / CONTENT_W, height / DESIGN_H)));
    };
    addEventListener('resize', fit);
    const observer =
      hero && typeof ResizeObserver === 'function' ? new ResizeObserver(fit) : undefined;
    if (hero) observer?.observe(hero);
    fit();
    return () => {
      removeEventListener('resize', fit);
      observer?.disconnect();
    };
  }, []);

  // Failsafe for throttled webviews: a backgrounded pane can freeze the
  // .w3-rise entrance animations mid-delay, leaving the composer invisible. By
  // the time this runs (2.6s) the animation is long done on real devices, so
  // this only ever force-completes a frozen one. Infinite loops (the CTA glow)
  // can't be finished and would throw, so each animation is guarded.
  useEffect(() => {
    const timer = setTimeout(() => {
      document.querySelectorAll<HTMLElement>('.w3-rise').forEach((el) => {
        el.getAnimations?.().forEach((a) => {
          try {
            if (a.effect?.getComputedTiming?.().iterations === Infinity) return;
            a.finish();
          } catch {
            /* not finishable — leave it */
          }
        });
      });
    }, 2600);
    return () => clearTimeout(timer);
  }, []);

  const scrollToLibrary = () => {
    document.getElementById('w3-library')?.scrollIntoView({
      behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
    });
  };

  const isArabic = locale.toLowerCase().startsWith('ar');

  return (
    <section className="w3-hero" aria-label={t('home.slogan')}>
      <div className="w3-ui" ref={uiRef}>
        <div className="w3-badge w3-rise" style={{ '--d': '.2s' } as React.CSSProperties}>
          <span>{t('home.badge')}</span> <i />
        </div>

        <h1 className="w3-headline w3-rise" style={{ '--d': '.35s' } as React.CSSProperties}>
          <span className="w3-t">{t('home.sloganLine1')}</span>
          <br />
          <span className="w3-t">
            {t('home.sloganLine2')} <span className="w3-hl">{t('home.sloganHighlight')}</span>
          </span>
        </h1>
        {/* the swoosh underlines the highlighted tail — its position is tuned
            to the Arabic headline, so other locales skip it */}
        {isArabic && (
          <svg
            className="w3-swoosh w3-rise"
            style={{ '--d': '.55s' } as React.CSSProperties}
            viewBox="0 0 420 36"
            aria-hidden="true"
          >
            <defs>
              <linearGradient id="w3-sw" x1="0" x2="1">
                <stop offset="0" stopColor="#df5a30" />
                <stop offset=".6" stopColor="#ec7344" />
                <stop offset="1" stopColor="#ff9a5a" stopOpacity=".05" />
              </linearGradient>
            </defs>
            <path
              d="M2 25 C80 21 180 17 300 16.5 C360 16.5 400 17 418 18 C385 19.5 345 21 300 22.5 C200 26 100 31 8 34 C-2 32 -2 28 2 25Z"
              fill="url(#w3-sw)"
            />
          </svg>
        )}

        {/* The column under the headline: the prompt box, why Create is not
            lit yet, the methods bar, and the way into the chat. */}
        <div className="w3-stack">
          <HomeComposer
            {...composer}
            variant="voxel"
            className="w3-rise"
            style={{ '--d': '.5s' } as React.CSSProperties}
          />

          {/* The methods bar: how the lesson is taught. One tap adds a method to
              the lesson (each becomes a scene of its own); the library button
              opens the previews and details. Tablets and up; phones use the
              methods token in the box. */}
          <section
            className="w3-methods w3-rise"
            style={{ '--d': '.62s' } as React.CSSProperties}
            aria-label={t('lessonMethods.title')}
            data-tour="lesson-methods-bar"
          >
            <div className="w3-methods-lead">
              <span className="w3-methods-title">{t('lessonMethods.barTitle')}</span>
              <span className="w3-methods-slot">{methodsLibrarySlot}</span>
            </div>
            <div className="w3-methods-list" role="group" aria-label={t('lessonMethods.barTitle')}>
              {LESSON_METHODS.map((method) => {
                const Icon = LESSON_METHOD_ICONS[method.id];
                const active = methods.includes(method.id);
                return (
                  <button
                    key={method.id}
                    type="button"
                    className="w3-method"
                    aria-pressed={active}
                    disabled={methodsDisabled}
                    onClick={() => onToggleMethod(method.id)}
                    title={t(`lessonMethods.items.${method.id}.tagline`)}
                    data-testid={`lesson-method-tile-${method.id}`}
                    style={{ '--method-accent': method.accent } as React.CSSProperties}
                  >
                    <span className="w3-method-icon" aria-hidden="true">
                      {active ? <Check /> : <Icon />}
                    </span>
                    <span className="w3-method-name">
                      {t(`lessonMethods.items.${method.id}.short`)}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          {onOpenChat && !error && (
            <button
              type="button"
              className="w3-chat-link w3-rise"
              style={{ '--d': '.9s' } as React.CSSProperties}
              onClick={onOpenChat}
              data-testid="home-open-chat"
            >
              <MessagesSquare aria-hidden="true" />
              <span>{t('home.openChat')}</span>
            </button>
          )}
        </div>

        <button
          type="button"
          className="w3-scroll w3-rise"
          style={{ '--d': '1.1s' } as React.CSSProperties}
          onClick={scrollToLibrary}
          aria-label={t('classroom.recentClassrooms')}
        >
          <div className="w3-mouse" />
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M6 9l6 6 6-6" />
          </svg>
        </button>
      </div>
    </section>
  );
}
