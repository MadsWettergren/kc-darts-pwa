import { registerSW } from 'virtual:pwa-register';

// Whether a new version is waiting, and whether the app is now ready to work offline.
let needRefresh = $state(false);
let offlineReady = $state(false);
let updateSW: ((reload?: boolean) => Promise<void>) | undefined;

export const pwa = {
  get needRefresh() {
    return needRefresh;
  },
  get offlineReady() {
    return offlineReady;
  },
};

// Called once when the app starts. A game is saved after every move, so an update that
// reloads the page loses nothing.
export function initPwa() {
  updateSW = registerSW({
    onNeedRefresh() {
      needRefresh = true;
    },
    onOfflineReady() {
      offlineReady = true;
    },
  });
}

export function applyUpdate() {
  void updateSW?.(true);
}

export function dismissPwa() {
  needRefresh = false;
  offlineReady = false;
}