import type { NextConfig } from 'next';
import { PHASE_PRODUCTION_BUILD } from 'next/constants';

const nextConfig: NextConfig = {
  // Keep Next dev from creating or rewriting repository agent instructions.
  agentRules: false,
  output: 'standalone',
  env: {
    INTERACTIVE_ASSET_BASE_URL:
      process.env.INTERACTIVE_ASSET_BASE_URL?.trim() || '/vendor/interactive',
  },
  outputFileTracingIncludes: {
    '/*': [
      'skills/pbl/pbl-explanation/SKILL.md',
      'lib/server/agent-runtime/import-pptx-worker.mjs',
      'skills/openmaic/**',
      'skills/agent-runtime/**',
      // The PDF page picker renders thumbnails with pdf.js, which loads its
      // standard fonts and character maps from the installed package at
      // runtime. Neither is statically imported, so standalone tracing omits
      // them unless they are named here.
      'node_modules/pdfjs-dist/legacy/build/*',
      'node_modules/pdfjs-dist/standard_fonts/*',
      'node_modules/pdfjs-dist/cmaps/*',
      // @napi-rs/canvas selects its platform binary with a computed require,
      // which the tracer cannot follow. These patterns end in a file segment:
      // a trailing `**` also matches package directories, which Turbopack then
      // tries to read as files and fails with "Is a directory".
      'node_modules/@napi-rs/canvas/*',
      'node_modules/@napi-rs/canvas-*/*',
      'node_modules/.pnpm/@napi-rs+canvas@*/node_modules/@napi-rs/canvas/*',
      'node_modules/.pnpm/@napi-rs+canvas-*@*/node_modules/@napi-rs/canvas-*/*',
      'skills/classroom/**',
      // Loaded through a runtime-only `import('undici')` (see the LLM
      // dispatcher in lib/ai/providers.ts and the Google proxy transport), so
      // the output tracer never sees it and standalone builds ship without it.
      'node_modules/undici/**',
      // sharp's native libvips libraries are loaded via dlopen and are not
      // statically analyzable, so Next.js standalone tracing omits them. Two
      // sharp versions resolve in the tree (0.34.5 transitive -> libvips
      // 1.2.4, 0.35.4 direct -> libvips 1.3.3); tracing picked the wrong one
      // and the runtime dlopen of sharp 0.35.4 failed with
      // "libvips-cpp.so.8.18.6: No such file or directory" on self-hosted
      // Docker (Alpine/musl) deployments. Force-include every sharp-libvips
      // native lib dir.
      'node_modules/.pnpm/@img+sharp-libvips-*/node_modules/@img/sharp-libvips-*/lib/**',
    ],
  },
  typescript: {
    tsconfigPath: process.env.NODE_ENV === 'production' ? 'tsconfig.build.json' : 'tsconfig.json',
    // The image build sets this (see Dockerfile): type-checking the whole app
    // inside `next build` needs more than Node's default 2 GB heap and killed
    // the deployment build with "JavaScript heap out of memory" after the
    // bundle had already compiled. Types are checked by `pnpm tsc` in CI and
    // locally instead; an ordinary `pnpm build` still checks them.
    ignoreBuildErrors: process.env.OPENMAIC_SKIP_BUILD_TYPECHECK === '1',
  },
  transpilePackages: ['mathml2omml', 'pptxgenjs', '@openmaic/importer'],
  // These agent packages do a runtime `import(specifier)` with a computed
  // specifier (to lazily load node:fs/os/path without breaking browser/Vite
  // builds). webpack can't statically analyze that and bundling it throws
  // "Cannot find module as expression is too dynamic" at runtime on the server
  // (the "Edit with AI" Pro-mode path), which broke the #619 keep-alive e2e.
  // Mark them server-external so Next loads them natively and the dynamic
  // import resolves as a real Node call.
  serverExternalPackages: [
    '@earendil-works/pi-ai',
    '@earendil-works/pi-agent-core',
    '@openmaic/generation',
    // Loaded natively so its worker and Node canvas paths are not rewritten by
    // the bundler; the page-thumbnail route supplies the native canvas.
    'pdfjs-dist',
    // Native addon loaded through a computed require; Turbopack cannot place
    // its .node binding in an ESM chunk. Externalizing keeps the require as a
    // real Node resolution at runtime. Also the canvas backend for server-side
    // PDF page rendering (DeepSeek OCR figure crops).
    '@napi-rs/canvas',
    // Optional peers of @openmaic/storage, reached through deliberately
    // untraced dynamic imports. Externalizing keeps them out of the bundle,
    // and the static anchor in lib/persistence/asset-byte-store.ts gets them
    // traced into the standalone image -- without it, S3 mode and redirect
    // egress cannot resolve their SDK in the shipped deployment.
    '@aws-sdk/client-s3',
    '@aws-sdk/s3-request-presigner',
  ],
  // Testing the app on a phone over the LAN: Next serves dev resources only to
  // the origins listed here, and a page from another host renders but cannot
  // hydrate — it looks like a page whose buttons do nothing. Set
  // `OPENMAIC_DEV_ORIGINS=192.168.1.5,dev.example.com` for those sessions;
  // unset in a normal `pnpm dev`, where the default (localhost) is right.
  // The local names stay on the list: setting the variable must ADD a phone's
  // address, never take the developer's own away.
  allowedDevOrigins: [
    'localhost',
    '127.0.0.1',
    ...[
      ...(process.env.OPENMAIC_DEV_ORIGINS ?? '').split(',').map((origin) => origin.trim()),
    ].filter(Boolean),
  ],
  experimental: {
    proxyClientMaxBodySize: '200mb',
    // Turbopack's build cache cannot open its persistence database on the
    // exFAT development volume ("invalid digit found in string"), so builds
    // fail before compilation. This volume never preserves .next/cache anyway;
    // container builds start from a clean layer, so the cache is dead weight.
    turbopackFileSystemCacheForBuild: false,
    // Same volume, dev server: the dev-mode cache fails with "Operation not
    // supported" (os error 45) opening its redb database on this share.
    turbopackFileSystemCacheForDev: false,
  },
  async headers() {
    const extraAncestors = process.env.ALLOWED_FRAME_ANCESTORS?.trim();
    const frameAncestors = extraAncestors ? `'self' ${extraAncestors}` : "'self'";

    return [
      {
        source: '/vendor/interactive/:path*',
        headers: [
          { key: 'Access-Control-Allow-Origin', value: '*' },
          { key: 'Cache-Control', value: 'public, max-age=31536000, immutable' },
        ],
      },
      {
        source: '/(.*)',
        headers: [
          // X-Frame-Options only supports SAMEORIGIN (no allow-list),
          // so we omit it when custom ancestors are configured.
          ...(!extraAncestors ? [{ key: 'X-Frame-Options', value: 'SAMEORIGIN' }] : []),
          {
            key: 'Content-Security-Policy',
            value: `frame-ancestors ${frameAncestors}`,
          },
        ],
      },
      {
        // Provider logos are drawn wherever services are listed, and each tab
        // switch mounts a fresh set of them. With Next's default `max-age=0`
        // every one is revalidated first and stays blank until the server
        // answers. They are not content-hashed, so cache for a day, not forever.
        source: '/logos/:path*',
        headers: [
          { key: 'Cache-Control', value: 'public, max-age=86400, stale-while-revalidate=604800' },
        ],
      },
    ];
  },
};

// NEXT_PUBLIC_PI_CHAT_ENABLED used to opt out of Pi into the legacy
// director-graph classroom chat. That runtime is gone, so a production build
// that still carries any value which once selected it fails instead of
// silently switching the deployment to Pi. These values never did.
const PI_CHAT_FLAG_VALUES_STILL_ACCEPTED = new Set(['', 'true', '1']);

export default function config(phase: string): NextConfig {
  const piChatFlag = process.env.NEXT_PUBLIC_PI_CHAT_ENABLED;
  if (
    phase === PHASE_PRODUCTION_BUILD &&
    piChatFlag !== undefined &&
    !PI_CHAT_FLAG_VALUES_STILL_ACCEPTED.has(piChatFlag)
  ) {
    throw new Error(
      `NEXT_PUBLIC_PI_CHAT_ENABLED is set to ${JSON.stringify(piChatFlag)}, but the legacy ` +
        'director-graph classroom chat has been removed and this variable can no longer ' +
        'select it. Remove NEXT_PUBLIC_PI_CHAT_ENABLED, then select a model that supports ' +
        'tool calling for Classroom (Settings → Course Model Config, or the `classroom` ' +
        'slot in openmaic.yml and the `llm` slot it inherits from). For Gemini, use the ' +
        'native `google` preset. If the model configuration is managed by an administrator, ' +
        'ask them to make this change.',
    );
  }
  return nextConfig;
}
