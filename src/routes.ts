export type Route =
  | { name: 'menu' }
  | { name: 'players' }
  | { name: 'leaderboard' }
  | { name: 'game'; mode: 301 | 501 };

// Turns a location.hash such as "#/players" into a route.
// Anything unknown falls back to the menu, so a bad link never shows a blank page.
export function parseRoute(hash: string): Route {
  const parts = hash.replace(/^#\/?/, '').split('/').filter(Boolean);
  const [first, second] = parts;

  if (parts.length === 1 && first === 'players') return { name: 'players' };
  if (parts.length === 1 && first === 'leaderboard') return { name: 'leaderboard' };
  if (parts.length === 2 && first === 'game' && (second === '301' || second === '501')) {
    return { name: 'game', mode: Number(second) as 301 | 501 };
  }
  return { name: 'menu' };
}