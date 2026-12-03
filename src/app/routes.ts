import { PLAYABLE_MODES, type PlayableMode } from '../domain/games';

export type Mode = PlayableMode;

export type Route =
  | { name: 'menu' }
  | { name: 'players' }
  | { name: 'leaderboard' }
  | { name: 'settings' }
  | { name: 'select'; mode: Mode }
  | { name: 'game'; mode: Mode };

// Turns a location.hash such as "#/players" into a route.
// Anything unknown falls back to the menu, so a bad link never shows a blank page.
export function parseRoute(hash: string): Route {
  const parts = hash.replace(/^#\/?/, '').split('/').filter(Boolean);
  const [first, second] = parts;
  const mode = PLAYABLE_MODES.find((m) => m === second);

  if (parts.length === 1 && first === 'players') return { name: 'players' };
  if (parts.length === 1 && first === 'leaderboard') return { name: 'leaderboard' };
  if (parts.length === 1 && first === 'settings') return { name: 'settings' };
  if (parts.length === 2 && mode && first === 'select') return { name: 'select', mode };
  if (parts.length === 2 && mode && first === 'game') return { name: 'game', mode };
  return { name: 'menu' };
}