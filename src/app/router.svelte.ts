import { parseRoute, type Route } from './routes';

let route = $state<Route>(parseRoute(location.hash));

// What a screen can register to stop the user leaving by accident.
export interface LeaveGuard {
  shouldBlock: () => boolean; // true while leaving needs confirmation
  onBlocked: () => void; // show the "Leave game?" dialog
}

let guard: LeaveGuard | null = null;
let shownHash = location.hash; // the hash of the screen that is on display
let restoring = false;

export function setLeaveGuard(next: LeaveGuard | null) {
  guard = next;
}

// The browser's Back button and the Android back gesture change the hash too,
// so this is the one place that sees every navigation.
window.addEventListener('hashchange', () => {
  if (restoring) {
    restoring = false;
    return;
  }

  const next = parseRoute(location.hash);
  if (route.name === 'game' && next.name !== 'game' && guard?.shouldBlock()) {
    // Put the game's address back and ask first.
    restoring = true;
    location.hash = shownHash;
    guard.onBlocked();
    return;
  }

  shownHash = location.hash;
  route = next;
});

// A getter, because a module cannot export a variable that gets reassigned.
export const router = {
  get route() {
    return route;
  },
};

// navigate('/players') shows the Players screen and adds a history entry.
export function navigate(path: string) {
  location.hash = '#' + path;
}

// replace('/') swaps the current history entry instead, so Back does not return to it.
export function replace(path: string) {
  location.replace('#' + path);
}