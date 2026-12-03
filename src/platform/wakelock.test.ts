import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { keepScreenOn } from './wakelock';

// A stand-in for the browser's lock. The browser can also release it by itself,
// for example when the page is hidden.
class FakeLock extends EventTarget {
  released = false;
  release() {
    this.released = true;
    this.dispatchEvent(new Event('release'));
    return Promise.resolve();
  }
}

let locks: FakeLock[];
let request: ReturnType<typeof vi.fn>;
let page: EventTarget & { visibilityState: string };

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));
const changeVisibility = (state: 'visible' | 'hidden') => {
  page.visibilityState = state;
  page.dispatchEvent(new Event('visibilitychange'));
};

beforeEach(() => {
  locks = [];
  request = vi.fn(async () => {
    const lock = new FakeLock();
    locks.push(lock);
    return lock;
  });
  page = Object.assign(new EventTarget(), { visibilityState: 'visible' });
  vi.stubGlobal('document', page);
  vi.stubGlobal('navigator', { wakeLock: { request } });
});

afterEach(() => vi.unstubAllGlobals());

describe('keepScreenOn', () => {
  it('asks for a screen lock right away, and only once', async () => {
    keepScreenOn();
    await flush();
    expect(request).toHaveBeenCalledTimes(1);
    expect(request).toHaveBeenCalledWith('screen');

    changeVisibility('visible'); // already holding it, so nothing more is asked
    await flush();
    expect(request).toHaveBeenCalledTimes(1);
  });

  it('does nothing, and does not fail, in a browser without wake lock', async () => {
    vi.stubGlobal('navigator', {});
    const stop = keepScreenOn();
    await flush();
    expect(() => stop()).not.toThrow();
  });

  it('lets go of the lock when stopped, and stops listening', async () => {
    const stop = keepScreenOn();
    await flush();
    stop();
    await flush();
    expect(locks[0].released).toBe(true);

    changeVisibility('visible');
    await flush();
    expect(request).toHaveBeenCalledTimes(1);
  });

  it('asks again when the page comes back, after the browser took the lock', async () => {
    keepScreenOn();
    await flush();

    changeVisibility('hidden');
    await locks[0].release(); // the browser releases it when the page is hidden
    await flush();
    expect(request).toHaveBeenCalledTimes(1);

    changeVisibility('visible');
    await flush();
    expect(request).toHaveBeenCalledTimes(2);
  });

  it('does not ask while the page is hidden', async () => {
    page.visibilityState = 'hidden';
    keepScreenOn();
    await flush();
    expect(request).not.toHaveBeenCalled();

    changeVisibility('visible');
    await flush();
    expect(request).toHaveBeenCalledTimes(1);
  });

  it('does not end up with two locks when the page changes while a request is pending', async () => {
    let finish: (lock: FakeLock) => void = () => {};
    request.mockImplementationOnce(() => new Promise<FakeLock>((resolve) => (finish = resolve)));

    keepScreenOn();
    changeVisibility('visible'); // the first request has not been answered yet
    await flush();
    expect(request).toHaveBeenCalledTimes(1);

    finish(new FakeLock());
    await flush();
    expect(request).toHaveBeenCalledTimes(1);
  });

  it('lets go of a lock that arrives after it was stopped', async () => {
    let finish: (lock: FakeLock) => void = () => {};
    request.mockImplementationOnce(() => new Promise<FakeLock>((resolve) => (finish = resolve)));

    const stop = keepScreenOn();
    stop();
    const late = new FakeLock();
    finish(late);
    await flush();
    expect(late.released).toBe(true);
  });

  it('carries on when the browser refuses, and tries again later', async () => {
    request.mockRejectedValueOnce(new Error('refused, for example battery saver'));
    keepScreenOn();
    await flush();
    expect(request).toHaveBeenCalledTimes(1);

    changeVisibility('visible');
    await flush();
    expect(request).toHaveBeenCalledTimes(2);
  });
});