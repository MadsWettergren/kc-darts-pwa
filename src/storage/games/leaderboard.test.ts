import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import * as cricket from '../../engines/cricket';
import { createGame, reduce, type StartScore, type X01State } from '../../engines/x01';
import type { Game } from '../../domain/games';
import { loadCurrentGame, saveCurrentGame } from './currentGame';
import { db, type LeaderboardMode, type LeaderboardRecord } from '../db';
import { getLeaderboard, rankRows, recordFinishedGame } from './leaderboard';
import * as bermuda from '../../engines/bermuda';
import { buildGameRecord } from './gameRecord';

const PLAYERS = [
  { id: 'a', name: 'Anna' },
  { id: 'b', name: 'Ben' },
];

const x01Game = (state: X01State): Game => ({ kind: 'x01', state });
const cricketGame = (state: cricket.CricketState): Game => ({ kind: 'cricket', state });

// Lets the given player win the current round, and confirms the win.
function winRound(state: X01State, winnerId: string): X01State {
  let s = state;
  while (s.players[s.activeIndex].id !== winnerId) s = reduce(s, { type: 'confirm' });
  while (s.status === 'playing') {
    const points = s.players[s.activeIndex].points;
    s = reduce(s, { type: 'tap', value: Math.min(20, points) });
  }
  return reduce(s, { type: 'confirmWin' });
}

// Plays a whole X01 game, given who wins each round in turn.
function playGame(
  startScore: StartScore,
  firstTo: number,
  roundWinners: string[],
  players = PLAYERS,
): X01State {
  return roundWinners.reduce(
    (s, id) => winRound(s, id),
    createGame({ startScore, firstTo, players }),
  );
}

// Anna closes all nine targets and wins a First to 1 game.
function finishedCricketGame(): cricket.CricketState {
  let s = cricket.createGame({ firstTo: 1, players: PLAYERS });
  for (const target of cricket.TARGETS) {
    for (let i = 0; i < 3; i++) s = cricket.reduce(s, { type: 'tap', target });
  }
  return cricket.reduce(s, { type: 'confirmWin' });
}

const bermudaGame = (state: bermuda.BermudaState): Game => ({ kind: 'bermuda', state });

// Anna ends the last stage ahead of Ben, and the game is won and confirmed.
function finishedBermudaGame(): bermuda.BermudaState {
  let s = bermuda.createGame({ firstTo: 1, players: PLAYERS });
  s = {
    ...s,
    stageIndex: 14,
    players: s.players.map((p) => ({ ...p, points: p.id === 'a' ? 100 : 80 })),
  };
  s = bermuda.reduce(s, { type: 'confirm' });
  s = bermuda.reduce(s, { type: 'confirm' });
  return bermuda.reduce(s, { type: 'confirmWin' });
}

// Anna and Ben tie on the last stage. Anna already had a round win, so she takes the game.
function tiedBermudaGame(): bermuda.BermudaState {
  let s = bermuda.createGame({ firstTo: 2, players: PLAYERS });
  s = {
    ...s,
    stageIndex: 14,
    players: s.players.map((p) => ({ ...p, points: 100, wins: p.id === 'a' ? 1 : 0 })),
  };
  s = bermuda.reduce(s, { type: 'tap' });
  s = bermuda.reduce(s, { type: 'confirm' });
  s = bermuda.reduce(s, { type: 'tap' });
  s = bermuda.reduce(s, { type: 'confirm' });
  return bermuda.reduce(s, { type: 'confirmWin' });
}

const row = (
  mode: LeaderboardMode,
  playerId: string,
  playerName: string,
  wins: number,
  legs: number,
): LeaderboardRecord => ({ key: `${mode}:${playerId}`, mode, playerId, playerName, wins, legs });

beforeEach(async () => {
  await db.leaderboard.clear();
  await db.currentGame.clear();
  await db.games.clear();
});

describe('recordFinishedGame', () => {
  it('refuses a game that is not finished', async () => {
    const unfinished = createGame({ startScore: 301, firstTo: 2, players: PLAYERS });
    await expect(recordFinishedGame(x01Game(unfinished))).rejects.toThrow();
    const unfinishedCricket = cricket.createGame({ firstTo: 2, players: PLAYERS });
    await expect(recordFinishedGame(cricketGame(unfinishedCricket))).rejects.toThrow();
    expect(await db.leaderboard.count()).toBe(0);
  });

  it('gives the winner a game win, and everyone their round wins', async () => {
    const game = playGame(301, 2, ['b', 'a', 'a']);
    expect(game.status).toBe('finished');
    await recordFinishedGame(x01Game(game));

    expect(await db.leaderboard.get('301:a')).toMatchObject({ wins: 1, legs: 2 });
    expect(await db.leaderboard.get('301:b')).toMatchObject({ wins: 0, legs: 1 });
  });

  it('adds up over several games', async () => {
    await recordFinishedGame(x01Game(playGame(301, 2, ['a', 'a'])));
    await recordFinishedGame(x01Game(playGame(301, 2, ['a', 'a'])));
    expect(await db.leaderboard.get('301:a')).toMatchObject({ wins: 2, legs: 4 });
  });

  it('keeps 301 and 501 apart', async () => {
    await recordFinishedGame(x01Game(playGame(301, 1, ['a'])));
    await recordFinishedGame(x01Game(playGame(501, 1, ['b'])));

    expect((await getLeaderboard('301')).map((r) => r.playerName)).toEqual(['Anna']);
    expect((await getLeaderboard('501')).map((r) => r.playerName)).toEqual(['Ben']);
  });

  it('records a Mickey Mouse game under its own mode', async () => {
    const game = finishedCricketGame();
    expect(game.status).toBe('finished');
    await recordFinishedGame(cricketGame(game));

    expect(await db.leaderboard.get('mickeyMouse:a')).toMatchObject({ wins: 1, legs: 1 });
    expect(await db.leaderboard.get('mickeyMouse:b')).toMatchObject({ wins: 0, legs: 0 });
    expect((await getLeaderboard('mickeyMouse')).map((r) => r.playerName)).toEqual(['Anna']);
    expect(await getLeaderboard('501')).toEqual([]);
    expect(await getLeaderboard('301')).toEqual([]);
  });

    it('records a Bermuda game under its own mode', async () => {
    const game = finishedBermudaGame();
    expect(game.status).toBe('finished');
    await recordFinishedGame(bermudaGame(game));

    expect(await db.leaderboard.get('bermuda:a')).toMatchObject({ wins: 1, legs: 1 });
    expect(await db.leaderboard.get('bermuda:b')).toMatchObject({ wins: 0, legs: 0 });
    expect((await getLeaderboard('bermuda')).map((r) => r.playerName)).toEqual(['Anna']);
    expect(await getLeaderboard('mickeyMouse')).toEqual([]);
  });

  it('gives a Bermuda game win to the player with the most round wins when a tie decided it', async () => {
    const game = tiedBermudaGame();
    expect(game.status).toBe('finished');
    await recordFinishedGame(bermudaGame(game));

    // Both won the last round, but only Anna won the game. Rounds: Anna 2, Ben 1.
    expect(await db.leaderboard.get('bermuda:a')).toMatchObject({ wins: 1, legs: 2 });
    expect(await db.leaderboard.get('bermuda:b')).toMatchObject({ wins: 0, legs: 1 });
  });

  it('follows a renamed player', async () => {
    await recordFinishedGame(x01Game(playGame(301, 1, ['a'])));
    const renamed = [{ id: 'a', name: 'Annika' }, PLAYERS[1]];
    await recordFinishedGame(x01Game(playGame(301, 1, ['a'], renamed)));
    expect((await db.leaderboard.get('301:a'))?.playerName).toBe('Annika');
  });

  it('removes the saved game in the same step', async () => {
    await saveCurrentGame(x01Game(createGame({ startScore: 301, firstTo: 1, players: PLAYERS })));
    expect(await loadCurrentGame()).not.toBeNull();

    await recordFinishedGame(x01Game(playGame(301, 1, ['a'])));
    expect(await loadCurrentGame()).toBeNull();
  });
});

describe('getLeaderboard', () => {
  it('lists only players with a win, best first, one mode at a time', async () => {
    await db.leaderboard.bulkPut([
      row('301', 'a', 'Anna', 3, 6),
      row('301', 'b', 'Ben', 1, 2),
      row('301', 'c', 'Clara', 0, 5),
      row('501', 'd', 'David', 9, 18),
    ]);
    const rows = await getLeaderboard('301');
    expect(rows.map((r) => r.playerName)).toEqual(['Anna', 'Ben']);
    expect(rows.map((r) => r.rank)).toEqual([1, 2]);
  });

  it('is empty when nobody has won', async () => {
    expect(await getLeaderboard('bermuda')).toEqual([]);
  });
});

describe('rankRows', () => {
  it('gives players equal on games and rounds the same rank', () => {
    const ranked = rankRows([
      row('301', 'a', 'Anna', 3, 5),
      row('301', 'b', 'Ben', 3, 5),
      row('301', 'c', 'Clara', 2, 9),
      row('301', 'd', 'David', 1, 1),
    ]);
    expect(ranked.map((r) => r.rank)).toEqual([1, 1, 3, 4]);
  });

  it('breaks a tie on games with round wins, then with the name in Danish order', () => {
    const ranked = rankRows([
      row('301', 'a', 'Øjvind', 2, 4),
      row('301', 'b', 'Zoe', 2, 4),
      row('301', 'c', 'Æble', 2, 4),
      row('301', 'd', 'Anna', 2, 6),
    ]);
    expect(ranked.map((r) => r.playerName)).toEqual(['Anna', 'Zoe', 'Æble', 'Øjvind']);
    expect(ranked.map((r) => r.rank)).toEqual([1, 2, 2, 2]);
  });

  it('leaves out players without a game win', () => {
    expect(rankRows([row('301', 'a', 'Anna', 0, 3)])).toEqual([]);
  });

  it('does not change the rows it is given', () => {
    const rows = [row('301', 'a', 'Anna', 1, 1), row('301', 'b', 'Ben', 2, 2)];
    const before = structuredClone(rows);
    rankRows(rows);
    expect(rows).toEqual(before);
  });
});

describe('the record of a finished game', () => {
  it('is written together with the leaderboard', async () => {
    const before = Date.now();
    const game = playGame(301, 2, ['b', 'a', 'a']);
    await recordFinishedGame(x01Game(game));

    const records = await db.games.toArray();
    expect(records).toHaveLength(1);
    const record = records[0];
    expect(record).toMatchObject({ mode: '301', firstTo: 2, winnerId: 'a' });
    expect(record.finishedAt).toBeGreaterThanOrEqual(before);
    expect(record.finishedAt).toBeLessThanOrEqual(Date.now());
    expect(record.players.map((p) => [p.id, p.name, p.wins])).toEqual([
      ['a', 'Anna', 2],
      ['b', 'Ben', 1],
    ]);
  });

  it('holds the darts, points and turns of an X01 game', async () => {
    const game = playGame(301, 2, ['b', 'a', 'a']);
    await recordFinishedGame(x01Game(game));

    const record = (await db.games.toArray())[0];
    expect(record.players.map((p) => p.stats)).toEqual(game.players.map((p) => p.stats));
    expect(record.players.every((p) => (p.stats?.darts ?? 0) > 0)).toBe(true);
  });

  it('has no statistics for Mickey Mouse and Bermuda', async () => {
    await recordFinishedGame(cricketGame(finishedCricketGame()));
    await recordFinishedGame(bermudaGame(finishedBermudaGame()));

    const mickey = await db.games.where('mode').equals('mickeyMouse').first();
    const bermudaRecord = await db.games.where('mode').equals('bermuda').first();
    expect(mickey?.winnerId).toBe('a');
    expect(mickey?.players.every((p) => p.stats === undefined)).toBe(true);
    expect(bermudaRecord?.players.every((p) => p.stats === undefined)).toBe(true);
  });

  it('names the winner of the game by round wins when a Bermuda tie decided the last round', async () => {
    await recordFinishedGame(bermudaGame(tiedBermudaGame()));
    const record = await db.games.where('mode').equals('bermuda').first();
    expect(record?.winnerId).toBe('a');
    expect(record?.players.map((p) => p.wins)).toEqual([2, 1]);
  });

  it('adds one record for every game, each with its own id', async () => {
    await recordFinishedGame(x01Game(playGame(301, 1, ['a'])));
    await recordFinishedGame(x01Game(playGame(301, 1, ['a'])));
    const records = await db.games.toArray();
    expect(records).toHaveLength(2);
    expect(records[0].id).not.toBe(records[1].id);
  });

  it('is not written for a game that is not finished, and nothing else is either', async () => {
    const unfinished = createGame({ startScore: 301, firstTo: 2, players: PLAYERS });
    await expect(recordFinishedGame(x01Game(unfinished))).rejects.toThrow();
    expect(await db.games.count()).toBe(0);
    expect(await db.leaderboard.count()).toBe(0);
  });
});

describe('buildGameRecord', () => {
  it('refuses a game that is not finished', () => {
    const unfinished = createGame({ startScore: 301, firstTo: 2, players: PLAYERS });
    expect(() => buildGameRecord(x01Game(unfinished), 'g', 1)).toThrow();
  });

  it('takes the id and the finish time it is given', () => {
    const record = buildGameRecord(x01Game(playGame(501, 1, ['b'])), 'my-id', 1234);
    expect(record).toMatchObject({ id: 'my-id', finishedAt: 1234, mode: '501', winnerId: 'b' });
  });

  it('does not share data with the game it came from', () => {
    const game = playGame(301, 1, ['a']);
    const record = buildGameRecord(x01Game(game), 'g', 1);
    const darts = game.players[0].stats.darts;

    record.players[0].stats!.darts = 999;
    record.players[0].name = 'Changed';
    expect(game.players[0].stats.darts).toBe(darts);
    expect(game.players[0].name).toBe('Anna');
  });
});