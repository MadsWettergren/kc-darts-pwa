import { describe, expect, it } from 'vitest';
import { DASH, formatDate, formatDecimal, formatPercent } from './format';

const NBSP = '\u00a0';

describe('formatDecimal', () => {
  it('uses a comma and one decimal, as in Danish', () => {
    expect(formatDecimal(62.44)).toBe('62,4');
    expect(formatDecimal(62.46)).toBe('62,5');
    expect(formatDecimal(100)).toBe('100,0');
    expect(formatDecimal(0)).toBe('0,0');
  });

  it('uses a point between the thousands', () => {
    expect(formatDecimal(1234.5)).toBe('1.234,5');
  });

  it('can show other numbers of decimals', () => {
    expect(formatDecimal(3.14159, 2)).toBe('3,14');
    expect(formatDecimal(3.6, 0)).toBe('4');
  });

  it('shows a dash when there is no number', () => {
    expect(formatDecimal(null)).toBe(DASH);
  });
});

describe('formatPercent', () => {
  it('rounds to a whole percent, with a space that does not break the line', () => {
    expect(formatPercent(0.5833)).toBe(`58${NBSP}%`);
    expect(formatPercent(0)).toBe(`0${NBSP}%`);
    expect(formatPercent(1)).toBe(`100${NBSP}%`);
    expect(formatPercent(1 / 3)).toBe(`33${NBSP}%`);
    expect(formatPercent(2 / 3)).toBe(`67${NBSP}%`);
  });

  it('shows a dash when there is no rate', () => {
    expect(formatPercent(null)).toBe(DASH);
  });
});

describe('formatDate', () => {
  it('writes the day, the month in full and the year, in Danish', () => {
    expect(formatDate(new Date(2026, 11, 3).getTime())).toBe('3. december 2026');
    expect(formatDate(new Date(2027, 0, 15).getTime())).toBe('15. januar 2027');
  });
});

describe('in English', () => {
  it('uses a point for the decimals and a comma between the thousands', () => {
    expect(formatDecimal(62.44, 1, 'en')).toBe('62.4');
    expect(formatDecimal(1234.5, 1, 'en')).toBe('1,234.5');
  });

  it('writes a percent without a space', () => {
    expect(formatPercent(0.5833, 'en')).toBe('58%');
    expect(formatPercent(1, 'en')).toBe('100%');
  });

  it('writes the day first and the month in full', () => {
    expect(formatDate(new Date(2026, 11, 3).getTime(), 'en')).toBe('3 December 2026');
  });

  it('shows the dash for nothing, in both languages', () => {
    expect(formatDecimal(null, 1, 'en')).toBe(DASH);
    expect(formatPercent(null, 'en')).toBe(DASH);
  });
});