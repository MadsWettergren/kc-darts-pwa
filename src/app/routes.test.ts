import { describe, it, expect } from 'vitest';
import { parseRoute } from './routes';

describe('parseRoute', () => {
  it.each(['', '#', '#/', '/'])('gives the menu for %j', (hash) => {
    expect(parseRoute(hash)).toEqual({ name: 'menu' });
  });

  it('finds the players and leaderboard screens', () => {
    expect(parseRoute('#/players')).toEqual({ name: 'players' });
    expect(parseRoute('#/leaderboard')).toEqual({ name: 'leaderboard' });
    expect(parseRoute('#/settings')).toEqual({ name: 'settings' });
  });

  it('ignores a trailing slash', () => {
    expect(parseRoute('#/players/')).toEqual({ name: 'players' });
  });

  it('finds the select screen and a game for every playable mode', () => {
    for (const mode of ['501', '301', 'mickeyMouse', 'bermuda'] as const) {
      expect(parseRoute(`#/select/${mode}`)).toEqual({ name: 'select', mode });
      expect(parseRoute(`#/game/${mode}`)).toEqual({ name: 'game', mode });
    }
  });

  it.each([
    '#/game',
    '#/game/401',
    '#/game/501/extra',
    '#/game/mickey',
    '#/select',
    '#/select/401',
    '#/select/golf',
    '#/nonsense',
    '#/players/extra',
  ])('falls back to the menu for %j', (hash) => {
    expect(parseRoute(hash)).toEqual({ name: 'menu' });
  });
});