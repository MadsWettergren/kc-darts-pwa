// Keeps the screen on, for as long as the function it returns has not been called.
// Used while a game is on screen, so the phone does not go to sleep between throws.
//
// The browser releases the lock by itself whenever the page is hidden (you switch app,
// or lock the phone), so it is asked for again when the page becomes visible. It needs
// https (or localhost), and a browser or a battery saver can refuse. Then the screen just
// sleeps as usual, and nothing else is affected.
export function keepScreenOn(): () => void {
  if (!('wakeLock' in navigator)) return () => {};

  let lock: WakeLockSentinel | null = null;
  let asking = false;
  let wanted = true;

  async function acquire() {
    if (!wanted || lock || asking || document.visibilityState !== 'visible') return;
    asking = true;
    try {
      const sentinel = await navigator.wakeLock.request('screen');
      if (!wanted) {
        // Stopped while the request was on its way: let go at once.
        void sentinel.release();
        return;
      }
      lock = sentinel;
      sentinel.addEventListener('release', () => {
        if (lock === sentinel) lock = null;
      });
    } catch {
      // Refused: the screen sleeps as usual.
    } finally {
      asking = false;
    }
  }

  function onVisibilityChange() {
    void acquire();
  }

  document.addEventListener('visibilitychange', onVisibilityChange);
  void acquire();

  return () => {
    wanted = false;
    document.removeEventListener('visibilitychange', onVisibilityChange);
    void lock?.release();
    lock = null;
  };
}