import { describe, expect, it } from 'vitest';
import {
  firstGameAt,
  headToHead,
  knownPlayers,
  mostActivePlayerId,
  mostCommonOpponentId,
  playerStats,
} from './statistics';
import type { GameRecord, LeaderboardMode } from '../storage/db';

type Stats = NonNullable<GameRecord['players'][number]['stats']>;
type P = { id: string; wins: number; name?: string; stats?: Stats };

const x = (turns: number, darts: number, points: number, bestTurn: number): Stats => ({
  turns,
  darts,
  points,
  bestTurn,
});

function game(id: string, mode: LeaderboardMode, finishedAt: number, winnerId: string, players: P[]): GameRecord {
  return {
    id,
    mode,
    finishedAt,
    firstTo: 2,
    winnerId,
    players: players.map((p) => ({
      id: p.id,
      name: p.name ?? p.id,
      wins: p.wins,
      ...(p.stats ? { stats: p.stats } : {}),
    })),
  };
}

// Anna (a), Ben (b) and Clara (c).
const GAMES: GameRecord[] = [
  game('g1', '501', 1000, 'a', [
    { id: 'a', wins: 2, stats: x(6, 36, 900, 140) },
    { id: 'b', wins: 1, stats: x(5, 30, 600, 100) },
  ]),
  game('g2', '501', 2000, 'b', [
    { id: 'a', wins: 0, stats: x(3, 18, 300, 81) },
    { id: 'b', wins: 2, stats: x(4, 24, 501, 180) },
  ]),
  game('g3', '301', 3000, 'a', [
    { id: 'a', wins: 2, stats: x(4, 24, 400, 100) },
    { id: 'b', wins: 1, stats: x(3, 18, 200, 60) },
  ]),
  game('g4', 'mickeyMouse', 4000, 'c', [
    { id: 'a', wins: 1 },
    { id: 'b', wins: 0 },
    { id: 'c', wins: 2 },
  ]),
  game('g5', 'bermuda', 5000, 'a', [
    { id: 'a', wins: 2 },
    { id: 'c', wins: 1 },
  ]),
];

describe('playerStats', () => {
  it('is all zeros, with no averages, for a player who has not played', () => {
    expect(playerStats(GAMES, 'nobody', 'all')).toEqual({
      gamesPlayed: 0,
      gamesWon: 0,
      winRate: null,
      roundWins: 0,
      x01Games: 0,
      turns: 0,
      darts: 0,
      points: 0,
      threeDartAverage: null,
      pointsPerTurn: null,
      bestTurn: 0,
    });
  });

  it('is all zeros when there are no games at all', () => {
    expect(playerStats([], 'a', 'all').gamesPlayed).toBe(0);
    expect(playerStats([], 'a', 'all').winRate).toBeNull();
  });

  it('counts games played, games won, win rate and round wins over every mode', () => {
    const a = playerStats(GAMES, 'a', 'all');
    expect(a.gamesPlayed).toBe(5);
    expect(a.gamesWon).toBe(3);
    expect(a.winRate).toBeCloseTo(0.6);
    expect(a.roundWins).toBe(7);

    const b = playerStats(GAMES, 'b', 'all');
    expect([b.gamesPlayed, b.gamesWon, b.roundWins]).toEqual([4, 1, 4]);
    expect(b.winRate).toBeCloseTo(0.25);

    const c = playerStats(GAMES, 'c', 'all');
    expect([c.gamesPlayed, c.gamesWon, c.roundWins]).toEqual([2, 1, 3]);
    expect(c.winRate).toBeCloseTo(0.5);
  });

  it('counts only the games of the chosen mode', () => {
    const a501 = playerStats(GAMES, 'a', '501');
    expect([a501.gamesPlayed, a501.gamesWon, a501.roundWins]).toEqual([2, 1, 2]);
    expect(a501.winRate).toBeCloseTo(0.5);

    expect(playerStats(GAMES, 'a', '301').gamesPlayed).toBe(1);
    expect(playerStats(GAMES, 'a', 'mickeyMouse').gamesWon).toBe(0);
    expect(playerStats(GAMES, 'a', 'bermuda').gamesWon).toBe(1);
    expect(playerStats(GAMES, 'b', 'bermuda').gamesPlayed).toBe(0);
  });

  it('gives a win rate of 0, not nothing, for a player who played and never won', () => {
    expect(playerStats(GAMES, 'a', 'mickeyMouse').winRate).toBe(0);
  });

  it('adds up darts, points and turns, and finds the 3-dart average and points per turn', () => {
    const a = playerStats(GAMES, 'a', 'all');
    expect(a.x01Games).toBe(3);
    expect([a.turns, a.darts, a.points]).toEqual([13, 78, 1600]);
    expect(a.threeDartAverage).toBeCloseTo((1600 / 78) * 3);
    expect(a.pointsPerTurn).toBeCloseTo(1600 / 13);

    const a501 = playerStats(GAMES, 'a', '501');
    expect([a501.turns, a501.darts, a501.points]).toEqual([9, 54, 1200]);
    expect(a501.threeDartAverage).toBeCloseTo((1200 / 54) * 3);
  });

  it('finds the best single turn of any game', () => {
    expect(playerStats(GAMES, 'a', 'all').bestTurn).toBe(140);
    expect(playerStats(GAMES, 'a', '301').bestTurn).toBe(100);
    expect(playerStats(GAMES, 'b', 'all').bestTurn).toBe(180);
  });

  it('has no averages for Mickey Mouse and Bermuda, which record no darts', () => {
    for (const mode of ['mickeyMouse', 'bermuda'] as const) {
      const s = playerStats(GAMES, 'a', mode);
      expect([s.x01Games, s.darts, s.turns, s.points, s.bestTurn]).toEqual([0, 0, 0, 0, 0]);
      expect(s.threeDartAverage).toBeNull();
      expect(s.pointsPerTurn).toBeNull();
    }
  });

  it('has no 3-dart average when no darts were recorded, and no points per turn without turns', () => {
    const empty = [game('z', '501', 1, 'a', [{ id: 'a', wins: 1, stats: x(0, 0, 0, 0) }, { id: 'b', wins: 0 }])];
    const s = playerStats(empty, 'a', '501');
    expect(s.threeDartAverage).toBeNull();
    expect(s.pointsPerTurn).toBeNull();
    expect(s.gamesPlayed).toBe(1);
  });

  it('does not change the records it is given', () => {
    const before = structuredClone(GAMES);
    playerStats(GAMES, 'a', 'all');
    expect(GAMES).toEqual(before);
  });
});

describe('headToHead', () => {
  it('counts the games two players both took part in, and who won each', () => {
    expect(headToHead(GAMES, 'a', 'b', 'all')).toEqual({
      games: 4,
      winsA: 2,
      winsB: 1,
      others: 1, // Clara won the Mickey Mouse game
      roundWinsA: 5,
      roundWinsB: 4,
    });
  });

  it('only counts games where both played', () => {
    expect(headToHead(GAMES, 'a', 'c', 'all')).toEqual({
      games: 2,
      winsA: 1,
      winsB: 1,
      others: 0,
      roundWinsA: 3,
      roundWinsB: 3,
    });
    expect(headToHead(GAMES, 'b', 'c', 'all').games).toBe(1);
  });

  it('is the same the other way round, with the sides swapped', () => {
    const ab = headToHead(GAMES, 'a', 'b', 'all');
    const ba = headToHead(GAMES, 'b', 'a', 'all');
    expect(ba).toEqual({
      games: ab.games,
      winsA: ab.winsB,
      winsB: ab.winsA,
      others: ab.others,
      roundWinsA: ab.roundWinsB,
      roundWinsB: ab.roundWinsA,
    });
  });

  it('counts only the games of the chosen mode', () => {
    expect(headToHead(GAMES, 'a', 'b', '501')).toEqual({
      games: 2,
      winsA: 1,
      winsB: 1,
      others: 0,
      roundWinsA: 2,
      roundWinsB: 3,
    });
    expect(headToHead(GAMES, 'a', 'b', 'mickeyMouse').others).toBe(1);
  });

  it('is all zeros when the two never played together in that mode', () => {
    const none = { games: 0, winsA: 0, winsB: 0, others: 0, roundWinsA: 0, roundWinsB: 0 };
    expect(headToHead(GAMES, 'a', 'b', 'bermuda')).toEqual(none);
    expect(headToHead(GAMES, 'a', 'nobody', 'all')).toEqual(none);
    expect(headToHead([], 'a', 'b', 'all')).toEqual(none);
  });

  it('means nothing for a player against themselves, so it is all zeros', () => {
    expect(headToHead(GAMES, 'a', 'a', 'all')).toEqual({
      games: 0,
      winsA: 0,
      winsB: 0,
      others: 0,
      roundWinsA: 0,
      roundWinsB: 0,
    });
  });

  it('adds up to the number of games: every game is a win for one, a win for the other, or neither', () => {
    const h = headToHead(GAMES, 'a', 'b', 'all');
    expect(h.winsA + h.winsB + h.others).toBe(h.games);
  });
});

describe('knownPlayers', () => {
  it('lists everyone who has played, once, with how many games', () => {
    expect(knownPlayers(GAMES, 'all')).toEqual([
      { id: 'a', name: 'a', games: 5 },
      { id: 'b', name: 'b', games: 4 },
      { id: 'c', name: 'c', games: 2 },
    ]);
  });

  it('lists only those who played in the chosen mode', () => {
    expect(knownPlayers(GAMES, 'bermuda').map((p) => p.id)).toEqual(['a', 'c']);
    expect(knownPlayers(GAMES, '301').map((p) => p.id)).toEqual(['a', 'b']);
  });

  it('is empty without games', () => {
    expect(knownPlayers([], 'all')).toEqual([]);
  });

  it('uses the name from the most recent game, so a rename shows', () => {
    const renamed = [
      game('old', '501', 1000, 'p', [{ id: 'p', wins: 1, name: 'Anna' }, { id: 'q', wins: 0, name: 'Ben' }]),
      game('new', '501', 2000, 'p', [{ id: 'p', wins: 1, name: 'Annika' }, { id: 'q', wins: 0, name: 'Ben' }]),
    ];
    expect(knownPlayers(renamed, 'all').find((p) => p.id === 'p')?.name).toBe('Annika');
    // The order of the records does not matter.
    expect(knownPlayers([...renamed].reverse(), 'all').find((p) => p.id === 'p')?.name).toBe('Annika');
  });

  it('still lists a player who has since been deleted, under their last name', () => {
    const games = [game('g', '501', 1000, 'p', [{ id: 'p', wins: 1, name: 'Gone' }, { id: 'q', wins: 0, name: 'Here' }])];
    expect(knownPlayers(games, 'all').map((p) => p.name)).toContain('Gone');
  });

  it('sorts by name in Danish order', () => {
    const games = [
      game('g', '501', 1000, 'a', [
        { id: '1', wins: 1, name: 'Ågot' },
        { id: '2', wins: 0, name: 'Zoe' },
        { id: '3', wins: 0, name: 'Anna' },
        { id: '4', wins: 0, name: 'Øjvind' },
        { id: '5', wins: 0, name: 'Æble' },
      ]),
    ];
    expect(knownPlayers(games, 'all').map((p) => p.name)).toEqual(['Anna', 'Zoe', 'Æble', 'Øjvind', 'Ågot']);
  });
});

describe('firstGameAt', () => {
  it('is null without games', () => {
    expect(firstGameAt([])).toBeNull();
  });

  it('is the time of the earliest game, in whatever order they come', () => {
    expect(firstGameAt(GAMES)).toBe(1000);
    expect(firstGameAt([...GAMES].reverse())).toBe(1000);
  });
});

describe('mostActivePlayerId', () => {
  it('is the player with the most games', () => {
    expect(mostActivePlayerId(GAMES, 'all')).toBe('a');
  });

  it('looks only at the chosen mode', () => {
    expect(mostActivePlayerId(GAMES, 'bermuda')).toBe('a');
    expect(mostActivePlayerId(GAMES, '301')).toBe('a');
  });

  it('lets the first name in Danish order win a tie', () => {
    // Anna, Ben and Clara have one Mickey Mouse game each.
    expect(mostActivePlayerId(GAMES, 'mickeyMouse')).toBe('a');
  });

  it('is null without games', () => {
    expect(mostActivePlayerId([], 'all')).toBeNull();
  });
});

describe('mostCommonOpponentId', () => {
  it('is the player they have played most games with', () => {
    expect(mostCommonOpponentId(GAMES, 'a', 'all')).toBe('b'); // 4 games, against 2 with Clara
    expect(mostCommonOpponentId(GAMES, 'c', 'all')).toBe('a'); // 2 games, against 1 with Ben
  });

  it('looks only at the chosen mode', () => {
    expect(mostCommonOpponentId(GAMES, 'a', 'bermuda')).toBe('c');
  });

  it('lets the first name win a tie', () => {
    // In the Mickey Mouse game, Anna played Ben and Clara once each.
    expect(mostCommonOpponentId(GAMES, 'a', 'mickeyMouse')).toBe('b');
  });

  it('is null when the player has not played, or had no opponent in that mode', () => {
    expect(mostCommonOpponentId(GAMES, 'nobody', 'all')).toBeNull();
    expect(mostCommonOpponentId(GAMES, 'b', 'bermuda')).toBeNull();
    expect(mostCommonOpponentId([], 'a', 'all')).toBeNull();
  });
});