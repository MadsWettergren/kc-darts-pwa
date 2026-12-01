import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { createGame, reduce, type X01State } from '../engines/x01';
import { db } from './db';
import { SAVE_VERSION, clearCurrentGame, loadCurrentGame, saveCurrentGame } from './currentGame';

const PLAYERS = [
  { id: 'a', name: 'Anna' },
  { id: 'b', name: 'Ben' },
];

const tap = (value: number) => ({ type: 'tap', value }) as const;
const confirm = { type: 'confirm' } as const;
const undo = { type: 'undo' } as const;

function midGame(): X01State {
  let s = createGame({ startScore: 501, firstTo: 2, players: PLAYERS });
  s = reduce(s, tap(20));
  s = reduce(s, tap(5));
  s = reduce(s, confirm);
  return reduce(s, tap(19));
}

beforeEach(async () => {
  await db.currentGame.clear();
});

describe('current game storage', () => {
  it('has nothing saved at first', async () => {
    expect(await loadCurrentGame()).toBeNull();
  });

  it('restores exactly what was saved', async () => {
    const game = midGame();
    await saveCurrentGame(game);
    expect(await loadCurrentGame()).toEqual(game);
  });

  it('restores a game that keeps working, including Undo across the restore', async () => {
    const game = midGame();
    await saveCurrentGame(game);
    const restored = (await loadCurrentGame()) as X01State;
    expect(reduce(restored, undo)).toEqual(reduce(game, undo));
    expect(reduce(restored, tap(1))).toEqual(reduce(game, tap(1)));
  });

  it('restores a round win that is still waiting for confirmation', async () => {
    let game = createGame({ startScore: 301, firstTo: 2, players: PLAYERS });
    for (let i = 0; i < 15; i++) game = reduce(game, tap(20));
    game = reduce(game, tap(1));
    expect(game.status).toBe('roundWon');

    await saveCurrentGame(game);
    const restored = await loadCurrentGame();
    expect(restored?.status).toBe('roundWon');
    expect(restored?.winnerId).toBe('a');
  });

  it('keeps only one game: a new save replaces the old one', async () => {
    const fresh = createGame({ startScore: 301, firstTo: 3, players: PLAYERS });
    await saveCurrentGame(midGame());
    await saveCurrentGame(fresh);
    expect(await loadCurrentGame()).toEqual(fresh);
    expect(await db.currentGame.count()).toBe(1);
  });

  it('forgets the game when it is cleared, and clearing nothing is fine', async () => {
    await saveCurrentGame(midGame());
    await clearCurrentGame();
    expect(await loadCurrentGame()).toBeNull();
    await expect(clearCurrentGame()).resolves.toBeUndefined();
  });

  it('does not change the state it is given', async () => {
    const game = midGame();
    const before = structuredClone(game);
    await saveCurrentGame(game);
    expect(game).toEqual(before);
  });

  describe('discards a save it cannot trust', () => {
    const put = (state: unknown, version = SAVE_VERSION) =>
      db.currentGame.put({ id: 'current', version, savedAt: 0, state: state as never });

    it('from another save version', async () => {
      await put(midGame(), SAVE_VERSION + 1);
      expect(await loadCurrentGame()).toBeNull();
    });

    it('that is not a game at all', async () => {
      await put({ foo: 1 });
      expect(await loadCurrentGame()).toBeNull();
    });

    it('whose active player does not exist', async () => {
      await put({ ...midGame(), activeIndex: 7 });
      expect(await loadCurrentGame()).toBeNull();
    });

    it('that is already finished', async () => {
      await put({ ...midGame(), status: 'finished' });
      expect(await loadCurrentGame()).toBeNull();
    });
  });
});