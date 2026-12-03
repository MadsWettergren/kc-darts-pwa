import { afterEach, describe, expect, it, vi } from 'vitest';
import { newId } from './ids';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const real = globalThis.crypto;

// A page served over plain http: getRandomValues exists, randomUUID does not.
const withoutRandomUuid = () =>
  vi.stubGlobal('crypto', { getRandomValues: real.getRandomValues.bind(real) });

afterEach(() => vi.unstubAllGlobals());

describe('newId', () => {
  it('gives a UUID', () => {
    expect(newId()).toMatch(UUID);
  });

  it('still gives a UUID when crypto.randomUUID does not exist', () => {
    withoutRandomUuid();
    expect(typeof crypto.randomUUID).toBe('undefined');
    expect(newId()).toMatch(UUID);
  });

  it('gives a different id every time, with or without randomUUID', () => {
    const normal = new Set(Array.from({ length: 200 }, () => newId()));
    expect(normal.size).toBe(200);

    withoutRandomUuid();
    const fallback = new Set(Array.from({ length: 200 }, () => newId()));
    expect(fallback.size).toBe(200);
  });
});