'use client';

import { forwardRef, type ComponentPropsWithoutRef } from 'react';
import { Check, ChevronDown, Users, Volume2, X } from 'lucide-react';
import { Popover, PopoverClose, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { cn } from '@/lib/utils';
import { useI18n } from '@/lib/hooks/use-i18n';
import { useSlotTTSProvidersConfig, useTTSSelection } from '@/lib/audio/use-tts-selection';
import { getSelectableProvidersWithVoices } from '@/lib/audio/voice-resolver';
import { useAllVoiceProfiles } from '@/lib/audio/voxcpm-voices';
import { useSettingsStore } from '@/lib/store/settings';

/**
 * What the composer's learner popover holds. `teachingStyle` folds the old
 * interactive toggle into one segmented control: classic explains, the other
 * three all imply interactive planning (game and animation additionally bias
 * WHICH widgets the outline plans).
 */
export type LearnerOptions = {
  audience: 'student' | 'parent' | 'teacher';
  supportProfile: 'none' | 'autism' | 'adhd' | 'learning-difficulties';
  teachingStyle: 'classic' | 'interactive' | 'game' | 'animation';
};

export const LEARNER_OPTIONS_STORAGE_KEY = 'learnerOptions';

export const DEFAULT_LEARNER_OPTIONS: LearnerOptions = {
  audience: 'student',
  supportProfile: 'none',
  teachingStyle: 'classic',
};

export function readLearnerOptions(): LearnerOptions {
  try {
    const raw = localStorage.getItem(LEARNER_OPTIONS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<LearnerOptions>;
      return {
        audience: parsed.audience ?? DEFAULT_LEARNER_OPTIONS.audience,
        supportProfile: parsed.supportProfile ?? DEFAULT_LEARNER_OPTIONS.supportProfile,
        // The game style became the «لعبة» method of the methods bar: a stored
        // pick reads as interactive here (the methods bar carries the game).
        teachingStyle:
          parsed.teachingStyle === 'game'
            ? 'interactive'
            : (parsed.teachingStyle ?? DEFAULT_LEARNER_OPTIONS.teachingStyle),
      };
    }
  } catch {
    /* ignore malformed state */
  }
  return DEFAULT_LEARNER_OPTIONS;
}

export function writeLearnerOptions(options: LearnerOptions): void {
  try {
    localStorage.setItem(LEARNER_OPTIONS_STORAGE_KEY, JSON.stringify(options));
  } catch {
    /* ignore */
  }
}

/** Whether the options differ from the defaults (the trigger lights up). */
export function learnerOptionsCustomized(value: LearnerOptions): boolean {
  return (
    value.audience !== DEFAULT_LEARNER_OPTIONS.audience ||
    value.supportProfile !== DEFAULT_LEARNER_OPTIONS.supportProfile ||
    value.teachingStyle !== DEFAULT_LEARNER_OPTIONS.teachingStyle
  );
}

/** The options in one line, as the trigger (and the prompt box's options sheet) show them. */
export function learnerOptionsSummary(value: LearnerOptions, t: (key: string) => string): string {
  if (!learnerOptionsCustomized(value)) return t('composerLearner.trigger');
  const styleLabels: Record<LearnerOptions['teachingStyle'], string> = {
    classic: t('composerLearner.styleClassic'),
    interactive: t('composerLearner.styleInteractive'),
    game: t('composerLearner.styleGame'),
    animation: t('composerLearner.styleAnimation'),
  };
  const supportLabels: Record<LearnerOptions['supportProfile'], string> = {
    none: t('composerLearner.supportGeneral'),
    autism: t('composerLearner.supportAutism'),
    adhd: t('composerLearner.supportAdhd'),
    'learning-difficulties': t('composerLearner.supportLearning'),
  };
  const audienceLabels: Record<LearnerOptions['audience'], string> = {
    student: t('composerLearner.audienceStudent'),
    parent: t('composerLearner.audienceParent'),
    teacher: t('composerLearner.audienceTeacher'),
  };
  return [
    audienceLabels[value.audience],
    value.supportProfile !== 'none' ? supportLabels[value.supportProfile] : null,
    styleLabels[value.teachingStyle],
  ]
    .filter(Boolean)
    .join(' · ');
}

type ChipGroupProps<T extends string> = {
  label: string;
  value: T;
  options: readonly { value: T; label: string }[];
  onChange: (value: T) => void;
};

function ChipGroup<T extends string>({ label, value, options, onChange }: ChipGroupProps<T>) {
  return (
    <div className="space-y-2">
      <p className="text-xs font-semibold text-foreground">{label}</p>
      <div className="flex flex-wrap gap-2">
        {options.map((option) => {
          const active = option.value === value;
          return (
            <button
              key={option.value}
              type="button"
              onClick={() => onChange(option.value)}
              aria-pressed={active}
              className={cn(
                'inline-flex items-center gap-1 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer min-h-[32px]',
                active
                  ? 'border-primary/60 bg-primary/10 text-primary'
                  : 'border-border/70 bg-background/60 text-foreground hover:border-primary/40',
              )}
            >
              {active && <Check aria-hidden="true" className="size-3" />}
              {option.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/**
 * The narration voice the generated lesson uses. Reads the tts slot's
 * selectable voices — the same catalog the classroom's voice pill offers —
 * and writes the global selection, which every run's narration picks up
 * through its voice input. Hidden entirely when TTS is off or the slot has
 * no voices: no dead control.
 */
function VoiceRow() {
  const { t } = useI18n();
  const selection = useTTSSelection();
  const setTTSVoice = useSettingsStore((s) => s.setTTSVoice);
  const ttsProvidersConfig = useSlotTTSProvidersConfig();
  const { profiles: voiceProfiles } = useAllVoiceProfiles();
  const providers = getSelectableProvidersWithVoices(ttsProvidersConfig, voiceProfiles, []);
  const voices = providers.flatMap((provider) =>
    provider.voices.map((voice) => ({
      key: `${provider.providerId}::${voice.id}`,
      providerId: provider.providerId,
      voiceId: voice.id,
      label: providers.length > 1 ? `${provider.providerName} · ${voice.name}` : voice.name,
    })),
  );
  const currentKey = selection ? `${selection.providerId}::${selection.voice}` : undefined;
  if (!selection || voices.length === 0) return null;
  return (
    <div className="space-y-2">
      <p className="flex items-center gap-1 text-xs font-semibold text-foreground">
        <Volume2 aria-hidden="true" className="size-3.5" />
        {t('composerLearner.voice')}
      </p>
      <select
        value={voices.some((v) => v.key === currentKey) ? currentKey : voices[0]!.key}
        onChange={(event) => {
          const picked = voices.find((v) => v.key === event.target.value);
          if (picked) setTTSVoice(picked.voiceId, picked.providerId);
        }}
        aria-label={t('composerLearner.voice')}
        className="h-9 w-full rounded-md border border-input bg-background px-2 text-xs font-medium text-foreground outline-none transition-colors focus:border-primary/50 focus:ring-2 focus:ring-primary/10"
      >
        {voices.map((voice) => (
          <option key={voice.key} value={voice.key}>
            {voice.label}
          </option>
        ))}
      </select>
    </div>
  );
}

type DataAttributes = {
  [key: `data-${string}`]: string | number | boolean | undefined;
};

type LearnerOptionsButtonProps = Omit<
  ComponentPropsWithoutRef<'button'>,
  'children' | 'onChange' | 'value'
> &
  DataAttributes & {
    value: LearnerOptions;
    onChange: (value: LearnerOptions) => void;
    disabled?: boolean;
    /** Replaces the summary in the trigger (the voxel hero's compact chips). */
    triggerLabel?: string;
  };

/**
 * The composer's learner popover: who the lesson serves, which support needs
 * it adapts to, and which teaching style leads — the same sets the curriculum
 * picker offers, opened up to free-prompt runs. One control instead of a row
 * of toggles, so the composer stays one line.
 */
export const LearnerOptionsButton = forwardRef<HTMLButtonElement, LearnerOptionsButtonProps>(
  function LearnerOptionsButton(
    { value, onChange, disabled, className, triggerLabel, ...buttonProps },
    ref,
  ) {
    const { t } = useI18n();
    const customized = learnerOptionsCustomized(value);
    const summary = learnerOptionsSummary(value, t);

    return (
      <Popover>
        <PopoverTrigger asChild>
          <button
            {...buttonProps}
            ref={ref}
            type="button"
            disabled={disabled}
            className={cn(
              'relative inline-flex h-8 shrink-0 cursor-pointer select-none items-center gap-1.5 whitespace-nowrap rounded-full border px-3 py-1.5 text-xs font-medium transition-all active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-600 motion-reduce:transition-none motion-reduce:active:scale-100 disabled:cursor-not-allowed disabled:opacity-50 dark:focus-visible:outline-violet-300',
              customized
                ? 'border-violet-400 bg-violet-100 text-violet-900 shadow-sm shadow-violet-200/60 dark:border-violet-300 dark:bg-violet-400 dark:text-slate-950 dark:shadow-[0_0_18px_rgba(167,139,250,0.35)]'
                : 'border-violet-600 bg-transparent text-violet-700 hover:bg-violet-50 dark:border-violet-700 dark:text-violet-300 dark:hover:bg-violet-950/50',
              className,
            )}
          >
            <Users aria-hidden="true" className="size-3.5" />
            <span className="max-w-[220px] truncate">{triggerLabel ?? summary}</span>
            <ChevronDown aria-hidden="true" className="size-3 opacity-50" />
          </button>
        </PopoverTrigger>
        <PopoverContent
          side="top"
          align="end"
          sideOffset={6}
          className="relative w-80 max-w-[calc(100vw-1.5rem)] space-y-4 p-4"
        >
          {/* centered popovers sit far from their trigger — an explicit close */}
          <PopoverClose
            className={cn(
              'absolute end-2 top-2 z-10 grid size-6 shrink-0 place-items-center rounded-md text-muted-foreground/70 transition-colors hover:bg-muted hover:text-foreground',
            )}
            aria-label={t('common.close')}
          >
            <X className="size-3.5" />
          </PopoverClose>
          <div className="space-y-1">
            <p className="text-sm font-semibold text-foreground">{t('composerLearner.title')}</p>
            <p className="text-xs leading-snug text-foreground/90">
              {t('composerLearner.supportHint')}
            </p>
          </div>
          <ChipGroup
            label={t('composerLearner.audience')}
            value={value.audience}
            onChange={(audience) => onChange({ ...value, audience })}
            options={[
              { value: 'student', label: t('composerLearner.audienceStudent') },
              { value: 'parent', label: t('composerLearner.audienceParent') },
              { value: 'teacher', label: t('composerLearner.audienceTeacher') },
            ]}
          />
          <ChipGroup
            label={t('composerLearner.support')}
            value={value.supportProfile}
            onChange={(supportProfile) => onChange({ ...value, supportProfile })}
            options={[
              { value: 'none', label: t('composerLearner.supportGeneral') },
              { value: 'autism', label: t('composerLearner.supportAutism') },
              { value: 'adhd', label: t('composerLearner.supportAdhd') },
              {
                value: 'learning-difficulties',
                label: t('composerLearner.supportLearning'),
              },
            ]}
          />
          <ChipGroup
            label={t('composerLearner.style')}
            value={value.teachingStyle}
            onChange={(teachingStyle) => onChange({ ...value, teachingStyle })}
            options={[
              { value: 'classic', label: t('composerLearner.styleClassic') },
              { value: 'interactive', label: t('composerLearner.styleInteractive') },
              { value: 'animation', label: t('composerLearner.styleAnimation') },
            ]}
          />
          <VoiceRow />
        </PopoverContent>
      </Popover>
    );
  },
);
