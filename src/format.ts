// How numbers and dates are shown, in Danish.

export const DASH = '–'; // shown where there is no number, for example the average of nobody
const NBSP = '\u00a0'; // a space that never breaks the line, so "58 %" stays together

export function formatDecimal(value: number | null, digits = 1): string {
  if (value === null) return DASH;
  return value.toLocaleString('da-DK', { minimumFractionDigits: digits, maximumFractionDigits: digits });
}

// A rate from 0 to 1 as a whole percent.
export function formatPercent(rate: number | null): string {
  if (rate === null) return DASH;
  return `${Math.round(rate * 100)}${NBSP}%`;
}

export function formatDate(when: number): string {
  return new Date(when).toLocaleDateString('da-DK', { day: 'numeric', month: 'long', year: 'numeric' });
}