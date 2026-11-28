import { configuredDefaultVoice } from '@/lib/audio/provider-default-voice';
/**
 * Which voice a run narrates with, decided as the browser decides it for the
 * `tts` slot (`lib/audio/tts-selection.ts`, `generateAndStoreTTS`): the slot
 * names the provider and model; the learner's voice applies when it was picked
 * for that provider and its model can speak it; a generated teacher's bound
 * voice wins over both while its provider is the slot's.
 */
import {
  DEFAULT_TTS_VOICES,
  TTS_PROVIDERS,
  isQwenCloneVoice,
  resolveTTSModelForVoice,
  voiceServesModel,
  voiceAllowedByConfiguredCatalogue,
} from '@/lib/audio/constants';
import type { BuiltInTTSProviderId, TTSProviderId, ConfiguredTTSVoice } from '@/lib/audio/types';
import { isTTSProviderEnabled } from '@/lib/audio/provider-enablement';
import { voiceBindingKey } from '@/lib/audio/unavailable-voice-bindings';
import {
  deterministicNarratorVoice,
  getEnabledProvidersWithVoices,
  narratorBindingDiffers,
  narratorVoiceAfterMissingClone,
  resolveNarratorVoiceBinding,
  resolveNarratorVoiceForGeneration,
  type ResolvedVoice,
} from '@/lib/audio/voice-resolver';
import type { AgentConfig } from '@/lib/orchestration/registry/types';
import { personalVoiceAccount } from '@/lib/server/audio/account-voices';
import type { MediaConnection } from '@/lib/server/model-config/media';

import type { GenerationRunInput } from './types';

/** The `tts` slot as a run narrates through it. */
export interface RunNarrationTarget {
  connection: MediaConnection;
  providerId: TTSProviderId;
  /** The slot's model, else the provider's default. */
  modelId?: string;
}

/** The per-provider map the voice helpers read: the slot's provider, available through the server. */
function providersConfig(target: RunNarrationTarget): Record<
  string,
  {
    apiKey: string;
    baseUrl: string;
    enabled: boolean;
    isServerConfigured: boolean;
    modelId?: string;
    voices?: ConfiguredTTSVoice[];
    providerOptions?: Record<string, string | number | boolean>;
  }
> {
  return {
    [target.providerId]: {
      apiKey: '',
      baseUrl: '',
      enabled: true,
      isServerConfigured: true,
      ...(target.connection.voices ? { voices: target.connection.voices } : {}),
      ...(target.modelId ? { modelId: target.modelId } : {}),
      ...(target.connection.options ? { providerOptions: { ...target.connection.options } } : {}),
    },
  };
}

/** A provider's default voice, or the first catalogue voice its model can speak. */
function defaultVoiceFor(
  providerId: string,
  modelId?: string,
  options?: Record<string, unknown>,
  configuredVoices?: readonly { id: string }[],
): string {
  const configured = configuredDefaultVoice(options, configuredVoices);
  if (configured) return configured;
  const preferred = DEFAULT_TTS_VOICES[providerId as BuiltInTTSProviderId] || 'default';
  if (voiceServesModel(providerId, preferred, modelId)) return preferred;
  const voices = TTS_PROVIDERS[providerId as BuiltInTTSProviderId]?.voices ?? [];
  return voices.find((voice) => voiceServesModel(providerId, voice.id, modelId))?.id ?? preferred;
}

/**
 * The voice the deployment pins to the slot's provider carrier (`options`
 * in openmaic.yml): when the connection carries a `voice` setting, the slot
 * narrates with it whenever the run itself names no voice — the operator
 * decides what their provider speaks with, without a browser voice picker.
 * Absent when the option is not a non-empty string.
 */
function deploymentVoiceFor(target: RunNarrationTarget): string | undefined {
  const raw = target.connection.options?.voice;
  return typeof raw === 'string' && raw.trim() ? raw.trim() : undefined;
}

/** The learner's voice for the slot's provider, else the provider's default. */
export function slotVoice(
  target: RunNarrationTarget,
  preference: GenerationRunInput['voice'],
): { voice: string; speed: number } {
  const usable =
    preference?.providerId === target.providerId &&
    !!preference.voiceId &&
    voiceAllowedByConfiguredCatalogue(
      target.providerId,
      preference.voiceId,
      target.connection.voices,
    ) &&
    voiceServesModel(
      target.providerId,
      preference.voiceId,
      target.modelId,
      target.connection.voices,
    );
  if (usable) {
    return { voice: preference!.voiceId, speed: preference!.speed ?? 1 };
  }
  // A run without a voice speaks through the deployment's pinned voice (the
  // `options.voice` a provider entry carries) when it has one, else through
  // the provider catalogue's default. A deployment voice that cannot serve
  // the model never wins: the catalogue default takes over instead.
  const deployment = deploymentVoiceFor(target);
  return {
    voice:
      deployment &&
      voiceServesModel(target.providerId, deployment, target.modelId, target.connection.voices)
        ? deployment
        : defaultVoiceFor(
            target.providerId,
            target.modelId,
            target.connection.options,
            target.connection.voices,
          ),
    speed: preference?.speed ?? 1,
  };
}

/** Catalog gender for a preset voice. Registered clones are not in the catalog. */
function catalogVoiceGender(
  providerId: string,
  voiceId: string,
): 'male' | 'female' | 'neutral' | undefined {
  if (!Object.hasOwn(TTS_PROVIDERS, providerId)) return undefined;
  return TTS_PROVIDERS[providerId as keyof typeof TTS_PROVIDERS].voices.find(
    (voice) => voice.id === voiceId,
  )?.gender;
}

/** The voices the agent-profiles step may bind agents to, as the browser advertises them. */
export function advertisedVoices(target: RunNarrationTarget) {
  return getEnabledProvidersWithVoices(providersConfig(target)).flatMap((provider) =>
    provider.voices.map((voice) => {
      const cloneModelGroup =
        provider.providerId === 'qwen-tts' && isQwenCloneVoice(voice.id, target.connection.voices)
          ? provider.modelGroups.find((group) =>
              group.voices.some((groupVoice) => groupVoice.id === voice.id),
            )
          : undefined;
      const modelId = cloneModelGroup
        ? resolveTTSModelForVoice(provider.providerId, voice.id, cloneModelGroup.modelId)
        : undefined;
      const gender = provider.configuredVoiceList
        ? voice.gender
        : (voice.gender ?? catalogVoiceGender(provider.providerId, voice.id));
      return {
        providerId: provider.providerId,
        ...(modelId ? { modelId } : {}),
        voiceId: voice.id,
        voiceName: voice.name,
        voiceLanguage: voice.language,
        ...(gender ? { gender } : {}),
      };
    }),
  );
}

/**
 * The second voice of a podcast scene (the student's turns): another voice of
 * the narrator's own provider that its model can speak, preferring one of a
 * different gender so the two hosts are easy to tell apart by ear. Undefined
 * when the deployment advertises no second voice — the student's turns are
 * then spoken in the narrator's voice, and the page still shows who speaks.
 */
export function cohostVoice(
  target: RunNarrationTarget,
  narrator: ResolvedVoice,
): ResolvedVoice | undefined {
  const candidates = advertisedVoices(target).filter(
    (voice) =>
      voice.providerId === narrator.providerId &&
      voice.voiceId !== narrator.voiceId &&
      voiceServesModel(voice.providerId, voice.voiceId, target.modelId, target.connection.voices),
  );
  if (candidates.length === 0) return undefined;
  const narratorGender = advertisedVoices(target).find(
    (voice) => voice.providerId === narrator.providerId && voice.voiceId === narrator.voiceId,
  )?.gender;
  const pick =
    candidates.find((voice) => narratorGender && voice.gender && voice.gender !== narratorGender) ??
    candidates[0]!;
  return {
    providerId: pick.providerId as ResolvedVoice['providerId'],
    ...(pick.modelId ? { modelId: pick.modelId } : {}),
    voiceId: pick.voiceId,
  };
}

/** The narrator voice the teacher is pinned to at agent generation. */
export function narratorVoiceForGeneration(
  target: RunNarrationTarget,
  preference: GenerationRunInput['voice'],
) {
  const { voice } = slotVoice(target, preference);
  const narrator = resolveNarratorVoiceForGeneration(
    target.providerId,
    voice,
    providersConfig(target)[target.providerId],
  );
  // A personal account may use its selected voice without advertising the
  // private catalogue to the model. An explicit catalogue takes precedence.
  if (
    narrator &&
    preference?.providerId === narrator.providerId &&
    preference.voiceId === narrator.voiceId &&
    !target.connection.voices?.length &&
    personalVoiceAccount(target.connection)
  ) {
    return { ...narrator, allowAccountVoice: true };
  }
  // The deployment's own pinned voice (openmaic.yml `options.voice`) is the
  // operator's narrator choice and was validated against the slot above: it
  // binds without a catalogue entry, the same way an account pick does.
  if (narrator && deploymentVoiceFor(target) === narrator.voiceId) {
    return { ...narrator, allowAccountVoice: true };
  }
  return narrator;
}

/**
 * The voice one narration clip starts with, as the browser decides it
 * (`generateAndStoreTTS`): the teacher's bound voice unless it was found
 * unusable, else the slot voice; a pinned narrator (bound == slot voice) whose
 * provider is not the slot's falls to the deterministic enabled-provider
 * pick. Null when the voice's provider is not one the slot enables (the line
 * stays unvoiced, as in the browser).
 */
export function clipVoice(input: {
  target: RunNarrationTarget;
  preference: GenerationRunInput['voice'];
  bound: AgentConfig['voiceConfig'] | undefined;
  /** The bindings this run found unusable (a deleted clone, say). */
  unavailable: ReadonlySet<string>;
  /** An explicit voice a retry uses instead. */
  override?: ResolvedVoice;
}): { voice: ResolvedVoice; globalVoice: ResolvedVoice } | null {
  const { target, bound } = input;
  const configs = providersConfig(target);
  const globalVoice: ResolvedVoice = {
    providerId: target.providerId,
    ...(target.connection.modelId ? { modelId: target.connection.modelId } : {}),
    voiceId: slotVoice(target, input.preference).voice,
  };
  const isUnavailable = (voice: ResolvedVoice) => input.unavailable.has(voiceBindingKey(voice));
  const boundUnavailable = bound && isUnavailable(bound);
  let voice =
    input.override ??
    resolveNarratorVoiceBinding(boundUnavailable ? undefined : bound, globalVoice, configs);
  if (
    !input.override &&
    bound &&
    (isUnavailable(voice) ||
      (!narratorBindingDiffers(bound, globalVoice) &&
        !isTTSProviderEnabled(voice.providerId, configs[voice.providerId])))
  ) {
    const alternative = deterministicNarratorVoice(configs, isUnavailable);
    if (!alternative) return null;
    voice = alternative;
  }
  if (!isTTSProviderEnabled(voice.providerId, configs[voice.providerId])) return null;
  return { voice, globalVoice };
}

/** The voice to retry a clip with after its voice clone was not found, or null. */
export function clipVoiceAfterMissingClone(input: {
  target: RunNarrationTarget;
  bound: AgentConfig['voiceConfig'] | undefined;
  globalVoice: ResolvedVoice;
  failed: ResolvedVoice;
  usedFallbackVoice: boolean;
  unavailable?: ReadonlySet<string>;
}): ResolvedVoice | null {
  return narratorVoiceAfterMissingClone({
    bound: input.bound,
    globalVoice: input.globalVoice,
    failed: input.failed,
    providerConfigs: providersConfig(input.target),
    usedFallbackVoice: input.usedFallbackVoice,
    isUnavailable: (voice) => input.unavailable?.has(voiceBindingKey(voice)) ?? false,
  });
}

/** The provider config a voice's options are resolved against (its model follows the voice). */
export function clipProviderConfig(target: RunNarrationTarget, voice: ResolvedVoice) {
  const config = providersConfig(target)[voice.providerId];
  return {
    ...config,
    modelId: resolveTTSModelForVoice(
      voice.providerId,
      voice.voiceId,
      voice.modelId ?? config?.modelId,
      config?.voices,
    ),
  };
}
