import { describe, it, expect } from 'vitest';
import { createGame, reduce, type Action, type X01State } from './x01';

const PLAYERS = [
  { id: 'a', name: 'Anna' },
  { id: 'b', name: 'Ben' },
];
const THREE = [...PLAYERS, { id: 'c', name: 'Clara' }];

function newGame(overrides: Partial<Parameters<typeof createGame>[0]> = {}): X01State {
  return createGame({ startScore: 501, firstTo: 2, players: PLAYERS, ...overrides });
}

const tap = (value: number): Action => ({ type: 'tap', value });
const confirm: Action = { type: 'confirm' };
const undo: Action = { type: 'undo' };
const confirmWin: Action = { type: 'confirmWin' };

function run(state: X01State, ...actions: Action[]): X01State {
  return actions.reduce((s, a) => reduce(s, a), state);
}

// Taps the active player down to `target` points, without confirming the turn.
function bringActiveTo(state: X01State, target: number): X01State {
  let next = state;
  let remaining = next.players[next.activeIndex].points - target;
  while (remaining >= 20) {
    next = reduce(next, tap(20));
    remaining -= 20;
  }
  if (remaining > 0) next = reduce(next, tap(remaining));
  return next;
}

const winRound = (state: X01State) => bringActiveTo(state, 0);

describe('createGame', () => {
  it.each([301, 501] as const)('gives every player the start score %i', (startScore) => {
    const state = newGame({ startScore });
    expect(state.players.map((p) => p.points)).toEqual([startScore, startScore]);
  });

  it('starts with the first player active, no wins and status playing', () => {
    const state = newGame();
    expect(state.activeIndex).toBe(0);
    expect(state.startIndex).toBe(0);
    expect(state.status).toBe('playing');
    expect(state.winnerId).toBeNull();
    expect(state.players.map((p) => p.wins)).toEqual([0, 0]);
  });

  it('keeps the turn order it was given', () => {
    expect(newGame({ players: THREE }).players.map((p) => p.name)).toEqual(['Anna', 'Ben', 'Clara']);
  });

  it('needs at least 2 players and allows at most 8', () => {
    expect(() => newGame({ players: [PLAYERS[0]] })).toThrow();
    const eight = Array.from({ length: 8 }, (_, i) => ({ id: `p${i}`, name: `P${i}` }));
    expect(() => newGame({ players: eight })).not.toThrow();
    expect(() => newGame({ players: [...eight, { id: 'p8', name: 'P8' }] })).toThrow();
  });

  it('rejects duplicate player ids', () => {
    expect(() => newGame({ players: [PLAYERS[0], PLAYERS[0]] })).toThrow();
  });

  it('allows First to from 1 to 10 only', () => {
    expect(() => newGame({ firstTo: 1 })).not.toThrow();
    expect(() => newGame({ firstTo: 10 })).not.toThrow();
    expect(() => newGame({ firstTo: 0 })).toThrow();
    expect(() => newGame({ firstTo: 11 })).toThrow();
    expect(() => newGame({ firstTo: 2.5 })).toThrow();
  });

  it('only allows 301 and 501', () => {
    expect(() => newGame({ startScore: 401 as never })).toThrow();
  });
});

describe('tap', () => {
  const boardValues = [...Array.from({ length: 20 }, (_, i) => i + 1), 25];

  it.each(boardValues)('subtracts %i from the active player', (value) => {
    const state = reduce(newGame(), tap(value));
    expect(state.players[0].points).toBe(501 - value);
  });

  it('leaves the other players alone', () => {
    const state = reduce(newGame(), tap(20));
    expect(state.players[1].points).toBe(501);
  });

  it.each([0, 21, 24, 26, -5, 1.5])('ignores %s, which is not on the pad', (value) => {
    const state = newGame();
    expect(reduce(state, tap(value))).toBe(state);
  });

  it('does not end the turn by itself, however many darts are thrown', () => {
    const state = run(newGame(), tap(1), tap(1), tap(1), tap(1));
    expect(state.activeIndex).toBe(0);
    expect(state.players[0].points).toBe(497);
  });

  describe('going below 0 (bust)', () => {
    it('ignores the tap and returns the very same state', () => {
      const state = bringActiveTo(newGame({ startScore: 301 }), 10);
      expect(reduce(state, tap(20))).toBe(state);
    });

    it('lets the player carry on after the ignored tap', () => {
      const state = bringActiveTo(newGame({ startScore: 301 }), 10);
      const next = run(state, tap(20), tap(5));
      expect(next.players[0].points).toBe(5);
      expect(next.activeIndex).toBe(0);
    });
  });

  describe('reaching exactly 0', () => {
    it('ends the round with the player as winner', () => {
      const state = reduce(bringActiveTo(newGame(), 20), tap(20));
      expect(state.players[0].points).toBe(0);
      expect(state.status).toBe('roundWon');
      expect(state.winnerId).toBe('a');
    });

    it('needs no double to finish', () => {
      const state = reduce(bringActiveTo(newGame(), 7), tap(7));
      expect(state.status).toBe('roundWon');
    });

    it('ignores taps and Confirm while the win waits for confirmation', () => {
      const won = winRound(newGame());
      expect(reduce(won, tap(1))).toBe(won);
      expect(reduce(won, confirm)).toBe(won);
    });
  });
});

describe('confirm', () => {
  it('passes the turn to the next player without changing points', () => {
    const state = run(newGame(), tap(20), confirm);
    expect(state.activeIndex).toBe(1);
    expect(state.players.map((p) => p.points)).toEqual([481, 501]);
  });

  it('wraps from the last player back to the first', () => {
    expect(run(newGame(), confirm, confirm).activeIndex).toBe(0);
    expect(run(newGame({ players: THREE }), confirm, confirm, confirm).activeIndex).toBe(0);
  });

  it('counts as a zero-score turn when no darts were thrown', () => {
    const state = run(newGame(), confirm);
    expect(state.activeIndex).toBe(1);
    expect(state.players.map((p) => p.points)).toEqual([501, 501]);
  });
});

describe('undo', () => {
  it('takes back the last dart', () => {
    const start = newGame();
    expect(run(start, tap(20), undo)).toEqual(start);
  });

  it('hands the turn back after a Confirm, without changing points', () => {
    const start = run(newGame(), tap(20));
    expect(run(start, confirm, undo)).toEqual(start);
  });

  it('steps back dart by dart, across turns, to the start', () => {
    const start = newGame();
    const afterBen = run(start, tap(20), confirm, tap(5));
    const s1 = reduce(afterBen, undo);
    expect(s1.players[1].points).toBe(501);
    expect(s1.activeIndex).toBe(1);
    const s2 = reduce(s1, undo);
    expect(s2.activeIndex).toBe(0);
    expect(s2.players[0].points).toBe(481);
    const s3 = reduce(s2, undo);
    expect(s3).toEqual(start);
  });

  it('does nothing when there is nothing to undo', () => {
    const state = newGame();
    expect(reduce(state, undo)).toBe(state);
  });

  it('is the Cancel button on the round won dialog', () => {
    const won = winRound(newGame());
    const back = reduce(won, undo);
    expect(back.status).toBe('playing');
    expect(back.winnerId).toBeNull();
    expect(back.players[0].points).toBe(1);
    expect(back.players[0].wins).toBe(0);
    expect(back.activeIndex).toBe(0);
  });

  it('lets the player throw again after cancelling a win', () => {
    const back = reduce(winRound(newGame()), undo);
    expect(reduce(back, tap(1)).status).toBe('roundWon');
  });

  it('also cancels a game win', () => {
    const won = winRound(newGame({ firstTo: 1 }));
    expect(won.status).toBe('gameWon');
    expect(reduce(won, undo).status).toBe('playing');
  });
});

describe('purity', () => {
  it('never changes the state it is given', () => {
    const state = run(newGame(), tap(20), confirm);
    const before = structuredClone(state);
    reduce(state, tap(5));
    reduce(state, confirm);
    reduce(state, undo);
    expect(state).toEqual(before);
  });
});

describe('confirming a win', () => {
  it('counts the win only when it is confirmed', () => {
    const won = winRound(newGame());
    expect(won.players[0].wins).toBe(0);
    expect(reduce(won, confirmWin).players[0].wins).toBe(1);
  });

  it('starts a new round with everyone back on the start score', () => {
    const next = reduce(winRound(newGame({ startScore: 301 })), confirmWin);
    expect(next.status).toBe('playing');
    expect(next.winnerId).toBeNull();
    expect(next.players.map((p) => p.points)).toEqual([301, 301]);
  });

  it('cannot undo into the previous round', () => {
    const next = reduce(winRound(newGame()), confirmWin);
    expect(reduce(next, undo)).toBe(next);
  });

  it('moves the starting player on by one, whoever won', () => {
    const g = newGame({ players: THREE, firstTo: 3 });
    // Anna starts, Clara wins: Ben starts the next round.
    const clara = reduce(winRound(run(g, confirm, confirm)), confirmWin);
    expect(clara.players[2].wins).toBe(1);
    expect(clara.startIndex).toBe(1);
    expect(clara.activeIndex).toBe(1);
    // Ben starts and wins: Clara starts the round after.
    const ben = reduce(winRound(clara), confirmWin);
    expect(ben.startIndex).toBe(2);
    expect(ben.activeIndex).toBe(2);
  });

  it('wraps the starting player back to the first', () => {
    const g = newGame({ firstTo: 3 });
    const r1 = reduce(winRound(g), confirmWin);
    const r2 = reduce(winRound(r1), confirmWin);
    expect(r2.startIndex).toBe(0);
    expect(r2.activeIndex).toBe(0);
  });

  it('is ignored when there is no win to confirm', () => {
    const state = newGame();
    expect(reduce(state, confirmWin)).toBe(state);
  });
});

describe('winning the game', () => {
  it('is a round win until a player reaches First to N', () => {
    const g = newGame({ firstTo: 2 });
    expect(winRound(g).status).toBe('roundWon');
  });

  it('becomes a game win on the round that reaches N', () => {
    const g = newGame({ firstTo: 2 });
    const r1 = reduce(winRound(g), confirmWin); // Anna 1 win, Ben starts
    const r2 = run(r1, confirm); // Anna is active again
    const won = winRound(r2);
    expect(won.status).toBe('gameWon');
    expect(won.winnerId).toBe('a');
    expect(won.players[0].wins).toBe(1);
  });

  it('finishes the game when the game win is confirmed', () => {
    const won = winRound(newGame({ firstTo: 1 }));
    expect(won.status).toBe('gameWon');
    const done = reduce(won, confirmWin);
    expect(done.status).toBe('finished');
    expect(done.players[0].wins).toBe(1);
  });

  it('ignores every action once the game is finished', () => {
    const done = reduce(winRound(newGame({ firstTo: 1 })), confirmWin);
    for (const action of [tap(5), confirm, undo, confirmWin]) {
      expect(reduce(done, action)).toBe(done);
    }
  });
});

describe('statistics for a finished game', () => {
  const ZERO = { turns: 0, darts: 0, points: 0, bestTurn: 0 };
  const statsOf = (state: X01State) => state.players.map((p) => p.stats);
  const taps = (value: number, times: number): Action[] =>
    Array.from({ length: times }, () => tap(value));

  it('start at zero', () => {
    expect(statsOf(newGame())).toEqual([ZERO, ZERO]);
  });

  it('are not added up until the round win is confirmed', () => {
    const midGame = run(newGame({ startScore: 301 }), tap(20), tap(20), confirm, tap(5));
    expect(statsOf(midGame)).toEqual([ZERO, ZERO]);

    const won = winRound(newGame({ startScore: 301 }));
    expect(won.status).toBe('roundWon');
    expect(statsOf(won)).toEqual([ZERO, ZERO]);
  });

  it('count the darts, points and turns of every player, including the winning turn', () => {
    // Anna: 60 in her first turn, then 241 to finish. Ben: one dart of 5.
    const played = run(
      newGame({ startScore: 301, firstTo: 1 }),
      ...taps(20, 3),
      confirm,
      tap(5),
      confirm,
      ...taps(20, 12),
      tap(1),
    );
    expect(played.status).toBe('gameWon');

    const done = reduce(played, confirmWin);
    expect(done.status).toBe('finished');
    expect(statsOf(done)).toEqual([
      { turns: 2, darts: 16, points: 301, bestTurn: 241 },
      { turns: 1, darts: 1, points: 5, bestTurn: 5 },
    ]);
  });

  it('count a turn with no darts, and the winning turn of the player who did not start', () => {
    const played = run(
      newGame({ startScore: 301, firstTo: 1 }),
      confirm, // Anna passes without a dart
      ...taps(20, 15),
      tap(1),
    );
    expect(statsOf(reduce(played, confirmWin))).toEqual([
      { turns: 1, darts: 0, points: 0, bestTurn: 0 },
      { turns: 1, darts: 16, points: 301, bestTurn: 301 },
    ]);
  });

  it('do not count a tap the engine ignored', () => {
    // Anna is on 5 after 15 darts. A tap of 20 is a bust and is ignored, then she finishes.
    const nearly = bringActiveTo(newGame({ startScore: 301, firstTo: 1 }), 5);
    const played = run(nearly, tap(20), tap(5));
    expect(statsOf(reduce(played, confirmWin))).toEqual([
      { turns: 1, darts: 16, points: 301, bestTurn: 301 },
      ZERO,
    ]);
  });

  it('do not count darts or turns that were taken back with Undo', () => {
    const game = newGame({ startScore: 301, firstTo: 1 });
    const clean = run(game, tap(20), tap(20), confirm, ...taps(20, 15), tap(1));
    const noisy = run(
      game,
      tap(7),
      undo, // a dart taken back
      tap(20),
      tap(20),
      confirm,
      undo, // a Bekræft taken back...
      confirm, // ...and pressed again
      ...taps(20, 15),
      tap(1),
    );

    const expected = [
      { turns: 1, darts: 2, points: 40, bestTurn: 40 },
      { turns: 1, darts: 16, points: 301, bestTurn: 301 },
    ];
    expect(statsOf(reduce(clean, confirmWin))).toEqual(expected);
    expect(statsOf(reduce(noisy, confirmWin))).toEqual(expected);
  });

  it('add up over the rounds of a game', () => {
    // Anna wins round 1, Ben (who starts round 2) wins round 2, and Anna wins round 3.
    // Every win is one turn of 16 darts and 301 points.
    const game = newGame({ startScore: 301, firstTo: 3 });
    const r1 = reduce(winRound(game), confirmWin);
    const r2 = reduce(winRound(r1), confirmWin);
    const r3 = reduce(winRound(r2), confirmWin);

    expect(r3.players.map((p) => p.wins)).toEqual([2, 1]);
    expect(statsOf(r3)).toEqual([
      { turns: 2, darts: 32, points: 602, bestTurn: 301 },
      { turns: 1, darts: 16, points: 301, bestTurn: 301 },
    ]);
  });
});