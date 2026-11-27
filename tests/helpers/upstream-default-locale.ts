/**
 * For suites written against upstream's default interface language.
 *
 * Upstream OpenMAIC defaults to Simplified Chinese, and a good part of its
 * workbench and agent-runtime suites assert the zh-CN copy that a call WITHOUT
 * an explicit locale produces ("思考中…", "检查材料", ...). Alostad defaults to
 * Arabic and offers only ar-SA and en-US, so the same calls answer in Arabic.
 * What those suites check is the presentation logic, not which language is the
 * default — and the zh-CN copy they read is still in the tree
 * (`lib/i18n/workbench.ts`, `lib/i18n/locales/zh-CN.json`).
 *
 * A suite opts in, in its own file (so the mocks are hoisted above its imports):
 *
 *   vi.mock('@/lib/i18n/types', async (importOriginal) =>
 *     (await import('../helpers/upstream-default-locale')).zhDefaultLocale(importOriginal),
 *   );
 *   vi.mock('@/lib/i18n/locales', async (importOriginal) =>
 *     (await import('../helpers/upstream-default-locale')).withZhLocale(importOriginal),
 *   );
 *
 * The first pins the default locale to zh-CN for that file; the second makes
 * zh-CN a supported locale again, which i18next needs before it renders it.
 * A suite that tells three or more languages apart (a session in zh-CN, one
 * message in en-US, the next in ja-JP) takes `withUpstreamLocales` instead,
 * which restores upstream's whole registry.
 * The fork's real defaults are covered by `tests/i18n/resolve-locale.test.ts`.
 */
type ImportOriginal = <T>() => Promise<T>;

export async function zhDefaultLocale(importOriginal: ImportOriginal) {
  const actual = await importOriginal<typeof import('@/lib/i18n/types')>();
  return { ...actual, defaultLocale: 'zh-CN' };
}

export async function withZhLocale(importOriginal: ImportOriginal) {
  const actual = await importOriginal<typeof import('@/lib/i18n/locales')>();
  return {
    ...actual,
    supportedLocales: [
      { code: 'zh-CN', label: '简体中文', shortLabel: 'CN' },
      ...actual.supportedLocales,
    ],
  };
}

/** Upstream's locale registry, in upstream's order (the first of a language wins a bare tag). */
const UPSTREAM_LOCALES = [
  { code: 'zh-CN', label: '简体中文', shortLabel: 'CN' },
  { code: 'zh-TW', label: '繁體中文', shortLabel: 'TW' },
  { code: 'en-US', label: 'English', shortLabel: 'EN' },
  { code: 'ja-JP', label: '日本語', shortLabel: 'JA' },
  { code: 'ru-RU', label: 'Русский', shortLabel: 'RU' },
  { code: 'ar-SA', label: 'العربية', shortLabel: 'AR' },
  { code: 'pt-BR', label: 'Português (Brasil)', shortLabel: 'BR' },
  { code: 'ko-KR', label: '한국어', shortLabel: 'KO' },
  { code: 'es-MX', label: 'Español (México)', shortLabel: 'ES' },
  { code: 'fr-FR', label: 'Français', shortLabel: 'FR' },
  { code: 'vi-VN', label: 'Tiếng Việt', shortLabel: 'VI' },
  { code: 'de-DE', label: 'Deutsch', shortLabel: 'DE' },
] as const;

export async function withUpstreamLocales(importOriginal: ImportOriginal) {
  const actual = await importOriginal<typeof import('@/lib/i18n/locales')>();
  return { ...actual, supportedLocales: UPSTREAM_LOCALES };
}
