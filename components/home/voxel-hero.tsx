'use client';

/**
 * The voxel homepage hero: the 3d-final-ver design, laid out in design pixels
 * of the 1672x941 world art and scaled to the viewport (portrait swaps to a
 * flow layout, see app/world3d.css).
 *
 * The prompt box follows the chat-composer pattern (one rounded container, the
 * text on top, what was added as tokens, one toolbar row): the topic grows
 * with what is typed up to a ceiling and then scrolls; under it the lesson's
 * additions (attached files with their pages, skills, and on phones the picked
 * methods) are removable tokens; the last row holds the quiet buttons that
 * OPEN the pickers on the start side and the one Create action on the end
 * side. A narrow box folds the less used pickers behind «المزيد», a sheet that
 * lists every option with its current value and opens the real picker.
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
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import {
  AlertCircle,
  Check,
  ChevronLeft,
  ChevronRight,
  FileText,
  GraduationCap,
  LayoutGrid,
  Loader2,
  MessagesSquare,
  MoreHorizontal,
  Paperclip,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import { LESSON_METHOD_ICONS } from '@/components/generation/lesson-methods-library';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { useI18n } from '@/lib/hooks/use-i18n';
import type { CourseMaterialEntry } from '@/lib/generation-run-client/use-course-materials';
import { LESSON_METHODS, lessonMethod, type LessonMethodId } from '@/lib/lesson-methods/catalog';
import { cn } from '@/lib/utils';

const DESIGN_H = 941;
/** Width of the hero's own column (methods bar 992px + breathing room). */
const CONTENT_W = 1080;

/** The pickers the toolbar hosts; the options sheet opens them by name. */
type ToolId = 'attach' | 'curriculum' | 'skills' | 'learner' | 'methods';

/** 1,2,3,5 → "1–3، 5" (the separator follows the locale). */
export function formatPageRange(pages: readonly number[], separator = ', '): string {
  const sorted = [...new Set(pages)].sort((a, b) => a - b);
  const parts: string[] = [];
  let start = sorted[0];
  let prev = sorted[0];
  for (let i = 1; i <= sorted.length; i += 1) {
    const page = sorted[i];
    if (page === prev + 1) {
      prev = page;
      continue;
    }
    if (start !== undefined) parts.push(start === prev ? `${start}` : `${start}–${prev}`);
    start = page;
    prev = page;
  }
  return parts.join(separator);
}

export function VoxelHero({
  requirement,
  onRequirementChange,
  onKeyDown,
  canGenerate,
  preparing,
  onGenerate,
  error,
  disabledReason,
  toolbarSlot,
  learnerSlot,
  skillsSlot,
  speechSlot,
  curriculumSlot,
  methods,
  onToggleMethod,
  methodsLibrarySlot,
  methodsTokenSlot,
  methodsDisabled = false,
  skills,
  onRemoveSkill,
  materials,
  onRemoveMaterial,
  materialsLocked = false,
  learnerSummary,
  onOpenChat,
}: {
  requirement: string;
  onRequirementChange: (value: string) => void;
  onKeyDown: (e: React.KeyboardEvent<HTMLTextAreaElement>) => void;
  canGenerate: boolean;
  preparing: boolean;
  onGenerate: () => void;
  error: string | null;
  /** Why Create is not lit yet (null/undefined when it is). */
  disabledReason?: string | null;
  /** The attach trigger (course materials, with its own popover). */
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
  /** The same library's trigger as the phones' methods token. */
  methodsTokenSlot: ReactNode;
  methodsDisabled?: boolean;
  /** The picked skills, as tokens. */
  skills: readonly { readonly id: string; readonly label: string }[];
  onRemoveSkill: (id: string) => void;
  /** The attached course materials, as tokens. */
  materials: readonly CourseMaterialEntry[];
  onRemoveMaterial: (id: string) => void;
  materialsLocked?: boolean;
  /** The learner options in one line (the options sheet shows it). */
  learnerSummary: string;
  /** Present inside the workspace shell: opens its conversation composer. */
  onOpenChat?: () => void;
}) {
  const { t, locale } = useI18n();
  const uiRef = useRef<HTMLDivElement>(null);
  const composerRef = useRef<HTMLElement>(null);
  const fieldRef = useRef<HTMLTextAreaElement>(null);
  const toolbarRef = useRef<HTMLDivElement>(null);
  const tokensRef = useRef<HTMLDivElement>(null);
  const [moreOpen, setMoreOpen] = useState(false);
  // The picker the options sheet hands over to once it has closed.
  const pendingTool = useRef<ToolId | null>(null);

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

  // The topic grows with what is typed, up to the ceiling the stylesheet sets
  // (max-height), then scrolls.
  const autosize = useCallback(() => {
    const field = fieldRef.current;
    if (!field) return;
    field.style.height = 'auto';
    field.style.height = `${field.scrollHeight}px`;
  }, []);
  useLayoutEffect(autosize, [requirement, autosize]);
  useEffect(() => {
    const field = fieldRef.current;
    if (!field || typeof ResizeObserver !== 'function') return;
    let width = field.clientWidth;
    const observer = new ResizeObserver(() => {
      if (field.clientWidth === width) return;
      width = field.clientWidth;
      autosize();
    });
    observer.observe(field);
    return () => observer.disconnect();
  }, [autosize]);

  // The on-screen keyboard: the visual viewport's height caps the topic
  // (--w3-vvh), and while typing the toolbar (and Create) is kept above the
  // keyboard instead of under it.
  useEffect(() => {
    const viewport = window.visualViewport;
    const ui = uiRef.current;
    if (!viewport || !ui) return;
    const reveal = () => {
      const toolbar = toolbarRef.current;
      if (!toolbar || document.activeElement !== fieldRef.current) return;
      const bottom = toolbar.getBoundingClientRect().bottom;
      const visibleBottom = viewport.offsetTop + viewport.height;
      if (bottom > visibleBottom - 4) toolbar.scrollIntoView({ block: 'end', inline: 'nearest' });
    };
    const update = () => {
      ui.style.setProperty('--w3-vvh', `${Math.round(viewport.height)}px`);
      requestAnimationFrame(reveal);
    };
    update();
    viewport.addEventListener('resize', update);
    const field = fieldRef.current;
    const onFocus = () => setTimeout(reveal, 320);
    field?.addEventListener('focus', onFocus);
    return () => {
      viewport.removeEventListener('resize', update);
      field?.removeEventListener('focus', onFocus);
    };
  }, []);

  // The tokens wrap to two lines; past that they become one row that scrolls
  // sideways, so the toolbar never moves far from the text.
  useLayoutEffect(() => {
    const row = tokensRef.current;
    if (!row) return;
    const measure = () => {
      const list = row.firstElementChild as HTMLElement | null;
      if (!list) return;
      // Measure the wrapped layout, then decide (no paint in between).
      row.removeAttribute('data-scroll');
      const tokens = [...list.children].filter(
        (child) => (child as HTMLElement).offsetHeight > 0,
      ) as HTMLElement[];
      // Count the lines (tokens on one line can sit a pixel or two apart).
      const tops = tokens.map((token) => token.offsetTop).sort((a, b) => a - b);
      const lines = tops.filter((top, i) => i === 0 || top - tops[i - 1] > 12).length;
      row.toggleAttribute('data-scroll', lines > 2);
    };
    measure();
    if (typeof ResizeObserver !== 'function') return;
    let width = row.clientWidth;
    const observer = new ResizeObserver(() => {
      if (row.clientWidth === width) return;
      width = row.clientWidth;
      measure();
    });
    observer.observe(row);
    return () => observer.disconnect();
  });

  const scrollToLibrary = () => {
    document.getElementById('w3-library')?.scrollIntoView({
      behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
    });
  };

  /** Open one of the pickers the toolbar hosts (or folds) by its trigger. */
  const openTool = useCallback((tool: ToolId) => {
    const trigger = uiRef.current?.querySelector<HTMLButtonElement>(
      `[data-tool="${tool}"] button:not(:disabled)`,
    );
    trigger?.click();
  }, []);

  // Astryx-style body click: empty space in the box puts the caret in the topic.
  const focusFromBody = (event: React.MouseEvent<HTMLElement>) => {
    const target = event.target as HTMLElement;
    if (target.closest('button, a, input, textarea, select, [role="button"], [data-token]')) return;
    fieldRef.current?.focus();
  };

  // The composer's hint block: the placeholder copy, one line per <p> (intro
  // line first, then the quoted examples — the design's exact rhythm).
  const hintLines = t('upload.requirementPlaceholder')
    .split('\n')
    .filter((line) => line.trim());
  const hasText = requirement.trim().length > 0;
  const createDisabled = !canGenerate || preparing;
  // Why Create is not lit yet: the one thing still missing.
  const hint = !error && !preparing ? (disabledReason ?? null) : null;
  const isArabic = locale.toLowerCase().startsWith('ar');
  const listSeparator = isArabic ? '، ' : ', ';
  const Chevron = isArabic ? ChevronLeft : ChevronRight;

  const handleCreate = () => {
    if (createDisabled) {
      // Not lit: say why (the hint under the box) and put the caret where the
      // missing thing goes, instead of starting anything.
      if (!hasText) fieldRef.current?.focus();
      return;
    }
    onGenerate();
  };

  const materialToken = (material: CourseMaterialEntry) => {
    const pages =
      material.selectedPages && material.selectedPages.length > 0
        ? t('home.composer.pages', {
            range: formatPageRange(material.selectedPages, listSeparator),
          })
        : null;
    const busy = material.status === 'uploading' || material.status === 'extracting';
    const failed = material.status === 'failed';
    const needsPages = material.status === 'select-pages';
    const status = failed
      ? t('toolbar.materialFailed')
      : needsPages
        ? t('toolbar.materialSelectPages')
        : material.status === 'uploading'
          ? t('toolbar.materialUploading', { percent: Math.round(material.progress * 100) })
          : material.status === 'extracting'
            ? t(
                material.mediaKind === 'media'
                  ? 'toolbar.materialTranscribing'
                  : 'toolbar.materialParsing',
              )
            : t('toolbar.materialReady');
    return (
      <li
        key={material.id}
        className="w3-token"
        data-token="material"
        data-status={material.status}
        data-testid="composer-token-material"
      >
        <button
          type="button"
          className="w3-token-body"
          onClick={() => openTool('attach')}
          title={`${material.name} · ${status}`}
          aria-label={`${material.name}${pages ? ` · ${pages}` : ''} · ${status}`}
        >
          <span className="w3-token-icon" aria-hidden="true">
            {failed ? <AlertCircle /> : busy ? <Loader2 className="w3-spin" /> : <FileText />}
          </span>
          <span className="w3-token-text">{material.name}</span>
          {pages && <span className="w3-token-meta">{pages}</span>}
          {needsPages && <span className="w3-token-meta">{t('toolbar.selectPdfPages')}</span>}
        </button>
        <button
          type="button"
          className="w3-token-remove"
          onClick={() => onRemoveMaterial(material.id)}
          disabled={materialsLocked}
          aria-label={t('home.composer.remove', { name: material.name })}
        >
          <X aria-hidden="true" />
        </button>
      </li>
    );
  };

  const moreRows: {
    id: ToolId;
    icon: ReactNode;
    label: string;
    value: string;
  }[] = [
    {
      id: 'attach',
      icon: <Paperclip />,
      label: t('home.courseMaterials'),
      value:
        materials.length > 0
          ? materials.map((material) => material.name).join(listSeparator)
          : t('home.composer.none'),
    },
    {
      id: 'curriculum',
      icon: <GraduationCap />,
      label: t('home.chipUploadClass'),
      value: t('home.composer.curriculumValue'),
    },
    {
      id: 'methods',
      icon: <LayoutGrid />,
      label: t('lessonMethods.trigger'),
      value:
        methods.length > 0
          ? methods.map((id) => t(`lessonMethods.items.${id}.short`)).join(listSeparator)
          : t('home.composer.none'),
    },
    {
      id: 'skills',
      icon: <Sparkles />,
      label: t('home.chipLessonHelp'),
      value:
        skills.length > 0
          ? skills.map((skill) => skill.label).join(listSeparator)
          : t('home.composer.none'),
    },
    {
      id: 'learner',
      icon: <Users />,
      label: t('home.chipControls'),
      value: learnerSummary,
    },
  ];

  const tokenCount = skills.length + materials.length;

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
          <section
            ref={composerRef}
            className="w3-composer w3-rise"
            style={{ '--d': '.5s' } as React.CSSProperties}
            aria-label={t('home.composer.label')}
            data-busy={preparing || undefined}
            onClick={focusFromBody}
          >
            <svg className="w3-spark" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M10 1 L12.4 8.6 L20 11 L12.4 13.4 L10 21 L7.6 13.4 L0 11 L7.6 8.6Z" />
              <path
                d="M19.5 14 L20.5 17 L23.5 18 L20.5 19 L19.5 22 L18.5 19 L15.5 18 L18.5 17Z"
                opacity=".85"
              />
            </svg>
            <div className={cn('w3-field', hasText && 'has-text')}>
              <textarea
                ref={fieldRef}
                id="w3-prompt"
                rows={2}
                aria-label={t('home.composer.label')}
                aria-describedby={cn('w3-hints', hint && 'w3-cta-hint')}
                value={requirement}
                onChange={(e) => onRequirementChange(e.target.value)}
                onKeyDown={onKeyDown}
                dir="auto"
              />
              <div className="w3-hints" id="w3-hints" aria-hidden="true">
                {hintLines.map((line, i) => (
                  <p key={i}>{line}</p>
                ))}
              </div>
            </div>

            {/* What was added to the lesson, as removable tokens: files first
                (they may still need pages picked), then skills. On phones the
                row also carries the methods, the library's trigger first. */}
            <div
              ref={tokensRef}
              className="w3-tokens"
              data-empty={tokenCount === 0 || undefined}
              data-methods={methods.length || undefined}
            >
              <ul className="w3-token-list" aria-label={t('home.composer.tokensLabel')}>
                <li className="w3-token w3-token--methods-trigger" data-tool="methods">
                  {methodsTokenSlot}
                </li>
                {materials.map(materialToken)}
                {skills.map((skill) => (
                  <li
                    key={skill.id}
                    className="w3-token"
                    data-token="skill"
                    data-testid="composer-token-skill"
                  >
                    <button
                      type="button"
                      className="w3-token-body"
                      onClick={() => openTool('skills')}
                      title={skill.label}
                    >
                      <span className="w3-token-icon" aria-hidden="true">
                        <Sparkles />
                      </span>
                      <span className="w3-token-text">{skill.label}</span>
                    </button>
                    <button
                      type="button"
                      className="w3-token-remove"
                      onClick={() => onRemoveSkill(skill.id)}
                      disabled={methodsDisabled}
                      aria-label={t('toolbar.removeSkill', { name: skill.label })}
                    >
                      <X aria-hidden="true" />
                    </button>
                  </li>
                ))}
                {methods.map((id) => {
                  const Icon = LESSON_METHOD_ICONS[id];
                  const name = t(`lessonMethods.items.${id}.title`);
                  return (
                    <li
                      key={id}
                      className="w3-token w3-token--method"
                      data-token="method"
                      style={{ '--method-accent': lessonMethod(id).accent } as React.CSSProperties}
                    >
                      <span className="w3-token-body w3-token-static">
                        <span className="w3-token-icon" aria-hidden="true">
                          <Icon />
                        </span>
                        <span className="w3-token-text">
                          {t(`lessonMethods.items.${id}.short`)}
                        </span>
                      </span>
                      <button
                        type="button"
                        className="w3-token-remove"
                        onClick={() => onToggleMethod(id)}
                        disabled={methodsDisabled}
                        aria-label={t('lessonMethods.remove', { name })}
                      >
                        <X aria-hidden="true" />
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>

            {/* One toolbar row: the pickers on the start side, Create on the end. */}
            <div className="w3-toolbar" ref={toolbarRef}>
              <div className="w3-tools" role="group" aria-label={t('home.composer.toolsLabel')}>
                <span className="w3-tool w3-tool--icon" data-tool="attach">
                  {toolbarSlot}
                </span>
                <span className="w3-tool" data-tool="curriculum">
                  {curriculumSlot}
                </span>
                <span className="w3-tool w3-tool--fold" data-tool="skills">
                  {skillsSlot}
                </span>
                <span className="w3-tool w3-tool--fold" data-tool="learner">
                  {learnerSlot}
                </span>
                <span className="w3-tool w3-tool--more">
                  <button
                    type="button"
                    onClick={() => setMoreOpen(true)}
                    aria-haspopup="dialog"
                    aria-expanded={moreOpen}
                    aria-label={t('home.composer.moreLabel')}
                    title={t('home.composer.moreLabel')}
                    data-testid="composer-more"
                  >
                    <MoreHorizontal aria-hidden="true" />
                    <span className="trigger-label-short">{t('home.composer.more')}</span>
                    {skills.length > 0 || learnerSummary !== t('composerLearner.trigger') ? (
                      <span className="w3-dot" aria-hidden="true" />
                    ) : null}
                  </button>
                </span>
              </div>
              <div className="w3-send">
                <span className="w3-tool w3-tool--icon w3-tool--mic">{speechSlot}</span>
                <button
                  type="button"
                  className="w3-cta"
                  onClick={handleCreate}
                  aria-disabled={createDisabled}
                  aria-describedby={hint ? 'w3-cta-hint' : undefined}
                  aria-label={preparing ? t('stage.generating') : t('home.cta')}
                  title={createDisabled ? (hint ?? undefined) : t('home.composer.shortcut')}
                  data-testid="home-create"
                >
                  {preparing ? <Loader2 className="w3-cta-spinner" aria-hidden="true" /> : null}
                  <span className="w3-cta-long">
                    {preparing ? t('stage.generating') : t('home.cta')}
                  </span>
                  <span className="w3-cta-short" aria-hidden="true">
                    {preparing ? t('stage.generating') : t('home.composer.ctaShort')}
                  </span>
                  {/* after the label, pointing the way the text reads (mirrored in RTL) */}
                  {!preparing && (
                    <svg viewBox="0 0 24 24" aria-hidden="true">
                      <path d="M5 12h14M12 5l7 7-7 7" />
                    </svg>
                  )}
                </button>
              </div>
            </div>
          </section>

          {/* Why Create is not lit yet: the one thing still missing. */}
          {hint && (
            <p className="w3-cta-hint" id="w3-cta-hint">
              {hint}
            </p>
          )}

          {error && (
            <div className="w3-error" role="alert">
              {error}
            </div>
          )}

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

      {/* Every option with its current value: a bottom sheet on phones that
          hands over to the real picker. */}
      <Dialog open={moreOpen} onOpenChange={setMoreOpen}>
        <DialogContent
          data-testid="composer-more-sheet"
          showCloseButton={false}
          className="w3-sheet top-auto bottom-0 left-0 translate-x-0 translate-y-0 w-full max-w-none gap-0 rounded-b-none rounded-t-[26px] p-0 pb-[env(safe-area-inset-bottom)] motion-reduce:animate-none data-open:slide-in-from-bottom-8 data-closed:slide-out-to-bottom-8 data-open:zoom-in-100 data-closed:zoom-out-100 sm:bottom-auto sm:top-1/2 sm:left-1/2 sm:-translate-x-1/2 sm:-translate-y-1/2 sm:max-w-md sm:rounded-[26px]"
          onCloseAutoFocus={(event) => {
            const tool = pendingTool.current;
            if (!tool) return;
            pendingTool.current = null;
            event.preventDefault();
            openTool(tool);
          }}
        >
          <DialogHeader className="w3-sheet-head">
            <span className="w3-sheet-grip" aria-hidden="true" />
            <DialogTitle className="w3-sheet-title">{t('home.composer.moreTitle')}</DialogTitle>
            <DialogDescription className="w3-sheet-desc">
              {t('home.composer.moreHint')}
            </DialogDescription>
            <button
              type="button"
              className="w3-sheet-close"
              onClick={() => setMoreOpen(false)}
              aria-label={t('common.close')}
            >
              <X aria-hidden="true" />
            </button>
          </DialogHeader>
          <ul className="w3-sheet-list">
            {moreRows.map((row) => (
              <li key={row.id}>
                <button
                  type="button"
                  className="w3-sheet-row"
                  data-testid={`composer-more-${row.id}`}
                  onClick={() => {
                    pendingTool.current = row.id;
                    setMoreOpen(false);
                  }}
                >
                  <span className="w3-sheet-icon" aria-hidden="true">
                    {row.icon}
                  </span>
                  <span className="w3-sheet-text">
                    <span className="w3-sheet-label">{row.label}</span>
                    <span className="w3-sheet-value">{row.value}</span>
                  </span>
                  <Chevron className="w3-sheet-chevron" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        </DialogContent>
      </Dialog>
    </section>
  );
}
