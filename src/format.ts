// How numbers and dates are shown. They follow the language: Danish writes 62,4 and 58 % and
// 3. december 2026, English writes 62.4 and 58% and 3 December 2026.

import { INTL_LOCALE, type Locale } from './i18n/locale';

export const DASH = '–'; // shown where there is no number, for example the average of nobody
const NBSP = '\u00a0'; // a space that never breaks the line, so "58 %" stays together

export function formatDecimal(value: number | null, digits = 1, locale: Locale = 'da'): string {
  if (value === null) return DASH;
  return value.toLocaleString(INTL_LOCALE[locale], {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

// A rate from 0 to 1 as a whole percent.
export function formatPercent(rate: number | null, locale: Locale = 'da'): string {
  if (rate === null) return DASH;
  const percent = Math.round(rate * 100);
  return locale === 'da' ? `${percent}${NBSP}%` : `${percent}%`;
}

export function formatDate(when: number, locale: Locale = 'da'): string {
  return new Date(when).toLocaleDateString(INTL_LOCALE[locale], {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}