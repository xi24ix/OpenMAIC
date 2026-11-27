import { supportedLocales } from './locales';

export type Locale = (typeof supportedLocales)[number]['code'];

/** Alostad ships Arabic-first; the switcher offers English as the alternative. */
export const defaultLocale: Locale = 'ar-SA';

/** A supported locale code exactly as given, or undefined for anything else. */
export function supportedLocaleOf(value: unknown): Locale | undefined {
  return typeof value === 'string' && supportedLocales.some((locale) => locale.code === value)
    ? (value as Locale)
    : undefined;
}
