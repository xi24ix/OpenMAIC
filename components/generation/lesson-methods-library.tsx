'use client';

/**
 * The lesson-methods library: the home page's "how should this lesson be
 * taught?" picker. A dialog of method cards, each with a short looping
 * preview of the real thing, that a teacher taps to add to the lesson. Every
 * picked method becomes one scene of its own in the generated lesson (the
 * server guarantees it, see `lib/server/generation/run/method-coverage.ts`).
 *
 * Three pieces, so each home layout places them where it needs them:
 * the trigger + dialog ({@link LessonMethodsButton}), the removable chips of
 * the current picks ({@link LessonMethodChips}) and the "shape of your
 * lesson" strip ({@link LessonShape}).
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Box,
  Check,
  ChevronLeft,
  FlaskConical,
  Gamepad2,
  Headphones,
  LayoutGrid,
  Network,
  Plus,
  TrendingUp,
  Users,
  X,
  type LucideIcon,
} from 'lucide-react';

import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { useI18n } from '@/lib/hooks/use-i18n';
import {
  LESSON_METHODS,
  MAX_PICKED_LESSON_METHODS,
  lessonMethod,
  type LessonMethod,
  type LessonMethodId,
  type LessonMethodKind,
} from '@/lib/lesson-methods/catalog';
import { lessonShapeFor } from '@/lib/lesson-methods/shape';
import { cn } from '@/lib/utils';

export const LESSON_METHOD_ICONS: Record<LessonMethodId, LucideIcon> = {
  simulation: FlaskConical,
  game: Gamepad2,
  model3d: Box,
  podcast: Headphones,
  mindmap: Network,
};

type Filter = 'all' | LessonMethodKind;

const FILTERS: readonly { value: Filter; labelKey: string }[] = [
  { value: 'all', labelKey: 'lessonMethods.filterAll' },
  { value: 'interactive', labelKey: 'lessonMethods.filterInteractive' },
  { value: 'visual', labelKey: 'lessonMethods.filterVisual' },
  { value: 'audio', labelKey: 'lessonMethods.filterAudio' },
  { value: 'review', labelKey: 'lessonMethods.filterReview' },
];

function prefersReducedMotion(): boolean {
  return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * The card's moving preview: a silent loop that plays only while the card is
 * on screen (five decoders running off-screen would waste a phone's battery)
 * and never for a visitor who asked for reduced motion — they get the still.
 */
function MethodPreview({ method, label }: { method: LessonMethod; label: string }) {
  const ref = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const video = ref.current;
    if (!video || prefersReducedMotion() || typeof IntersectionObserver !== 'function') return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) void video.play().catch(() => {});
        else video.pause();
      },
      { threshold: 0.35 },
    );
    observer.observe(video);
    return () => observer.disconnect();
  }, []);

  return (
    <video
      ref={ref}
      className="absolute inset-0 size-full object-cover"
      src={method.preview.video}
      poster={method.preview.poster}
      muted
      loop
      playsInline
      preload="none"
      aria-label={label}
      // The clips are captures of Arabic lesson scenes: never mirror them.
      dir="ltr"
    />
  );
}

function MethodCard({
  method,
  selected,
  order,
  dimmed = false,
  onToggle,
}: {
  method: LessonMethod;
  selected: boolean;
  /** 1-based position among the picks, shown on a selected card. */
  order: number;
  /** The library is at its pick limit and this card is not picked. */
  dimmed?: boolean;
  onToggle: () => void;
}) {
  const { t } = useI18n();
  const Icon = LESSON_METHOD_ICONS[method.id];
  const key = `lessonMethods.items.${method.id}`;
  const title = t(`${key}.title`);

  return (
    <button
      type="button"
      onClick={onToggle}
      aria-pressed={selected}
      data-testid={`lesson-method-card-${method.id}`}
      style={{ '--method-accent': method.accent } as React.CSSProperties}
      className={cn(
        'lesson-method-card group relative flex w-full flex-col overflow-hidden rounded-2xl border text-start transition-[border-color,box-shadow,transform] duration-200',
        'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary',
        selected
          ? 'border-[color:var(--method-accent)] shadow-[0_0_0_1px_var(--method-accent),0_14px_36px_-18px_var(--method-accent)]'
          : 'border-border/70 hover:-translate-y-0.5 hover:border-foreground/25 hover:shadow-lg',
        dimmed && 'opacity-60',
      )}
    >
      <span className="relative block aspect-video w-full overflow-hidden bg-[#0b1030]">
        <MethodPreview method={method} label={t('lessonMethods.previewAlt', { name: title })} />
        <span className="pointer-events-none absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-black/55 to-transparent" />
        {/* the pick's place in the lesson; an unpicked card has one way to
            add it, the button at its foot */}
        {selected && (
          <span
            className="absolute end-2.5 top-2.5 grid size-8 place-items-center rounded-full bg-[color:var(--method-accent)] text-sm font-bold text-[#10142e] shadow-md"
            aria-hidden="true"
          >
            {order}
          </span>
        )}
      </span>

      <span className="flex flex-1 flex-col gap-2 bg-card p-3.5 sm:p-4">
        <span className="flex items-center gap-2">
          <span
            className="grid size-8 shrink-0 place-items-center rounded-xl text-[#10142e]"
            style={{ background: method.accent }}
          >
            <Icon className="size-4" aria-hidden="true" />
          </span>
          <span className="min-w-0 flex-1 text-[15px] font-bold leading-tight text-foreground sm:text-base">
            {title}
          </span>
          {/* a badge only where it tells cards apart, and off the preview so
              it never covers the preview's own captions */}
          {method.popularity !== 'high' && (
            <span
              className="inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[12px] font-semibold"
              style={{
                color: method.accent,
                background: `color-mix(in srgb, ${method.accent} 16%, transparent)`,
              }}
            >
              {method.popularity === 'top' ? (
                <Users className="size-3" aria-hidden="true" />
              ) : (
                <TrendingUp className="size-3" aria-hidden="true" />
              )}
              {t(
                method.popularity === 'top'
                  ? 'lessonMethods.popularityHigh'
                  : 'lessonMethods.popularityRising',
              )}
            </span>
          )}
        </span>
        <span className="text-[13px] leading-relaxed text-muted-foreground">
          {t(`${key}.tagline`)}
        </span>
        <span className="hidden flex-col gap-1 pt-0.5 sm:flex">
          {(['get1', 'get2', 'get3'] as const).map((line) => (
            <span key={line} className="flex items-start gap-1.5 text-[12.5px] leading-snug">
              <Check
                className="mt-0.5 size-3.5 shrink-0"
                style={{ color: method.accent }}
                aria-hidden="true"
              />
              <span className="text-foreground/85">{t(`${key}.${line}`)}</span>
            </span>
          ))}
        </span>
        <span className="mt-auto pt-1 text-[12px] leading-snug text-muted-foreground">
          <span className="font-semibold text-foreground/75">{t('lessonMethods.bestFor')}</span>{' '}
          {t(`${key}.bestFor`)}
        </span>
        <span
          className={cn(
            'mt-1 inline-flex min-h-10 items-center justify-center gap-1.5 rounded-xl border px-3 text-[13px] font-semibold transition-colors',
            selected
              ? 'border-transparent bg-[color:var(--method-accent)] text-[#10142e]'
              : 'border-border bg-background text-foreground group-hover:border-foreground/30',
          )}
        >
          {selected ? (
            <Check className="size-4" aria-hidden="true" />
          ) : (
            <Plus className="size-4" aria-hidden="true" />
          )}
          {t(selected ? 'lessonMethods.added' : 'lessonMethods.add')}
        </span>
      </span>
    </button>
  );
}

/**
 * The lesson the picks produce, as a strip of scene pills: the hook, each pick
 * in its slot (the podcast with the hook, a teaching slide before a
 * simulation, game or 3D model, the mind map as the recap) and the closing
 * quiz. It is the very shape the outline directive asks for
 * (`lessonShapeFor`), so the teacher sees the result before paying for a
 * generation.
 */
export function LessonShape({
  methods,
  className,
}: {
  methods: readonly LessonMethodId[];
  className?: string;
}) {
  const { t } = useI18n();
  const scenes = useMemo(() => {
    const labels = {
      hook: t('lessonMethods.shapeHook'),
      teach: t('lessonMethods.shapeSlide'),
      recap: t('lessonMethods.shapeRecap'),
      quiz: t('lessonMethods.shapeQuiz'),
    };
    return lessonShapeFor(methods).map((scene, index) =>
      scene.kind === 'method'
        ? {
            key: scene.method,
            label: t(`lessonMethods.items.${scene.method}.title`),
            method: scene.method,
          }
        : { key: `${scene.kind}-${index}`, label: labels[scene.kind] },
    );
  }, [methods, t]);

  if (methods.length === 0) return null;
  return (
    <ol
      className={cn('flex flex-wrap items-center gap-x-0.5 gap-y-1.5', className)}
      aria-label={t('lessonMethods.lessonShape')}
    >
      {scenes.map((scene, index) => {
        const Icon = scene.method ? LESSON_METHOD_ICONS[scene.method] : null;
        return (
          <li key={scene.key} className="inline-flex items-center gap-0.5">
            {index > 0 && (
              <ChevronLeft
                className="size-3 shrink-0 text-muted-foreground/60 ltr:rotate-180"
                aria-hidden="true"
              />
            )}
            <span
              className={cn(
                'inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-[11.5px] font-medium',
                scene.method
                  ? 'text-[#10142e]'
                  : 'border border-border/70 bg-muted/40 text-muted-foreground',
              )}
              style={scene.method ? { background: lessonMethod(scene.method).accent } : undefined}
            >
              {Icon && <Icon className="size-3 shrink-0" aria-hidden="true" />}
              {scene.label}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

/** The current picks as removable chips, for under the prompt box. */
export function LessonMethodChips({
  methods,
  onRemove,
  className,
}: {
  methods: readonly LessonMethodId[];
  onRemove: (id: LessonMethodId) => void;
  className?: string;
}) {
  const { t } = useI18n();
  if (methods.length === 0) return null;
  return (
    <ul className={cn('flex flex-wrap items-center gap-1.5', className)}>
      {methods.map((id) => {
        const Icon = LESSON_METHOD_ICONS[id];
        const name = t(`lessonMethods.items.${id}.title`);
        return (
          <li key={id}>
            <span
              className="inline-flex min-h-8 items-center gap-1.5 rounded-full ps-2.5 pe-1 text-[12.5px] font-semibold text-[#10142e]"
              style={{ background: lessonMethod(id).accent }}
              data-testid={`lesson-method-chip-${id}`}
            >
              <Icon className="size-3.5" aria-hidden="true" />
              {name}
              <button
                type="button"
                onClick={() => onRemove(id)}
                aria-label={t('lessonMethods.remove', { name })}
                className="grid size-6 place-items-center rounded-full transition-colors hover:bg-black/15 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#10142e]"
              >
                <X className="size-3.5" aria-hidden="true" />
              </button>
            </span>
          </li>
        );
      })}
    </ul>
  );
}

export function LessonMethodsButton({
  value,
  onToggle,
  onClear,
  disabled = false,
  triggerLabel,
  triggerClassName,
  open: controlledOpen,
  onOpenChange,
}: {
  value: readonly LessonMethodId[];
  onToggle: (id: LessonMethodId) => void;
  onClear: () => void;
  disabled?: boolean;
  /** Replaces the default label in the trigger (the voxel hero's compact chips). */
  triggerLabel?: string;
  triggerClassName?: string;
  /** Controlled open state, for surfaces that open the library themselves (the tour). */
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}) {
  const { t } = useI18n();
  const [uncontrolledOpen, setUncontrolledOpen] = useState(false);
  const open = controlledOpen ?? uncontrolledOpen;
  const setOpen = (next: boolean) => {
    setUncontrolledOpen(next);
    onOpenChange?.(next);
  };
  const [filter, setFilter] = useState<Filter>('all');
  // A pick past the limit is refused with a hint, never silently ignored.
  const [limitTried, setLimitTried] = useState(false);
  const atLimit = value.length >= MAX_PICKED_LESSON_METHODS;
  const showLimit = limitTried && atLimit;
  const toggle = (id: LessonMethodId) => {
    if (!value.includes(id) && atLimit) {
      setLimitTried(true);
      return;
    }
    setLimitTried(false);
    onToggle(id);
  };
  const visible = LESSON_METHODS.filter((method) => filter === 'all' || method.kind === filter);
  const label = triggerLabel ?? t('lessonMethods.trigger');

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <button
          type="button"
          disabled={disabled}
          data-testid="lesson-methods-trigger"
          data-tour="lesson-methods"
          className={cn(
            'lesson-methods-trigger h-8 shrink-0 rounded-lg border border-border/60 px-2.5 inline-flex items-center gap-1.5 text-xs transition-colors',
            'focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-primary',
            disabled ? 'cursor-not-allowed opacity-40' : 'hover:bg-muted/70 hover:text-foreground',
            value.length > 0 ? 'text-foreground' : 'text-muted-foreground',
            triggerClassName,
          )}
          aria-label={t('lessonMethods.triggerHint')}
          title={t('lessonMethods.triggerHint')}
        >
          <LayoutGrid className="size-3.5" aria-hidden="true" />
          <span>{label}</span>
          {value.length > 0 && (
            <span className="lesson-methods-count rounded-full bg-primary/12 px-1.5 text-[10px] font-medium tabular-nums text-primary">
              {value.length}
            </span>
          )}
        </button>
      </DialogTrigger>
      <DialogContent
        data-testid="lesson-methods-library"
        // Its own close button, placed at the reading direction's end: the
        // primitive's sits at the physical right, on top of an Arabic title.
        showCloseButton={false}
        className="lesson-methods-library !flex max-h-[calc(100dvh-1rem)] w-full max-w-[calc(100vw-16px)] flex-col gap-0 overflow-hidden rounded-[24px] border-primary/10 p-0 sm:max-w-[min(1040px,calc(100vw-32px))] sm:rounded-[28px]"
      >
        <DialogHeader className="relative shrink-0 gap-1.5 border-b border-border/60 px-4 pb-3 pt-5 text-start sm:px-7 sm:pb-4 sm:pt-6">
          <DialogClose
            className="absolute end-3 top-3 grid size-10 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-primary sm:end-5 sm:top-5"
            aria-label={t('lessonMethods.close')}
          >
            <X className="size-5" aria-hidden="true" />
          </DialogClose>
          <DialogTitle className="flex items-center gap-2 pe-12 text-lg font-bold leading-tight sm:text-xl">
            <span className="grid size-9 shrink-0 place-items-center rounded-2xl bg-primary/10 text-primary">
              <LayoutGrid className="size-5" aria-hidden="true" />
            </span>
            {t('lessonMethods.title')}
          </DialogTitle>
          <DialogDescription className="text-[13.5px] leading-relaxed sm:text-sm">
            {t('lessonMethods.subtitle')}
          </DialogDescription>
          <div
            className="-mx-1 hidden gap-1.5 px-1 pb-0.5 pt-1.5 sm:flex"
            role="group"
            aria-label={t('lessonMethods.title')}
          >
            {FILTERS.map((entry) => {
              const active = entry.value === filter;
              return (
                <button
                  key={entry.value}
                  type="button"
                  onClick={() => setFilter(entry.value)}
                  aria-pressed={active}
                  className={cn(
                    'min-h-9 shrink-0 rounded-full border px-3.5 text-[13px] font-medium transition-colors',
                    'focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-primary',
                    active
                      ? 'border-primary bg-primary text-primary-foreground'
                      : 'border-border/70 text-muted-foreground hover:bg-muted hover:text-foreground',
                  )}
                >
                  {t(entry.labelKey)}
                </button>
              );
            })}
          </div>
        </DialogHeader>

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-4 sm:px-7 sm:py-5">
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3">
            {visible.map((method) => (
              <MethodCard
                key={method.id}
                method={method}
                selected={value.includes(method.id)}
                order={value.indexOf(method.id) + 1}
                dimmed={atLimit && !value.includes(method.id)}
                onToggle={() => toggle(method.id)}
              />
            ))}
          </div>
        </div>

        <div className="shrink-0 border-t border-border/60 bg-background/95 px-4 pb-[calc(0.75rem+env(safe-area-inset-bottom))] pt-3 backdrop-blur sm:px-7">
          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
            <div className="min-w-0 flex-1" aria-live="polite">
              {showLimit && (
                <p
                  className="mb-1.5 text-[12.5px] font-semibold leading-snug text-amber-600 dark:text-amber-400"
                  data-testid="lesson-methods-limit"
                >
                  {t('lessonMethods.limitReached')}
                </p>
              )}
              {value.length === 0 ? (
                <p className="text-[13px] leading-relaxed text-muted-foreground">
                  {t('lessonMethods.selectedNone')}
                </p>
              ) : (
                <div className="flex flex-col gap-1.5">
                  <p className="text-[12.5px] font-semibold text-foreground/80">
                    {t('lessonMethods.lessonShape')}
                  </p>
                  <LessonShape methods={value} />
                </div>
              )}
            </div>
            <div className="flex shrink-0 items-center gap-2">
              {value.length > 0 && (
                <button
                  type="button"
                  onClick={onClear}
                  className="min-h-11 rounded-xl px-3 text-[13px] font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-primary"
                >
                  {t('lessonMethods.clear')}
                </button>
              )}
              <button
                type="button"
                onClick={() => setOpen(false)}
                data-testid="lesson-methods-done"
                className="min-h-11 flex-1 rounded-xl bg-primary px-6 text-sm font-bold text-primary-foreground transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:flex-none"
              >
                {value.length > 0
                  ? t('lessonMethods.doneWithCount', { count: value.length })
                  : t('lessonMethods.done')}
              </button>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
