// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { ClassicHomePage } from '@/app/classic-home';
import { AuthProvider } from '@/components/auth/auth-provider';
import { StyleThemeProvider } from '@/lib/hooks/use-style-theme';
import { ThemeProvider } from '@/lib/hooks/use-theme';
import { modelSettingsClient } from '@/lib/model-settings/client';
import { useAgentRegistry } from '@/lib/orchestration/registry/store';
import { useSettingsStore } from '@/lib/store/settings';
import { modelSettingsViewFor } from '../helpers/model-settings-view';
import { makeView, workspaceProvider } from '../model-settings/fixtures';

const { toastError, toastSuccess } = vi.hoisted(() => ({
  toastError: vi.fn(),
  toastSuccess: vi.fn(),
}));
vi.mock('@/lib/hooks/use-i18n', () => ({
  useI18n: () => ({ t: (key: string) => key, locale: 'en-US', setLocale: vi.fn() }),
}));
// The fork's default interface style mounts a WebGL voxel world behind the page;
// jsdom has no canvas context, and the world is not what this suite checks.
vi.mock('@/components/voxel/world-scene', () => ({ WorldScene: () => null }));
vi.mock('sonner', () => ({ toast: { error: toastError, success: toastSuccess } }));
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), prefetch: vi.fn() }),
  usePathname: () => '/',
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock('@/lib/adaptive/adaptive-provider', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/adaptive/adaptive-provider')>()),
  useMobileLayout: () => false,
}));

let root: Root;
beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.stubGlobal('matchMedia', () => ({
    matches: false,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
  vi.stubGlobal('fetch', () => new Promise(() => {}));
  useAgentRegistry.setState({ customAgentsLoaded: true });
  useSettingsStore.setState({ agentMode: 'auto', presetAgentChoice: [] });
  toastError.mockClear();
  toastSuccess.mockClear();
  // The Aurora style hosts the same prompt box as the voxel hero
  // (components/home/home-composer.tsx) without the WebGL world around it.
  localStorage.setItem('styleTheme', 'aurora');
  root = createRoot(document.body.appendChild(document.createElement('div')));
});
afterEach(async () => {
  await act(async () => root.unmount());
  document.body.replaceChildren();
  localStorage.removeItem('styleTheme');
  modelSettingsClient.adopt(null);
  vi.unstubAllGlobals();
});

it.each([false, true])(
  'gates generation with a typed requirement when configured=%s',
  async (configured) => {
    const target = { registryId: 'acme', providerId: 'acme', modelId: 'acme-large' };
    const view = configured
      ? {
          ...makeView({ providers: [workspaceProvider('acme')] }),
          slots: modelSettingsViewFor({
            llm: target,
            'course.outline': target,
            'course.content.slide': target,
            'course.actions': target,
          }).slots,
        }
      : makeView();
    modelSettingsClient.adopt(view);
    await act(async () =>
      // The fork's home reads the interface style (voxel/aurora) and the signed-in
      // account (its account menu) from their providers.
      root.render(
        createElement(
          ThemeProvider,
          null,
          createElement(
            StyleThemeProvider,
            null,
            createElement(AuthProvider, null, createElement(ClassicHomePage)),
          ),
        ),
      ),
    );
    const input = document.querySelector<HTMLTextAreaElement>('[data-testid="home-requirement"]')!;
    expect(input).not.toBeNull();
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(
        input,
        'Explain how photosynthesis works',
      );
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });
    // Create stays focusable while it is not lit (it says why instead).
    const enter = document.querySelector<HTMLButtonElement>('[data-testid="home-create"]')!;
    expect(enter).not.toBeNull();
    expect(enter.getAttribute('aria-disabled')).toBe(String(!configured));
    const setup = [...document.querySelectorAll('button')].filter((button) =>
      button.textContent?.includes('toolbar.configureProvider'),
    );
    expect(setup).toHaveLength(configured ? 0 : 1);
    // Alostad's home composer has no model pill (the deployment owns the models),
    // configured or not.
    expect(document.querySelector('button[aria-label*=" / "]')).toBeNull();
    expect(document.querySelector('[role="dialog"]')).toBeNull();
    expect(toastError).not.toHaveBeenCalled();
    expect(toastSuccess).not.toHaveBeenCalled();
  },
);
