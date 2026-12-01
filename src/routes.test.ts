import { describe, it, expect } from 'vitest';
import { parseRoute } from './routes';

describe('parseRoute', () => {
  it.each(['', '#', '#/', '/'])('gives the menu for %j', (hash) => {
    expect(parseRoute(hash)).toEqual({ name: 'menu' });
  });

  it('finds the players and leaderboard screens', () => {
    expect(parseRoute('#/players')).toEqual({ name: 'players' });
    expect(parseRoute('#/leaderboard')).toEqual({ name: 'leaderboard' });
  });

  it('ignores a trailing slash', () => {
    expect(parseRoute('#/players/')).toEqual({ name: 'players' });
  });

  it('finds a game by mode', () => {
    expect(parseRoute('#/game/501')).toEqual({ name: 'game', mode: 501 });
    expect(parseRoute('#/game/301')).toEqual({ name: 'game', mode: 301 });
  });

  it.each(['#/game', '#/game/401', '#/game/501/extra', '#/nonsense', '#/players/extra'])(
    'falls back to the menu for %j',
    (hash) => {
      expect(parseRoute(hash)).toEqual({ name: 'menu' });
    },
  );
});