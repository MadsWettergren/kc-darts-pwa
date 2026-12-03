import { describe, expect, it } from 'vitest';
import { da } from './da';
import { en } from './en';

const danish = da as Record<string, string>;
const english = en as Record<string, string>;
const keys = Object.keys(danish);

// The {placeholders} of a text, sorted, so the order of the words does not matter.
const placeholders = (text: string) => [...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();

describe('the translations', () => {
  it('have exactly the same keys', () => {
    expect(Object.keys(english).sort()).toEqual([...keys].sort());
  });

  it.each(keys)('%s is not empty in either language', (key) => {
    expect(danish[key].trim()).not.toBe('');
    expect(english[key].trim()).not.toBe('');
  });

  it.each(keys)('%s has the same {placeholders} in both languages', (key) => {
    expect(placeholders(english[key])).toEqual(placeholders(danish[key]));
  });

  it('have an "other" form for every "one" form of a count', () => {
    for (const key of keys.filter((k) => k.endsWith('.one'))) {
      expect(keys).toContain(key.replace(/\.one$/, '.other'));
    }
  });
});