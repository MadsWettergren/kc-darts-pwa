import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ASKED_KEY, askForPersistentStorageOnFirstOpen } from './persist';

let store: Map<string, string>;
let persisted: boolean;
let persist: ReturnType<typeof vi.fn>;

beforeEach(() => {
  store = new Map();
  persisted = false;
  persist = vi.fn(async () => {
    persisted = true;
    return true;
  });
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => void store.set(key, value),
  });
  vi.stubGlobal('navigator', { storage: { persisted: async () => persisted, persist } });
});

afterEach(() => vi.unstubAllGlobals());

describe('askForPersistentStorageOnFirstOpen', () => {
  it('asks the browser to protect the data the first time the app opens', async () => {
    await askForPersistentStorageOnFirstOpen();
    expect(persist).toHaveBeenCalledTimes(1);
    expect(store.get(ASKED_KEY)).toBe('1');
  });

  it('does not ask again on later openings, even if the answer was no', async () => {
    persist.mockResolvedValue(false);
    await askForPersistentStorageOnFirstOpen();
    await askForPersistentStorageOnFirstOpen();
    await askForPersistentStorageOnFirstOpen();
    expect(persist).toHaveBeenCalledTimes(1);
  });

  it('does not ask when the data is already protected', async () => {
    persisted = true;
    await askForPersistentStorageOnFirstOpen();
    expect(persist).not.toHaveBeenCalled();
  });

  it('writes down that it asked before it asks, so a crash cannot make it ask again and again', async () => {
    persist.mockImplementation(async () => {
      expect(store.get(ASKED_KEY)).toBe('1');
      return true;
    });
    await askForPersistentStorageOnFirstOpen();
    expect(persist).toHaveBeenCalledTimes(1);
  });

  it('does nothing, and does not fail, in a browser without the storage API', async () => {
    vi.stubGlobal('navigator', {});
    await expect(askForPersistentStorageOnFirstOpen()).resolves.toBeUndefined();
  });

  it('does not fail when the browser throws', async () => {
    persist.mockRejectedValue(new Error('refused'));
    await expect(askForPersistentStorageOnFirstOpen()).resolves.toBeUndefined();
  });

  it('still asks once, and does not fail, when localStorage is blocked', async () => {
    vi.stubGlobal('localStorage', {
      getItem: () => {
        throw new Error('blocked');
      },
      setItem: () => {
        throw new Error('blocked');
      },
    });
    await expect(askForPersistentStorageOnFirstOpen()).resolves.toBeUndefined();
    expect(persist).toHaveBeenCalledTimes(1);
  });
});