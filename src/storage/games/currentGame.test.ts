import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import * as bermuda from '../../engines/bermuda';
import * as cricket from '../../engines/cricket';
import * as x01 from '../../engines/x01';
import type { Game } from '../../domain/games';
import { SAVE_VERSION, clearCurrentGame, loadCurrentGame, saveCurrentGame } from './currentGame';
import { db } from '../db';

const PLAYERS = [
  { id: 'a', name: 'Anna' },
  { id: 'b', name: 'Ben' },
];

const undo = { type: 'undo' } as const;

const x01Game = (state: x01.X01State): Game => ({ kind: 'x01', state });
const cricketGame = (state: cricket.CricketState): Game => ({ kind: 'cricket', state });
const bermudaGame = (state: bermuda.BermudaState): Game => ({ kind: 'bermuda', state });

function x01MidGame(): x01.X01State {
  let s = x01.createGame({ startScore: 501, firstTo: 2, players: PLAYERS });
  s = x01.reduce(s, { type: 'tap', value: 20 });
  s = x01.reduce(s, { type: 'tap', value: 5 });
  s = x01.reduce(s, { type: 'confirm' });
  return x01.reduce(s, { type: 'tap', value: 19 });
}

function cricketMidGame(): cricket.CricketState {
  let s = cricket.createGame({ firstTo: 2, players: PLAYERS });
  // Four taps on 20: three close it, the fourth scores.
  for (let i = 0; i < 4; i++) s = cricket.reduce(s, { type: 'tap', target: '20' });
  s = cricket.reduce(s, { type: 'confirm' });
  return cricket.reduce(s, { type: 'tap', target: 'bull' });
}

function bermudaMidGame(): bermuda.BermudaState {
  let s = bermuda.createGame({ firstTo: 2, players: PLAYERS });
  s = bermuda.reduce(s, { type: 'tap' });
  s = bermuda.reduce(s, { type: 'tap' });
  s = bermuda.reduce(s, { type: 'confirm' });
  return bermuda.reduce(s, { type: 'tap' });
}

beforeEach(async () => {
  await db.currentGame.clear();
});

describe('current game storage', () => {
  it('has nothing saved at first', async () => {
    expect(await loadCurrentGame()).toBeNull();
  });

  it.each([
    { name: 'X01', game: x01Game(x01MidGame()) },
    { name: 'Mickey Mouse', game: cricketGame(cricketMidGame()) },
    { name: 'Bermuda', game: bermudaGame(bermudaMidGame()) },
  ])('restores a $name game exactly as saved', async ({ game }) => {
    await saveCurrentGame(game);
    expect(await loadCurrentGame()).toEqual(game);
  });

  it('restores an X01 game that keeps working, including Undo across the restore', async () => {
    const game = x01MidGame();
    await saveCurrentGame(x01Game(game));
    const restored = await loadCurrentGame();
    if (restored?.kind !== 'x01') throw new Error('expected an X01 game');
    expect(x01.reduce(restored.state, undo)).toEqual(x01.reduce(game, undo));
    expect(x01.reduce(restored.state, { type: 'tap', value: 1 })).toEqual(
      x01.reduce(game, { type: 'tap', value: 1 }),
    );
  });

  it('restores a Mickey Mouse game that keeps working, including Undo across the restore', async () => {
    const game = cricketMidGame();
    await saveCurrentGame(cricketGame(game));
    const restored = await loadCurrentGame();
    if (restored?.kind !== 'cricket') throw new Error('expected a Mickey Mouse game');
    expect(cricket.reduce(restored.state, undo)).toEqual(cricket.reduce(game, undo));
    expect(cricket.reduce(restored.state, { type: 'tap', target: 'bull' })).toEqual(
      cricket.reduce(game, { type: 'tap', target: 'bull' }),
    );
  });

  it('restores a Bermuda game that keeps working, including Undo across the restore', async () => {
    const game = bermudaMidGame();
    await saveCurrentGame(bermudaGame(game));
    const restored = await loadCurrentGame();
    if (restored?.kind !== 'bermuda') throw new Error('expected a Bermuda game');
    expect(restored.state.pending).toBe(11);
    expect(bermuda.reduce(restored.state, undo)).toEqual(bermuda.reduce(game, undo));
    expect(bermuda.reduce(restored.state, { type: 'confirm' })).toEqual(
      bermuda.reduce(game, { type: 'confirm' }),
    );
  });

  it('restores a round win that is still waiting for confirmation', async () => {
    let game = x01.createGame({ startScore: 301, firstTo: 2, players: PLAYERS });
    for (let i = 0; i < 15; i++) game = x01.reduce(game, { type: 'tap', value: 20 });
    game = x01.reduce(game, { type: 'tap', value: 1 });
    expect(game.status).toBe('roundWon');

    await saveCurrentGame(x01Game(game));
    const restored = await loadCurrentGame();
    expect(restored?.state.status).toBe('roundWon');
  });

  it('restores a Bermuda round win with a tie, so both winners are still named', async () => {
    let s = bermuda.createGame({ firstTo: 5, players: PLAYERS });
    s = { ...s, stageIndex: 14, players: s.players.map((p) => ({ ...p, points: 100 })) };
    s = bermuda.reduce(s, { type: 'tap' });
    s = bermuda.reduce(s, { type: 'confirm' });
    s = bermuda.reduce(s, { type: 'tap' });
    s = bermuda.reduce(s, { type: 'confirm' });
    expect(s.status).toBe('roundWon');

    await saveCurrentGame(bermudaGame(s));
    const restored = await loadCurrentGame();
    if (restored?.kind !== 'bermuda') throw new Error('expected a Bermuda game');
    expect(restored.state.winnerIds).toEqual(['a', 'b']);
  });

  it('keeps only one game: a new save replaces the old one, even of another kind', async () => {
    const fresh = bermudaGame(bermuda.createGame({ firstTo: 3, players: PLAYERS }));
    await saveCurrentGame(x01Game(x01MidGame()));
    await saveCurrentGame(fresh);
    expect(await loadCurrentGame()).toEqual(fresh);
    expect(await db.currentGame.count()).toBe(1);
  });

  it('forgets the game when it is cleared, and clearing nothing is fine', async () => {
    await saveCurrentGame(x01Game(x01MidGame()));
    await clearCurrentGame();
    expect(await loadCurrentGame()).toBeNull();
    await expect(clearCurrentGame()).resolves.toBeUndefined();
  });

  it('does not change the game it is given', async () => {
    const game = bermudaGame(bermudaMidGame());
    const before = structuredClone(game);
    await saveCurrentGame(game);
    expect(game).toEqual(before);
  });

  it('keeps the statistics an X01 game has built up over its earlier rounds', async () => {
    const state = x01MidGame();
    const stats = { turns: 4, darts: 9, points: 120, bestTurn: 60 };
    const game = x01Game({ ...state, players: state.players.map((p) => ({ ...p, stats })) });
    await saveCurrentGame(game);
    expect(await loadCurrentGame()).toEqual(game);
  });

  describe('discards a save it cannot trust', () => {
    const put = (game: unknown, version = SAVE_VERSION) =>
      db.currentGame.put({ id: 'current', version, savedAt: 0, game: game as never });

    it('from another save version', async () => {
      await put(x01Game(x01MidGame()), SAVE_VERSION + 1);
      expect(await loadCurrentGame()).toBeNull();
    });

    it('in the old format, a bare X01 state without a game field', async () => {
      await db.currentGame.put({
        id: 'current',
        version: 1,
        savedAt: 0,
        state: x01MidGame(),
      } as never);
      expect(await loadCurrentGame()).toBeNull();
    });

    it('that is not a game at all', async () => {
      await put({ foo: 1 });
      expect(await loadCurrentGame()).toBeNull();
    });

    it('of a kind that does not exist', async () => {
      await put({ kind: 'golf', state: x01MidGame() });
      expect(await loadCurrentGame()).toBeNull();
    });

    it('whose state does not match its kind', async () => {
      await put({ kind: 'cricket', state: x01MidGame() });
      await expect(loadCurrentGame()).resolves.toBeNull();
      await put({ kind: 'bermuda', state: x01MidGame() });
      await expect(loadCurrentGame()).resolves.toBeNull();
      await put({ kind: 'x01', state: bermudaMidGame() });
      await expect(loadCurrentGame()).resolves.toBeNull();
    });

    it('X01 whose active player does not exist', async () => {
      await put({ kind: 'x01', state: { ...x01MidGame(), activeIndex: 7 } });
      expect(await loadCurrentGame()).toBeNull();
    });

    it('X01 with a start score that does not exist', async () => {
      await put({ kind: 'x01', state: { ...x01MidGame(), startScore: 401 } });
      expect(await loadCurrentGame()).toBeNull();
    });

    it('Mickey Mouse with a target missing', async () => {
      const state = cricketMidGame();
      const players = state.players.map((p) => ({ ...p, marks: { ...p.marks, '20': undefined } }));
      await put({ kind: 'cricket', state: { ...state, players } });
      expect(await loadCurrentGame()).toBeNull();
    });

    it('Mickey Mouse with more than three marks on a target', async () => {
      const state = cricketMidGame();
      const players = state.players.map((p) => ({ ...p, marks: { ...p.marks, '19': 4 } }));
      await put({ kind: 'cricket', state: { ...state, players } });
      expect(await loadCurrentGame()).toBeNull();
    });

    it('Bermuda on a stage that does not exist', async () => {
      await put({ kind: 'bermuda', state: { ...bermudaMidGame(), stageIndex: 15 } });
      expect(await loadCurrentGame()).toBeNull();
      await put({ kind: 'bermuda', state: { ...bermudaMidGame(), stageIndex: -1 } });
      expect(await loadCurrentGame()).toBeNull();
    });

    it('Bermuda with a pending score that is not a whole number, or is negative', async () => {
      await put({ kind: 'bermuda', state: { ...bermudaMidGame(), pending: 1.5 } });
      expect(await loadCurrentGame()).toBeNull();
      await put({ kind: 'bermuda', state: { ...bermudaMidGame(), pending: -5 } });
      expect(await loadCurrentGame()).toBeNull();
    });

    it('Bermuda whose winners are not a list of ids', async () => {
      await put({ kind: 'bermuda', state: { ...bermudaMidGame(), winnerIds: 'a' } });
      expect(await loadCurrentGame()).toBeNull();
      await put({ kind: 'bermuda', state: { ...bermudaMidGame(), winnerIds: [1] } });
      expect(await loadCurrentGame()).toBeNull();
    });

    it('that is already finished', async () => {
      await put({ kind: 'x01', state: { ...x01MidGame(), status: 'finished' } });
      expect(await loadCurrentGame()).toBeNull();
      await put({ kind: 'cricket', state: { ...cricketMidGame(), status: 'finished' } });
      expect(await loadCurrentGame()).toBeNull();
      await put({ kind: 'bermuda', state: { ...bermudaMidGame(), status: 'finished' } });
      expect(await loadCurrentGame()).toBeNull();
    });

        it('where a player has no stats, as in a save from before statistics', async () => {
      const state = x01MidGame();
      const players = state.players.map(({ stats: _stats, ...rest }) => rest);
      await put({ kind: 'x01', state: { ...state, players } });
      expect(await loadCurrentGame()).toBeNull();
    });

    it('X01 where the stats are negative, fractions or text', async () => {
      for (const bad of [-1, 1.5, '3']) {
        const state = x01MidGame();
        const players = state.players.map((p) => ({ ...p, stats: { ...p.stats, darts: bad } }));
        await put({ kind: 'x01', state: { ...state, players } });
        expect(await loadCurrentGame()).toBeNull();
      }
    });
  });
});
