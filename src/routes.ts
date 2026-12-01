export type Mode = 301 | 501;

export type Route =
  | { name: 'menu' }
  | { name: 'players' }
  | { name: 'leaderboard' }
  | { name: 'select'; mode: Mode }
  | { name: 'game'; mode: Mode };

// Turns a location.hash such as "#/players" into a route.
// Anything unknown falls back to the menu, so a bad link never shows a blank page.
export function parseRoute(hash: string): Route {
  const parts = hash.replace(/^#\/?/, '').split('/').filter(Boolean);
  const [first, second] = parts;
  const mode: Mode | null = second === '301' || second === '501' ? (Number(second) as Mode) : null;

  if (parts.length === 1 && first === 'players') return { name: 'players' };
  if (parts.length === 1 && first === 'leaderboard') return { name: 'leaderboard' };
  if (parts.length === 2 && mode && first === 'select') return { name: 'select', mode };
  if (parts.length === 2 && mode && first === 'game') return { name: 'game', mode };
  return { name: 'menu' };
}