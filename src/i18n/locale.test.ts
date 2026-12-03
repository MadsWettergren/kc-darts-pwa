import { describe, expect, it } from 'vitest';
import { LOCALES, isLocale, pickLocale } from './locale';

describe('isLocale', () => {
  it('knows the languages the app has', () => {
    expect([...LOCALES]).toEqual(['da', 'en']);
    expect(isLocale('da')).toBe(true);
    expect(isLocale('en')).toBe(true);
  });

  it.each(['de', 'DA', 'da-DK', '', null, undefined, 5])('does not accept %j', (value) => {
    expect(isLocale(value)).toBe(false);
  });
});

describe('pickLocale', () => {
  it('uses the language the person chose, whatever the device says', () => {
    expect(pickLocale('en', ['da-DK'])).toBe('en');
    expect(pickLocale('da', ['en-US'])).toBe('da');
    expect(pickLocale('da', [])).toBe('da');
  });

  it('ignores a stored value that is not a language', () => {
    expect(pickLocale('xx', ['da-DK'])).toBe('da');
    expect(pickLocale('', ['en-GB'])).toBe('en');
  });

  it('follows the device when nothing was chosen', () => {
    expect(pickLocale(null, ['da-DK'])).toBe('da');
    expect(pickLocale(null, ['da'])).toBe('da');
    expect(pickLocale(null, ['en-US'])).toBe('en');
    expect(pickLocale(null, ['en-GB', 'en'])).toBe('en');
  });

  it('ignores the case, and accepts an underscore as in da_DK', () => {
    expect(pickLocale(null, ['DA-dk'])).toBe('da');
    expect(pickLocale(null, ['da_DK'])).toBe('da');
    expect(pickLocale(null, ['EN_us'])).toBe('en');
  });

  it('takes the first language in the list that the app has', () => {
    expect(pickLocale(null, ['de-DE', 'da-DK', 'en'])).toBe('da');
    expect(pickLocale(null, ['fr', 'en', 'da'])).toBe('en');
    expect(pickLocale(null, ['da', 'en'])).toBe('da');
  });

  it('falls back to English when the device has none of them', () => {
    expect(pickLocale(null, ['de-DE'])).toBe('en');
    expect(pickLocale(null, ['sv', 'nb'])).toBe('en');
    expect(pickLocale(null, [])).toBe('en');
  });
});