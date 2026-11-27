/**
 * Unit-test environment bootstrap.
 *
 * The suite runs hermetic by default: `.env.local` is NOT loaded.
 *
 * It used to be loaded unconditionally ("so API keys are available"), which made
 * every test see whatever the developer happened to have configured locally.
 * That cannot make a test pass — CI has no `.env.local` at all, so any test that
 * needed it would already be red there — it can only invent failures that exist
 * on one machine and nowhere else.
 *
 * To opt back in — a smoke test that needs a real endpoint, or reproducing
 * something against live credentials — set TEST_LOAD_LOCAL_ENV=1:
 *
 *   TEST_LOAD_LOCAL_ENV=1 npx vitest run <suite>
 *
 * Variables exported in the shell are untouched either way — this only governs
 * whether the file is read.
 */
import { readFileSync } from 'fs';
import { resolve } from 'path';
import { beforeEach, vi } from 'vitest';

if (process.env.TEST_LOAD_LOCAL_ENV === '1') {
  const envPath = resolve(__dirname, '..', '.env.local');
  try {
    const content = readFileSync(envPath, 'utf-8');
    for (const line of content.split('\n')) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const eqIdx = trimmed.indexOf('=');
      if (eqIdx < 0) continue;
      const key = trimmed.slice(0, eqIdx).trim();
      const value = trimmed.slice(eqIdx + 1).trim();
      if (!process.env[key]) {
        process.env[key] = value;
      }
    }
  } catch {
    // .env.local not found, skip
  }
}

// The deployment's model configuration is loaded once per process and kept on
// globalThis (lib/server/model-config/runtime.ts), which vi.resetModules does
// not clear. Each test starts without it, so it is read from that test's env.
beforeEach(() => {
  delete (globalThis as Record<symbol, unknown>)[Symbol.for('openmaic.model-config.deployment')];
});

/**
 * Suites fake the product's event streams by stubbing the global `EventSource`.
 * While one is stubbed, a stream the product opens lands on the fake; otherwise
 * the real class runs, on whatever `fetch` the suite provides.
 */
vi.mock('@/lib/utils/fetch-event-source', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/utils/fetch-event-source')>();
  return {
    ...actual,
    FetchEventSource: new Proxy(actual.FetchEventSource, {
      construct(target, args: [string], newTarget) {
        const stub = (globalThis as { EventSource?: new (url: string) => object }).EventSource;
        return stub ? new stub(...args) : Reflect.construct(target, args, newTarget);
      },
    }),
  };
});

/**
 * Alostad tracks its production `openmaic.yml` at the repository root (the
 * deployment's own provider configuration, naming its secrets as `${VAR}`).
 * Upstream ships no such file, and its suites assume a working directory
 * without one: read from the repo root, the tracked file either stops every
 * configuration load ("environment variable ... is not set") or, with the
 * variables exported, configures providers the test never declared.
 *
 * So the unit suite never reads THAT file implicitly: a load that would fall
 * back to `<repo>/openmaic.yml` answers "no file", exactly as on a clean
 * upstream checkout. Everything explicit still reads the real thing — a test
 * that names a file through `OPENMAIC_CONFIG`, one that runs in a directory of
 * its own, and `tests/server/model-config/deployment-config.test.ts`, which
 * parses the tracked file on purpose.
 */
vi.mock('@/lib/server/model-config/openmaic-yml', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/server/model-config/openmaic-yml')>();
  const repoRoot = resolve(__dirname, '..');
  const loadModelConfigFile: typeof actual.loadModelConfigFile = (
    env = process.env,
    cwd = process.cwd(),
  ) => {
    if (!env.OPENMAIC_CONFIG?.trim() && resolve(cwd) === repoRoot) return null;
    return actual.loadModelConfigFile(env, cwd);
  };
  return {
    ...actual,
    loadModelConfigFile,
    // Mirrors the original, which calls the loader directly.
    validateModelConfiguration: () => {
      loadModelConfigFile();
    },
  };
});
