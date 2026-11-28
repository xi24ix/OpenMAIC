/**
 * Numbers, dates and sizes as the interface shows them.
 *
 * One numeral system per language: the Arabic interface writes Western digits
 * (0-9) and Gregorian dates everywhere. Left to itself `Intl` gives an Arabic
 * locale Arabic-Indic digits (and, for `ar-SA`, the Hijri calendar), which put
 * "٠ B من ٢ GB" beside an interpolated "0 من 100" on the same line, the
 * Arabic-Indic zero reading as a separator dot. Every date, number and size a
 * workspace page formats goes through here, so the two cannot mix again.
 */

const ARABIC = /^ar(?:[-_]|$)/i;

export function isArabicLocale(locale: string | undefined): boolean {
  return ARABIC.test(locale ?? '');
}

/**
 * The locale to hand to `Intl`: the interface's own, with Latin digits and the
 * Gregorian calendar pinned for Arabic. Other locales pass through untouched.
 */
export function formatLocale(locale: string): string {
  if (!isArabicLocale(locale)) return locale;
  // Drop any extension the caller already carried, then state ours.
  const base = locale.replace('_', '-').split('-u-')[0];
  return `${base}-u-ca-gregory-nu-latn`;
}

/** A plain number ("1,5" / "1.5" by locale), always in the interface's digits. */
export function formatDisplayNumber(
  value: number,
  locale: string,
  options?: Intl.NumberFormatOptions,
): string {
  try {
    return new Intl.NumberFormat(formatLocale(locale), options).format(value);
  } catch {
    return String(value);
  }
}

/**
 * A calendar day. Numeric by default (day, month, year in the locale's order);
 * pass `options` for another shape. Empty for a missing or unreadable value.
 */
export function formatDisplayDate(
  value: number | string | Date | undefined,
  locale: string,
  options: Intl.DateTimeFormatOptions = { year: 'numeric', month: '2-digit', day: '2-digit' },
): string {
  if (value === undefined || value === '') return '';
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  try {
    return new Intl.DateTimeFormat(formatLocale(locale), options).format(date);
  } catch {
    return date.toISOString().slice(0, 10);
  }
}

const BYTE_UNITS = ['B', 'KB', 'MB', 'GB', 'TB'] as const;
/**
 * Arabic writes the unit out. The dotted abbreviations ("م.ب", "غ.ب") are not
 * ones a teacher meets anywhere else, and read as punctuation beside a number.
 */
const BYTE_UNITS_AR = ['بايت', 'كيلوبايت', 'ميغابايت', 'غيغابايت', 'تيرابايت'] as const;

/** A byte count for people: one of five units, with at most one decimal. */
export function formatByteSize(bytes: number, locale: string): string {
  const units = isArabicLocale(locale) ? BYTE_UNITS_AR : BYTE_UNITS;
  let value = Math.max(0, bytes);
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit += 1;
  }
  let number: string;
  try {
    number = new Intl.NumberFormat(formatLocale(locale), {
      maximumFractionDigits: unit === 0 ? 0 : 1,
    }).format(value);
  } catch {
    number = unit === 0 ? String(Math.round(value)) : value.toFixed(1);
  }
  // Arabic: a no-break space, so a wrapped line never parts "10" from its unit.
  return `${number}${isArabicLocale(locale) ? '\u00A0' : ' '}${units[unit]}`;
}
