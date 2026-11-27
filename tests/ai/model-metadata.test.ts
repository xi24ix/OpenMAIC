import { describe, expect, it } from 'vitest';

import { PROVIDERS } from '@/lib/ai/providers';
import { getCatalogThinkingCapability, getModelMetadataKey } from '@/lib/ai/model-metadata';
import type { ProviderConfig, ProviderId } from '@/lib/types/provider';

// These models intentionally do not expose a configurable thinking control.
const MODELS_WITHOUT_CONFIGURABLE_THINKING = new Set<string>([
  // Bedrock models can reason, but this provider intentionally does not expose
  // thinking controls yet. Those require Bedrock-specific request serialization
  // (`providerOptions.bedrock.reasoningConfig`), which is outside this text-provider
  // rebase and belongs in the maintainer's follow-up request-serialization review.
  'bedrock:us.anthropic.claude-sonnet-5',
  'bedrock:us.anthropic.claude-opus-4-8',
  'bedrock:us.anthropic.claude-opus-4-7',
  'bedrock:us.anthropic.claude-sonnet-4-6',
  'bedrock:us.amazon.nova-pro-v1:0',
  'bedrock:us.amazon.nova-lite-v1:0',
  'bedrock:us.amazon.nova-micro-v1:0',
  'bedrock:us.meta.llama3-3-70b-instruct-v1:0',
  'grok:grok-4.20',
  'atlascloud:qwen/qwen3.5-flash',
  // TokenDance serves many vendors' models behind one OpenAI-compatible
  // gateway; per-model thinking parameters are left at the model default until
  // their pass-through on the gateway is verified.
  'tokendance:deepseek-v4.1-flash',
  'tokendance:deepseek-v4-pro',
  'tokendance:glm-5.3',
  'tokendance:kimi-k3',
  'tokendance:qwen3.8-max',
  'tokendance:seed-2.1-pro',
  'tokendance:minimax-m3',
  'ollama:llama3.3',
  'ollama:gemma3',
  'ollama:deepseek-r1',
  // Alostad's gateways (OpenRouter's lesson models, OpenCode, Logfare) serve many
  // vendors' models behind one OpenAI-compatible endpoint; like TokenDance above,
  // per-model thinking parameters stay at the model default until their
  // pass-through on each gateway is verified.
  'openrouter:anthropic/claude-haiku-5.5',
  'openrouter:z-ai/glm-5.3-flash',
  'opencode:deepseek-v4.1-flash-free',
  'opencode:glm-5.3-flash-free',
  'opencode:mimo-v2.6-flash-free',
  'opencode:nemotron-3.5-super-vl-free',
  'opencode:nemotron-3.5-lightning-free',
  'opencode:longcat-2.5-preview-free',
  'opencode:big-pickle',
  'opencode:space-bunny-free',
  'opencode:beam-free',
  'opencode:deepseek-v4.1-flash',
  'opencode:deepseek-v4-pro',
  'opencode:glm-5.3-flash',
  'opencode:glm-5.3',
  'opencode:minimax-m3',
  'opencode:kimi-k3',
  'opencode:qwen3.8-max',
  'logfare:logfare/auto',
  'logfare:deepseek-v4-flash-0731',
  'logfare:deepseek-v4-pro-0813',
  'logfare:gemma-4-26b',
  'logfare:glm-5.2',
  'logfare:glm-5.3',
  'logfare:glm-5.3-flash',
  'logfare:kimi-k2.7-code',
  'logfare:kiro-auto',
  'logfare:minimax-m3',
  'logfare:moondream3.1',
  'logfare:qwen-3.8-27b',
]);

function findDriftedModels(providers: Record<ProviderId, ProviderConfig>): string[] {
  const driftedModels: string[] = [];

  for (const provider of Object.values(providers)) {
    for (const model of provider.models) {
      const key = getModelMetadataKey(provider.id, model.id);

      if (getCatalogThinkingCapability(provider.id, model.id)) {
        continue;
      }

      if (MODELS_WITHOUT_CONFIGURABLE_THINKING.has(key)) {
        continue;
      }

      driftedModels.push(key);
    }
  }

  return driftedModels;
}

describe('model metadata thinking capabilities', () => {
  it('accounts for every PROVIDERS model with a capability or explicit non-thinking allowlist', () => {
    expect(findDriftedModels(PROVIDERS)).toEqual([]);
  });

  it('catches drift when a provider model has no thinking metadata or allowlist entry', () => {
    const syntheticProviders = {
      siliconflow: {
        ...PROVIDERS.siliconflow,
        models: [
          ...PROVIDERS.siliconflow.models,
          { id: '__synthetic_missing__', name: 'x', capabilities: {} },
        ],
      },
    } as Record<ProviderId, ProviderConfig>;

    expect(findDriftedModels(syntheticProviders)).toContain('siliconflow:__synthetic_missing__');
  });

  it('resolves thinking capabilities for the previously missing explicit models', () => {
    expect(getCatalogThinkingCapability('siliconflow', 'deepseek-ai/DeepSeek-V3.2')).toBeDefined();
    expect(getCatalogThinkingCapability('lemonade', 'Gemma-4-26B-A4B-it-GGUF')).toBeDefined();
  });

  it('resolves GPT-5.6 Sol alias metadata through the canonical model ID', () => {
    expect(getCatalogThinkingCapability('openai', 'gpt-5.6-sol')).toEqual(
      getCatalogThinkingCapability('openai', 'gpt-5.6'),
    );
  });
});
