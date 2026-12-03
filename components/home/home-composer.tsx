'use client';

/**
 * The home prompt box, shared by both interface styles (the voxel world's hero
 * and the Aurora hero). It follows the chat-composer pattern: one rounded
 * container, the topic on top, what was added as removable tokens, one
 * toolbar row with the pickers on the start side and Create on the end side.
 * A narrow box (a container query in app/world3d.css) folds the less used
 * pickers behind «المزيد», a sheet that lists every option with its current
 * value and opens the real picker.
 *
 * The pickers are the real composer controls, passed in as pre-built slots so
 * all generation logic stays in app/classic-home.tsx. The `variant` only
 * changes the skin (the voxel night glass or the Aurora panel) and, in Aurora,
 * keeps the methods in the token row at every width (Aurora has no methods
 * bar under the box).
 */
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  FileText,
  GraduationCap,
  LayoutGrid,
  Loader2,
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
import { lessonMethod, type LessonMethodId } from '@/lib/lesson-methods/catalog';
import { cn } from '@/lib/utils';

/** The pickers the toolbar hosts; the options sheet opens them by name. */
export type ComposerToolId = 'attach' | 'curriculum' | 'skills' | 'learner' | 'methods';

/** Set on <html> while a picker whose trigger is folded away is open (see world3d.css). */
const FOLDED_PICKER_ATTR = 'data-composer-folded-picker';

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

/** Whether an element is laid out (not display:none, not detached). */
export function isShown(element: Element | null | undefined): element is HTMLElement {
  return !!element && element.isConnected && element.getClientRects().length > 0;
}

export interface HomeComposerProps {
  variant: 'voxel' | 'aurora';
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
  /** The methods library's trigger, as the token row's first token. */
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
  /** Extra classes on the box (the voxel hero's entrance animation). */
  className?: string;
  style?: React.CSSProperties;
}

export function HomeComposer({
  variant,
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
  methodsTokenSlot,
  methodsDisabled = false,
  skills,
  onRemoveSkill,
  materials,
  onRemoveMaterial,
  materialsLocked = false,
  learnerSummary,
  className,
  style,
}: HomeComposerProps) {
  const { t, locale } = useI18n();
  const composerRef = useRef<HTMLElement>(null);
  const fieldRef = useRef<HTMLTextAreaElement>(null);
  const toolbarRef = useRef<HTMLDivElement>(null);
  const tokensRef = useRef<HTMLDivElement>(null);
  const moreRef = useRef<HTMLButtonElement>(null);
  const [moreOpen, setMoreOpen] = useState(false);
  // The picker the options sheet hands over to once it has closed.
  const pendingTool = useRef<ComposerToolId | null>(null);
  // Tears down the watch on a picker opened from the sheet.
  const stopWatch = useRef<(() => void) | null>(null);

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
    const box = composerRef.current;
    if (!viewport || !box) return;
    let timer = 0;
    const reveal = () => {
      const toolbar = toolbarRef.current;
      if (!toolbar || document.activeElement !== fieldRef.current) return;
      const bottom = toolbar.getBoundingClientRect().bottom;
      // getBoundingClientRect is in layout-viewport coordinates; the keyboard
      // ends the visual viewport at offsetTop + height.
      const visibleBottom = viewport.offsetTop + viewport.height;
      // iOS Safari floats its form bar (previous / next / done) over the last
      // ~56px above the keyboard, so the toolbar must clear that too.
      const keyboardOpen = innerHeight - visibleBottom > 80;
      const clearance = keyboardOpen ? 68 : 4;
      const overflow = bottom - (visibleBottom - clearance);
      if (overflow <= 0) return;
      let scroller: HTMLElement | null = toolbar.parentElement;
      while (scroller) {
        const overflowY = getComputedStyle(scroller).overflowY;
        if (
          (overflowY === 'auto' || overflowY === 'scroll') &&
          scroller.scrollHeight > scroller.clientHeight
        )
          break;
        scroller = scroller.parentElement;
      }
      if (scroller) scroller.scrollBy({ top: overflow, behavior: 'instant' });
      else window.scrollBy({ top: overflow, behavior: 'instant' });
    };
    const root = document.documentElement;
    const measure = () => {
      box.style.setProperty('--w3-vvh', `${Math.round(viewport.height)}px`);
      // How much of the window the keyboard covers (iOS keeps the layout
      // viewport and shrinks only the visual one): the pickers' phone bottom
      // sheets sit above it (app/world3d.css).
      const covered = Math.max(0, innerHeight - (viewport.height + viewport.offsetTop));
      root.style.setProperty('--w3-kb', `${Math.round(covered)}px`);
    };
    // A keyboard that opens or changes height: measure, then reveal. A scroll
    // of the visual viewport only measures (the viewer is looking around).
    const update = () => {
      measure();
      // Once, after the keyboard has settled: revealing on every resize event
      // of its slide-in adds the scrolls up and pushes the topic off screen.
      window.clearTimeout(timer);
      timer = window.setTimeout(reveal, 250);
    };
    update();
    viewport.addEventListener('resize', update);
    viewport.addEventListener('scroll', measure);
    const field = fieldRef.current;
    // The keyboard slides in after focus: check once it has settled.
    const onFocus = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(reveal, 320);
    };
    field?.addEventListener('focus', onFocus);
    return () => {
      window.clearTimeout(timer);
      viewport.removeEventListener('resize', update);
      viewport.removeEventListener('scroll', measure);
      field?.removeEventListener('focus', onFocus);
      root.style.removeProperty('--w3-kb');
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

  // Fold the less used pickers behind «المزيد» whenever the row cannot hold
  // them all. The stylesheet folds below a 700px box; longer labels (English,
  // say) can need more room than that, so the row is measured unfolded and
  // folded (data-fold) when it would overflow. Measured and decided in one
  // go, with no paint in between.
  useLayoutEffect(() => {
    const box = composerRef.current;
    const row = toolbarRef.current;
    const tools = row?.querySelector<HTMLElement>('.w3-tools');
    const send = row?.querySelector<HTMLElement>('.w3-send');
    if (!box || !row || !tools || !send) return;
    const gapOf = (element: HTMLElement) => parseFloat(getComputedStyle(element).columnGap) || 0;
    const measure = () => {
      box.removeAttribute('data-fold');
      // What the pickers need at their natural widths, against the room the
      // row leaves beside Create.
      const shown = [...tools.children].filter(isShown) as HTMLElement[];
      const need =
        shown.reduce((sum, tool) => sum + tool.scrollWidth, 0) +
        gapOf(tools) * Math.max(0, shown.length - 1);
      // (layout widths: the voxel stage is scaled by a transform)
      const room = row.clientWidth - send.offsetWidth - gapOf(row);
      box.toggleAttribute('data-fold', need > room + 1);
    };
    measure();
    let width = box.clientWidth;
    const observer =
      typeof ResizeObserver === 'function'
        ? new ResizeObserver(() => {
            if (box.clientWidth === width) return;
            width = box.clientWidth;
            measure();
          })
        : undefined;
    observer?.observe(box);
    // The face arriving changes every label's width.
    let live = true;
    void document.fonts?.ready.then(() => {
      if (live) measure();
    });
    return () => {
      live = false;
      observer?.disconnect();
    };
  }, [locale]);

  useEffect(
    () => () => {
      stopWatch.current?.();
    },
    [],
  );

  /**
   * Where focus goes back to once a picker opened from the sheet has closed:
   * «المزيد» while it is on screen, else the picker's own trigger when that is
   * on screen, else the topic.
   */
  const returnFocus = useCallback((trigger: HTMLElement) => {
    const target = [moreRef.current, trigger, fieldRef.current].find(isShown);
    target?.focus({ preventScroll: true });
  }, []);

  /**
   * Follow a picker opened from the sheet until it has closed and let go of
   * focus, then send focus back (a folded trigger cannot take it: the picker's
   * own focus return would leave it on the page body).
   */
  const watchPicker = useCallback(
    (trigger: HTMLElement) => {
      stopWatch.current?.();
      const root = document.documentElement;
      const folded = !isShown(trigger);
      // A folded trigger has no box to anchor a popover to: the stylesheet
      // centres it (a bottom sheet on phones) while this is set.
      if (folded) root.setAttribute(FOLDED_PICKER_ATTR, '');
      let frame = 0;
      let deadline = 0;
      let seenOpen = trigger.getAttribute('data-state') === 'open';
      const observer = new MutationObserver(() => {
        const state = trigger.getAttribute('data-state');
        if (state === 'open') {
          seenOpen = true;
          return;
        }
        if (!seenOpen || state !== 'closed' || frame) return;
        // Closed: wait for the content to leave (its exit animation, then the
        // picker's own focus return), and step in only where focus was lost.
        deadline = performance.now() + 900;
        const check = () => {
          const active = document.activeElement;
          if (!active || active === document.body || !isShown(active)) {
            returnFocus(trigger);
            stop();
            return;
          }
          if (performance.now() > deadline) {
            // Focus landed on something visible (the picker's own trigger, or
            // what was clicked to close it): leave it there, unless it is
            // still inside the leaving content.
            if (active.closest('[data-state="closed"][role="dialog"]')) returnFocus(trigger);
            stop();
            return;
          }
          frame = requestAnimationFrame(check);
        };
        frame = requestAnimationFrame(check);
      });
      const stop = () => {
        observer.disconnect();
        cancelAnimationFrame(frame);
        root.removeAttribute(FOLDED_PICKER_ATTR);
        if (stopWatch.current === stop) stopWatch.current = null;
      };
      observer.observe(trigger, { attributes: true, attributeFilter: ['data-state'] });
      stopWatch.current = stop;
    },
    [returnFocus],
  );

  /** Open one of the pickers the toolbar hosts (or folds) by its trigger. */
  const openTool = useCallback(
    (tool: ComposerToolId, fromSheet = false) => {
      const triggers = [
        ...(composerRef.current?.querySelectorAll<HTMLButtonElement>(
          `[data-tool="${tool}"] button:not(:disabled)`,
        ) ?? []),
      ];
      // The visible trigger when there is one (the methods token on phones).
      const trigger = triggers.find(isShown) ?? triggers[0];
      if (!trigger) {
        if (fromSheet) moreRef.current?.focus();
        return;
      }
      if (fromSheet) watchPicker(trigger);
      trigger.click();
    },
    [watchPicker],
  );

  // Astryx-style body click: empty space in the box puts the caret in the topic.
  const focusFromBody = (event: React.MouseEvent<HTMLElement>) => {
    const target = event.target as HTMLElement;
    if (target.closest('button, a, input, textarea, select, [role="button"], [data-token]')) return;
    fieldRef.current?.focus();
  };

  // The composer's hint block: the placeholder copy, one line per <p> (intro
  // line first, then the quoted examples).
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
    id: ComposerToolId;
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
    <>
      <section
        ref={composerRef}
        className={cn('w3-composer', className)}
        style={style}
        data-variant={variant}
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
            data-testid="home-requirement"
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
            (they may still need pages picked), then skills. Where there is no
            methods bar (phones, and the Aurora style) the row also carries the
            methods, the library's trigger first. */}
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
                    <span className="w3-token-text">{t(`lessonMethods.items.${id}.short`)}</span>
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
                ref={moreRef}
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
        <p className="w3-cta-hint" id="w3-cta-hint" data-variant={variant}>
          {hint}
        </p>
      )}

      {error && (
        <div className="w3-error home-error" role="alert" data-variant={variant}>
          {error}
        </div>
      )}

      {/* Every option with its current value: a bottom sheet on phones that
          hands over to the real picker. */}
      <Dialog open={moreOpen} onOpenChange={setMoreOpen}>
        <DialogContent
          data-testid="composer-more-sheet"
          data-variant={variant}
          showCloseButton={false}
          className="w3-sheet top-auto bottom-0 left-0 translate-x-0 translate-y-0 w-full max-w-none gap-0 rounded-b-none rounded-t-[26px] p-0 pb-[env(safe-area-inset-bottom)] motion-reduce:animate-none data-open:slide-in-from-bottom-8 data-closed:slide-out-to-bottom-8 data-open:zoom-in-100 data-closed:zoom-out-100 sm:bottom-auto sm:top-1/2 sm:left-1/2 sm:-translate-x-1/2 sm:-translate-y-1/2 sm:max-w-md sm:rounded-[26px]"
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            const tool = pendingTool.current;
            pendingTool.current = null;
            if (tool) openTool(tool, true);
            // Closed without a pick: back on «المزيد» (or the topic, when the
            // box has grown wide enough meanwhile to show every picker).
            else (isShown(moreRef.current) ? moreRef.current : fieldRef.current)?.focus();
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
    </>
  );
}
