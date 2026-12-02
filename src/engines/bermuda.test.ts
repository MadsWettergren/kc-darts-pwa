import { describe, it, expect } from 'vitest';
import { STAGES, createGame, reduce, type Action, type BermudaState } from './bermuda';
import { gameWinnerId } from './bermuda';

const PLAYERS = [
  { id: 'a', name: 'Anna' },
  { id: 'b', name: 'Ben' },
];
const THREE = [...PLAYERS, { id: 'c', name: 'Clara' }];

function newGame(overrides: Partial<Parameters<typeof createGame>[0]> = {}): BermudaState {
  return createGame({ firstTo: 2, players: PLAYERS, ...overrides });
}

// A tap is one dart. Only the stages with a 1-20 grid (Double, Treble, Outer, Inner) need
// the number that was picked; on the other stages the number is not used.
const tap = (number?: number): Action =>
  number === undefined ? { type: 'tap' } : { type: 'tap', number };
const confirm: Action = { type: 'confirm' };
const undo: Action = { type: 'undo' };
const confirmWin: Action = { type: 'confirmWin' };

function run(state: BermudaState, ...actions: Action[]): BermudaState {
  return actions.reduce((s, a) => reduce(s, a), state);
}

const total = (state: BermudaState, id: string) => state.players.find((p) => p.id === id)!.points;
const winsOf = (state: BermudaState, id: string) => state.players.find((p) => p.id === id)!.wins;

// Moves a game straight to a stage, at the start of that stage, with the given totals.
// The turn log stays empty, so this is only for setting up a situation, not for Undo tests.
function atStage(
  index: number,
  totals: Record<string, number> = {},
  game: BermudaState = newGame(),
): BermudaState {
  return {
    ...game,
    stageIndex: index,
    players: game.players.map((p) => ({ ...p, points: totals[p.id] ?? p.points })),
  };
}

const lastStage = (totals: Record<string, number>, game?: BermudaState) =>
  atStage(14, totals, game);

function withWins(game: BermudaState, wins: Record<string, number>): BermudaState {
  return { ...game, players: game.players.map((p) => ({ ...p, wins: wins[p.id] ?? p.wins })) };
}

// Everybody takes an empty turn, so the stage moves on. Totals of 0 stay 0.
const finishStage = (state: BermudaState) => state.players.reduce((s) => reduce(s, confirm), state);

// [index in STAGES, the number it is worth]
const NUMBER_STAGES: [number, number][] = [
  [0, 11],
  [1, 12],
  [3, 13],
  [4, 14],
  [6, 15],
  [7, 16],
  [9, 17],
  [10, 18],
  [12, 19],
  [13, 20],
];

// [index in STAGES, name, multiplier on the picked number]
const GRID_STAGES: [number, string, number][] = [
  [2, 'double', 2],
  [5, 'outer', 1],
  [8, 'treble', 3],
  [11, 'inner', 1],
];

const BULL = 14;

describe('createGame', () => {
  it('has fifteen stages in a fixed order', () => {
    expect([...STAGES]).toEqual([
      '11', '12', 'double', '13', '14', 'outer', '15', '16', 'treble', '17', '18', 'inner', '19', '20', 'bull',
    ]);
  });

  it('starts every player with no points and no wins, on the first stage', () => {
    const state = newGame();
    expect(state.players.map((p) => p.points)).toEqual([0, 0]);
    expect(state.players.map((p) => p.wins)).toEqual([0, 0]);
    expect(state.stageIndex).toBe(0);
    expect(state.pending).toBe(0);
  });

  it('starts with the first player active and status playing', () => {
    const state = newGame();
    expect(state.activeIndex).toBe(0);
    expect(state.startIndex).toBe(0);
    expect(state.status).toBe('playing');
    expect(state.winnerIds).toEqual([]);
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
});

describe('tapping a number stage', () => {
  it.each(NUMBER_STAGES)('stage %i is worth %i per tap', (index, value) => {
    expect(reduce(atStage(index), tap()).pending).toBe(value);
  });

  it('adds the taps up in a pending score, so a treble 11 is three taps', () => {
    const state = run(newGame(), tap(), tap(), tap());
    expect(state.pending).toBe(33);
  });

  it('does not use a number given on a number stage', () => {
    expect(reduce(newGame(), tap(7)).pending).toBe(11);
  });

  it('leaves the total alone until the turn is confirmed', () => {
    const state = run(newGame(), tap(), tap());
    expect(total(state, 'a')).toBe(0);
    expect(state.pending).toBe(22);
  });

  it('has no limit on taps in a turn', () => {
    const state = run(newGame(), ...Array(10).fill(tap()));
    expect(state.pending).toBe(110);
  });

  it('does not end the turn by itself', () => {
    const state = run(newGame(), tap(), tap(), tap(), tap());
    expect(state.activeIndex).toBe(0);
    expect(state.stageIndex).toBe(0);
  });
});

describe('tapping a stage with a 1-20 grid', () => {
  it.each(GRID_STAGES)('stage %i (%s) multiplies the picked number by %i', (index, _name, mult) => {
    for (const n of [1, 7, 20]) {
      expect(reduce(atStage(index), tap(n)).pending).toBe(n * mult);
    }
  });

  it.each(GRID_STAGES)('stage %i (%s) needs a number from 1 to 20', (index) => {
    const state = atStage(index);
    for (const n of [undefined, 0, 21, 25, -3, 1.5, NaN]) {
      expect(reduce(state, tap(n))).toBe(state);
    }
  });

  it('adds the taps up', () => {
    const state = run(atStage(2), tap(5), tap(10)); // Double: 10 + 20
    expect(state.pending).toBe(30);
  });
});

describe('tapping Bull', () => {
  it('is worth 25 per tap, and two taps make a bullseye', () => {
    expect(reduce(atStage(BULL), tap()).pending).toBe(25);
    expect(run(atStage(BULL), tap(), tap()).pending).toBe(50);
  });
});

describe('confirm', () => {
  it('adds the pending score to the total and passes the turn', () => {
    const state = run(newGame(), tap(), tap(), confirm);
    expect(total(state, 'a')).toBe(22);
    expect(state.pending).toBe(0);
    expect(state.activeIndex).toBe(1);
    expect(total(state, 'b')).toBe(0);
  });

  it('adds on top of the total the player already has', () => {
    const state = run(atStage(0, { a: 30 }), tap(), confirm);
    expect(total(state, 'a')).toBe(41);
  });

  it('does not halve a player who scored', () => {
    expect(total(run(atStage(0, { a: 40 }), tap(), confirm), 'a')).toBe(51);
  });

  it.each([
    [25, 12],
    [1, 0],
    [0, 0],
    [40, 20],
    [7, 3],
  ])('halves a total of %i to %i when no darts were scored, rounding down', (before, after) => {
    expect(total(run(atStage(0, { a: before }), confirm), 'a')).toBe(after);
  });

  it('only changes the total of the player whose turn it was', () => {
    const state = run(atStage(0, { a: 10, b: 10 }), tap(), confirm);
    expect(total(state, 'b')).toBe(10);
  });

  it('keeps the stage until every player has had their turn', () => {
    const afterAnna = run(newGame(), confirm);
    expect(afterAnna.stageIndex).toBe(0);
    expect(afterAnna.activeIndex).toBe(1);
    const afterBoth = run(afterAnna, confirm);
    expect(afterBoth.stageIndex).toBe(1);
    expect(afterBoth.activeIndex).toBe(0);
  });

  it('goes through every player from the starting player, and then moves to the next stage', () => {
    const game = { ...newGame({ players: THREE }), startIndex: 1, activeIndex: 1 };
    const s1 = reduce(game, confirm);
    expect([s1.activeIndex, s1.stageIndex]).toEqual([2, 0]);
    const s2 = reduce(s1, confirm);
    expect([s2.activeIndex, s2.stageIndex]).toEqual([0, 0]);
    const s3 = reduce(s2, confirm);
    expect([s3.activeIndex, s3.stageIndex]).toEqual([1, 1]);
  });
});

describe('undo', () => {
  it('takes back one tap at a time', () => {
    const start = newGame();
    const two = run(start, tap(), tap());
    expect(reduce(two, undo).pending).toBe(11);
    expect(run(two, undo, undo)).toEqual(start);
  });

  it('takes back a Bekræft, and the turn comes back with its taps pending again', () => {
    const before = run(newGame(), tap(), tap());
    expect(run(before, confirm, undo)).toEqual(before);
  });

  it('restores a total that was halved', () => {
    const start = atStage(0, { a: 25 });
    expect(total(run(start, confirm), 'a')).toBe(12);
    expect(run(start, confirm, undo)).toEqual(start);
  });

  it('steps back across the end of a stage', () => {
    const afterAnna = run(newGame(), confirm);
    const afterBoth = run(afterAnna, confirm);
    expect(afterBoth.stageIndex).toBe(1);
    expect(reduce(afterBoth, undo)).toEqual(afterAnna);
  });

  it('steps back tap by tap and turn by turn, to the start', () => {
    const start = newGame();
    const s = run(start, tap(), confirm, tap(), tap());

    const s1 = reduce(s, undo); // Ben's second tap
    expect(s1.pending).toBe(11);
    expect(s1.activeIndex).toBe(1);

    const s2 = reduce(s1, undo); // Ben's first tap
    expect(s2.pending).toBe(0);

    const s3 = reduce(s2, undo); // Anna's Bekræft
    expect(s3.activeIndex).toBe(0);
    expect(s3.pending).toBe(11);
    expect(total(s3, 'a')).toBe(0);

    expect(reduce(s3, undo)).toEqual(start); // Anna's tap
  });

  it('does nothing when there is nothing to undo', () => {
    const state = newGame();
    expect(reduce(state, undo)).toBe(state);
  });
});

describe('purity', () => {
  it('never changes the state it is given', () => {
    const state = run(newGame(), tap(), tap(), confirm, tap());
    const before = structuredClone(state);
    reduce(state, tap());
    reduce(state, confirm);
    reduce(state, undo);
    expect(state).toEqual(before);
  });
});

describe('the end of a game round', () => {
  it('comes when the last player confirms the last stage, and not before', () => {
    let s = run(lastStage({ a: 100, b: 80 }), tap(), tap(), confirm); // Anna +50
    expect(s.status).toBe('playing');
    expect(s.activeIndex).toBe(1);

    s = run(s, tap(), confirm); // Ben +25
    expect(s.status).toBe('roundWon');
    expect(total(s, 'a')).toBe(150);
    expect(total(s, 'b')).toBe(105);
    expect(s.stageIndex).toBe(14);
  });

  it('is won by the highest total, whoever played last', () => {
    const s = run(lastStage({ a: 10, b: 100 }), confirm, tap(), confirm);
    expect(total(s, 'a')).toBe(5);
    expect(total(s, 'b')).toBe(125);
    expect(s.winnerIds).toEqual(['b']);
  });

  it('halves a player who scores nothing on the last stage too', () => {
    const s = run(lastStage({ a: 100, b: 80 }), confirm, confirm);
    expect(total(s, 'a')).toBe(50);
    expect(total(s, 'b')).toBe(40);
    expect(s.winnerIds).toEqual(['a']);
  });

  it('gives a tie to every tied leader, in turn order', () => {
    const s = run(lastStage({ a: 100, b: 100 }), tap(), confirm, tap(), confirm);
    expect(total(s, 'a')).toBe(125);
    expect(total(s, 'b')).toBe(125);
    expect(s.status).toBe('roundWon');
    expect(s.winnerIds).toEqual(['a', 'b']);
  });

  it('ignores taps and Bekræft while the win waits for confirmation', () => {
    const won = run(lastStage({ a: 100, b: 80 }), confirm, confirm);
    expect(won.status).toBe('roundWon');
    expect(reduce(won, tap())).toBe(won);
    expect(reduce(won, confirm)).toBe(won);
  });

  it('is cancelled by Undo, which takes back the last Bekræft', () => {
    const before = run(lastStage({ a: 100, b: 80 }), tap(), tap(), confirm, tap());
    const won = reduce(before, confirm);
    expect(won.status).toBe('roundWon');
    expect(reduce(won, undo)).toEqual(before);
  });
});

describe('confirming a win', () => {
  it('counts the win only when it is confirmed', () => {
    const won = run(lastStage({ a: 100, b: 80 }), confirm, confirm);
    expect(winsOf(won, 'a')).toBe(0);
    expect(winsOf(reduce(won, confirmWin), 'a')).toBe(1);
  });

  it('gives every tied leader a win', () => {
    const tied = run(lastStage({ a: 100, b: 100 }), tap(), confirm, tap(), confirm);
    const next = reduce(tied, confirmWin);
    expect(winsOf(next, 'a')).toBe(1);
    expect(winsOf(next, 'b')).toBe(1);
  });

  it('starts a new round with everything back to the beginning', () => {
    const next = reduce(run(lastStage({ a: 100, b: 80 }), confirm, confirm), confirmWin);
    expect(next.status).toBe('playing');
    expect(next.winnerIds).toEqual([]);
    expect(next.stageIndex).toBe(0);
    expect(next.pending).toBe(0);
    expect(next.players.map((p) => p.points)).toEqual([0, 0]);
  });

  it('cannot undo into the previous round', () => {
    const next = reduce(run(lastStage({ a: 100, b: 80 }), confirm, confirm), confirmWin);
    expect(reduce(next, undo)).toBe(next);
  });

  it('moves the starting player on by one every round, whoever won', () => {
    const totals = { a: 30, b: 20, c: 10 };
    const game = newGame({ players: THREE, firstTo: 10 });

    const r1 = reduce(finishStage(atStage(14, totals, game)), confirmWin);
    expect([r1.startIndex, r1.activeIndex]).toEqual([1, 1]);

    // Ben starts, so the order is Ben, Clara, Anna.
    const r2 = reduce(finishStage(atStage(14, totals, r1)), confirmWin);
    expect([r2.startIndex, r2.activeIndex]).toEqual([2, 2]);

    const r3 = reduce(finishStage(atStage(14, totals, r2)), confirmWin);
    expect([r3.startIndex, r3.activeIndex]).toEqual([0, 0]);
  });

  it('is ignored when there is no win to confirm', () => {
    const state = newGame();
    expect(reduce(state, confirmWin)).toBe(state);
  });
});

describe('winning the game', () => {
  it('is a round win until a player reaches First to N', () => {
    const won = run(lastStage({ a: 100, b: 80 }), confirm, confirm);
    expect(won.status).toBe('roundWon');
  });

  it('is a game win on the round that takes the leader to N', () => {
    const game = withWins(newGame({ firstTo: 2 }), { a: 1 });
    const won = run(lastStage({ a: 100, b: 80 }, game), confirm, confirm);
    expect(won.status).toBe('gameWon');
    expect(won.winnerIds).toEqual(['a']);
    expect(winsOf(won, 'a')).toBe(1); // counted when confirmed
  });

  it('finishes the game when the game win is confirmed', () => {
    const game = newGame({ firstTo: 1 });
    const won = run(lastStage({ a: 100, b: 80 }, game), confirm, confirm);
    expect(won.status).toBe('gameWon');
    const done = reduce(won, confirmWin);
    expect(done.status).toBe('finished');
    expect(winsOf(done, 'a')).toBe(1);
  });

  it('also cancels a game win with Undo', () => {
    const game = newGame({ firstTo: 1 });
    const before = run(lastStage({ a: 100, b: 80 }, game), tap(), tap(), confirm, tap());
    const won = reduce(before, confirm);
    expect(won.status).toBe('gameWon');
    expect(reduce(won, undo)).toEqual(before);
  });

  it('needs one player alone in front: players who reach N together play another round', () => {
    const game = newGame({ firstTo: 1 });
    const tied = run(lastStage({ a: 100, b: 100 }, game), tap(), confirm, tap(), confirm);
    expect(tied.status).toBe('roundWon');
    expect(tied.winnerIds).toEqual(['a', 'b']);

    const next = reduce(tied, confirmWin);
    expect(next.status).toBe('playing');
    expect([winsOf(next, 'a'), winsOf(next, 'b')]).toEqual([1, 1]);

    // The next round decides it, and Anna wins it. Ben starts this round, so he plays first.
    const final = run(lastStage({ a: 100, b: 80 }, next), confirm, confirm);
    expect(final.status).toBe('gameWon');
    expect(final.winnerIds).toEqual(['a']);
    const done = reduce(final, confirmWin);
    expect(done.status).toBe('finished');
    expect([winsOf(done, 'a'), winsOf(done, 'b')]).toEqual([2, 1]);
  });

  it('ignores every action once the game is finished', () => {
    const game = newGame({ firstTo: 1 });
    const done = reduce(run(lastStage({ a: 100, b: 80 }, game), confirm, confirm), confirmWin);
    expect(done.status).toBe('finished');
    for (const action of [tap(), confirm, undo, confirmWin]) {
      expect(reduce(done, action)).toBe(done);
    }
  });
});
describe('gameWinnerId', () => {
  it('is null while the game is being played, and while a round win waits', () => {
    expect(gameWinnerId(newGame())).toBeNull();
    const won = run(lastStage({ a: 100, b: 80 }), confirm, confirm);
    expect(won.status).toBe('roundWon');
    expect(gameWinnerId(won)).toBeNull();
  });

  it('names the winner before and after the game win is confirmed', () => {
    const game = newGame({ firstTo: 1 });
    const won = run(lastStage({ a: 100, b: 80 }, game), confirm, confirm);
    expect(gameWinnerId(won)).toBe('a');
    expect(gameWinnerId(reduce(won, confirmWin))).toBe('a');
  });

  it('names the player with the most round wins when a tie decides the last round', () => {
    const game = withWins(newGame({ firstTo: 2 }), { a: 1 });
    const tied = run(lastStage({ a: 100, b: 100 }, game), tap(), confirm, tap(), confirm);
    expect(tied.status).toBe('gameWon');
    expect(tied.winnerIds).toEqual(['a', 'b']); // both win the round
    expect(gameWinnerId(tied)).toBe('a'); // but Anna has two round wins, Ben one
    expect(gameWinnerId(reduce(tied, confirmWin))).toBe('a');
  });
});