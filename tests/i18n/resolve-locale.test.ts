import { describe, expect, it } from 'vitest';
import { matchLocale, resolveRequestLocale } from '@/lib/i18n/resolve-locale';

// Alostad ships two locales, Arabic first: `ar-SA` (the default) and `en-US`.
// The upstream languages' bundles stay on disk but are not selectable.
describe('matchLocale', () => {
  it('matches supported tags exactly, ignoring case', () => {
    expect(matchLocale('ar-SA')).toBe('ar-SA');
    expect(matchLocale('AR-sa')).toBe('ar-SA');
    expect(matchLocale('EN-us')).toBe('en-US');
  });

  it('maps other regions and bare languages to the first locale of that language', () => {
    expect(matchLocale('en-GB')).toBe('en-US');
    expect(matchLocale('ar')).toBe('ar-SA');
    expect(matchLocale('ar-EG')).toBe('ar-SA');
  });

  it('matches nothing for unsupported or empty tags', () => {
    expect(matchLocale('xx-YY')).toBeUndefined();
    expect(matchLocale('e')).toBeUndefined();
    expect(matchLocale(' ')).toBeUndefined();
    expect(matchLocale(null)).toBeUndefined();
  });

  it('matches none of the upstream languages the fork does not ship', () => {
    for (const tag of ['zh-CN', 'zh-TW', 'zh', 'ja-JP', 'ko', 'pt-PT', 'fr-FR', 'de', 'ru-RU']) {
      expect(matchLocale(tag), tag).toBeUndefined();
    }
  });
});

describe('resolveRequestLocale', () => {
  it('prefers the locale cookie over Accept-Language', () => {
    expect(resolveRequestLocale({ cookie: 'en-US', acceptLanguage: 'ar-SA,ar;q=0.9' })).toBe(
      'en-US',
    );
    expect(resolveRequestLocale({ cookie: 'ar-SA', acceptLanguage: 'en-US,en;q=0.9' })).toBe(
      'ar-SA',
    );
  });

  it('falls through an unsupported cookie to Accept-Language', () => {
    expect(resolveRequestLocale({ cookie: 'xx', acceptLanguage: 'en' })).toBe('en-US');
    // A cookie left by an upstream build names a language the fork does not ship.
    expect(resolveRequestLocale({ cookie: 'ja-JP', acceptLanguage: 'en-US,en;q=0.9' })).toBe(
      'en-US',
    );
  });

  it('takes the most preferred supported Accept-Language tag', () => {
    expect(resolveRequestLocale({ acceptLanguage: 'en-US,en;q=0.9' })).toBe('en-US');
    expect(resolveRequestLocale({ acceptLanguage: 'xx,ar;q=0.5,en;q=0.8' })).toBe('en-US');
    expect(resolveRequestLocale({ acceptLanguage: 'ar;q=0,*,en;q=0.1' })).toBe('en-US');
    expect(resolveRequestLocale({ acceptLanguage: 'fr-FR,de;q=0.9,en;q=0.2' })).toBe('en-US');
  });

  it('falls back to defaultLocale, which is Arabic', () => {
    expect(resolveRequestLocale({})).toBe('ar-SA');
    expect(resolveRequestLocale({ cookie: '', acceptLanguage: 'xx, *' })).toBe('ar-SA');
    expect(resolveRequestLocale({ acceptLanguage: 'ja,ko;q=0.8' })).toBe('ar-SA');
  });
});
