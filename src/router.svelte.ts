import { parseRoute, type Route } from './routes';

let route = $state<Route>(parseRoute(location.hash));

// The browser's Back button and the Android back gesture change the hash too,
// so listening here keeps the screen in step with them.
window.addEventListener('hashchange', () => {
  route = parseRoute(location.hash);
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