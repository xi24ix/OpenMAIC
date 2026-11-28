'use client';

/**
 * The voxel homepage hero: the 3d-final-ver design, laid out in design pixels
 * of the 1672x941 world art and scaled to the viewport (portrait swaps to a
 * flow layout, see app/world3d.css).
 *
 * Under the composer sits the methods bar (how the lesson is taught: the five
 * library methods as one-tap tiles, plus the library's own trigger), then the
 * Create button.
 *
 * The glass composer hosts the real composer controls as the design's chips:
 * course materials (round attach), learner options ("الضوابط"), skills
 * ("مساعدة الدرس"), speech (round mic) and the curriculum picker
 * ("رفع الفصل") — passed in as pre-built slots so all generation logic
 * stays in app/page.tsx. The Create button hands back to the same run
 * starter; hovering/typing/clicking it feeds the world scene (portal flare,
 * lantern brightening, spark burst) through the .w3-cta / #w3-prompt hooks.
 */
import { useEffect, useRef } from 'react';
import type { ReactNode } from 'react';
import { Check, MessagesSquare } from 'lucide-react';
import { LESSON_METHOD_ICONS } from '@/components/generation/lesson-methods-library';
import { useI18n } from '@/lib/hooks/use-i18n';
import { LESSON_METHODS, type LessonMethodId } from '@/lib/lesson-methods/catalog';
import { cn } from '@/lib/utils';

const DESIGN_W = 1672;
const DESIGN_H = 941;
/** Width of the hero's own column (methods bar 992px + breathing room). */
const CONTENT_W = 1080;

export function VoxelHero({
  requirement,
  onRequirementChange,
  onKeyDown,
  canGenerate,
  preparing,
  onGenerate,
  error,
  materialsCount,
  toolbarSlot,
  learnerSlot,
  skillsSlot,
  speechSlot,
  curriculumSlot,
  methods,
  onToggleMethod,
  methodsLibrarySlot,
  methodsDisabled = false,
  onOpenChat,
}: {
  requirement: string;
  onRequirementChange: (value: string) => void;
  onKeyDown: (e: React.KeyboardEvent<HTMLTextAreaElement>) => void;
  canGenerate: boolean;
  preparing: boolean;
  onGenerate: () => void;
  error: string | null;
  materialsCount: number;
  toolbarSlot: ReactNode;
  learnerSlot: ReactNode;
  skillsSlot: ReactNode;
  speechSlot: ReactNode;
  curriculumSlot: ReactNode;
  /** The lesson methods picked so far, in pick order. */
  methods: readonly LessonMethodId[];
  onToggleMethod: (id: LessonMethodId) => void;
  /** The trigger that opens the methods library (previews and details). */
  methodsLibrarySlot: ReactNode;
  methodsDisabled?: boolean;
  /** Present inside the workspace shell: opens its conversation composer. */
  onOpenChat?: () => void;
}) {
  const { t, locale } = useI18n();
  const uiRef = useRef<HTMLDivElement>(null);
  const dockRef = useRef<HTMLDivElement>(null);
  const dockRestRef = useRef<HTMLSpanElement>(null);

  // Phones: the Create bar is sticky at the bottom. While its resting place is
  // still below the screen it floats over the page and needs a backing;
  // once the page has scrolled to it, it sits on the world like everything else.
  useEffect(() => {
    const dock = dockRef.current;
    const rest = dockRestRef.current;
    if (!dock || !rest || typeof IntersectionObserver !== 'function') return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry) return;
        const bottom = entry.rootBounds?.bottom ?? innerHeight;
        const floating = !entry.isIntersecting && entry.boundingClientRect.top >= bottom - 1;
        dock.toggleAttribute('data-stuck', floating);
      },
      { threshold: 0 },
    );
    observer.observe(rest);
    return () => observer.disconnect();
  }, []);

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
  // .w3-rise entrance animations mid-delay, leaving the CTA invisible. By the
  // time this runs (2.6s) the animation is long done on real devices, so this
  // only ever force-completes a frozen one. Infinite loops (the CTA glow)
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

  // The composer's hint block: the placeholder copy, one line per <p> (intro
  // line first, then the quoted examples — the design's exact rhythm).
  const hintLines = t('upload.requirementPlaceholder')
    .split('\n')
    .filter((line) => line.trim());
  const hasText = requirement.trim().length > 0;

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
        {locale.toLowerCase().startsWith('ar') && (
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

        <section className="w3-composer w3-rise" style={{ '--d': '.5s' } as React.CSSProperties}>
          <svg className="w3-spark" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M10 1 L12.4 8.6 L20 11 L12.4 13.4 L10 21 L7.6 13.4 L0 11 L7.6 8.6Z" />
            <path
              d="M19.5 14 L20.5 17 L23.5 18 L20.5 19 L19.5 22 L18.5 19 L15.5 18 L18.5 17Z"
              opacity=".85"
            />
          </svg>
          <div className={cn('w3-field', hasText && 'has-text')}>
            <textarea
              id="w3-prompt"
              aria-label={t('upload.requirementPlaceholder')}
              value={requirement}
              onChange={(e) => onRequirementChange(e.target.value)}
              onKeyDown={onKeyDown}
            />
            <div className="w3-hints" aria-hidden="true">
              {hintLines.map((line, i) => (
                <p key={i}>{line}</p>
              ))}
            </div>
          </div>
          <div className="w3-row">
            <span className="w3-attach-slot relative inline-flex">
              {materialsCount > 0 && <span className="w3-count">{materialsCount}</span>}
              {toolbarSlot}
            </span>
            <div className="w3-chips">
              <span className="w3-chip-slot">{learnerSlot}</span>
              <span className="w3-chip-slot">{skillsSlot}</span>
              <span className="w3-chip-slot w3-chip-mic">{speechSlot}</span>
              <span className="w3-chip-slot w3-chip-curriculum">{curriculumSlot}</span>
            </div>
          </div>
        </section>

        {/* The methods bar: how the lesson is taught. One tap adds a method to
            the lesson (each becomes a scene of its own); the library button
            opens the previews and details. */}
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

        {/* Create and the reason it is not lit yet travel together: on phones
            they are one bar that stays in reach at the bottom of the screen
            (`data-stuck` gives it a backing only while it floats over the
            page); on wide screens the wrapper has no box of its own. */}
        <div className="w3-cta-dock" ref={dockRef}>
          <button
            type="button"
            className="w3-cta w3-rise"
            style={{ '--d': '.7s' } as React.CSSProperties}
            onClick={onGenerate}
            aria-disabled={!canGenerate || preparing}
          >
            <span>{preparing ? t('stage.generating') : t('home.cta')}</span>
            {/* after the label, pointing the way the text reads (mirrored in RTL) */}
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M5 12h14M12 5l7 7-7 7" />
            </svg>
          </button>

          {/* Why Create is not lit yet: the one thing still missing. */}
          {!error && !preparing && !requirement.trim() && (
            <p className="w3-cta-hint w3-rise" style={{ '--d': '.8s' } as React.CSSProperties}>
              {t('home.ctaHint')}
            </p>
          )}
        </div>
        {/* marks where the bar rests, so we know when it is floating */}
        <span className="w3-dock-rest" ref={dockRestRef} aria-hidden="true" />

        {error && (
          <div className="w3-error" role="alert">
            {error}
          </div>
        )}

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
