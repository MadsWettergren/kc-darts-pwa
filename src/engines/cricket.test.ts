import { describe, it, expect } from 'vitest';
import {
  TARGETS,
  createGame,
  isDead,
  reduce,
  type Action,
  type CricketState,
  type Target,
} from './cricket';

const PLAYERS = [
  { id: 'a', name: 'Anna' },
  { id: 'b', name: 'Ben' },
];
const THREE = [...PLAYERS, { id: 'c', name: 'Clara' }];

function newGame(overrides: Partial<Parameters<typeof createGame>[0]> = {}): CricketState {
  return createGame({ firstTo: 2, players: PLAYERS, ...overrides });
}

// A tap on a target. The number is only used by a closed Double or Treble row.
const tap = (target: Target, number?: number): Action =>
  number === undefined ? { type: 'tap', target } : { type: 'tap', target, number };
const confirm: Action = { type: 'confirm' };
const undo: Action = { type: 'undo' };
const confirmWin: Action = { type: 'confirmWin' };

function run(state: CricketState, ...actions: Action[]): CricketState {
  return actions.reduce((s, a) => reduce(s, a), state);
}

const player = (state: CricketState, id: string) => state.players.find((p) => p.id === id)!;
const marks = (state: CricketState, id: string, target: Target) => player(state, id).marks[target];
const points = (state: CricketState, id: string) => player(state, id).points;

// Confirms turns until it is the given player's turn.
function turnOf(state: CricketState, id: string): CricketState {
  let s = state;
  while (s.players[s.activeIndex].id !== id) s = reduce(s, confirm);
  return s;
}

// Gives the player three marks on a target, on their own turn.
function close(state: CricketState, id: string, target: Target): CricketState {
  return run(turnOf(state, id), tap(target), tap(target), tap(target));
}

function closeAll(state: CricketState, id: string): CricketState {
  return TARGETS.reduce((s, target) => close(s, id, target), state);
}

// The player wins a round (everyone is level on 0 points) and confirms it.
const winRound = (state: CricketState, id: string) => reduce(closeAll(state, id), confirmWin);

const NUMBERS: [Target, number][] = [
  ['20', 20],
  ['19', 19],
  ['18', 18],
  ['17', 17],
  ['16', 16],
  ['15', 15],
  ['bull', 25],
];
const ROWS: [Target, number][] = [
  ['double', 2],
  ['treble', 3],
];

describe('createGame', () => {
  it('has nine targets in a fixed order', () => {
    expect([...TARGETS]).toEqual(['20', '19', '18', '17', '16', '15', 'bull', 'double', 'treble']);
  });

  it('starts every player with no marks and no points', () => {
    for (const p of newGame().players) {
      expect(p.points).toBe(0);
      expect(p.wins).toBe(0);
      expect(TARGETS.map((t) => p.marks[t])).toEqual(Array(9).fill(0));
    }
  });

  it('starts with the first player active and status playing', () => {
    const state = newGame();
    expect(state.activeIndex).toBe(0);
    expect(state.startIndex).toBe(0);
    expect(state.status).toBe('playing');
    expect(state.winnerId).toBeNull();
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

describe('tapping a number or Bull', () => {
  it.each(NUMBERS.map(([target]) => target))(
    '%s: each tap adds a mark, up to three, and scores nothing',
    (target) => {
      let s = newGame();
      for (const expected of [1, 2, 3]) {
        s = reduce(s, tap(target));
        expect(marks(s, 'a', target)).toBe(expected);
        expect(points(s, 'a')).toBe(0);
      }
    },
  );

  it.each(NUMBERS)('%s: once closed, a tap scores %i while another player is open', (target, value) => {
    const s = reduce(close(newGame(), 'a', target), tap(target));
    expect(points(s, 'a')).toBe(value);
    expect(marks(s, 'a', target)).toBe(3);
  });

  it('scores nothing on the tap that closes a target, and scores on the taps after it', () => {
    const s = run(newGame(), tap('20'), tap('20'), tap('20'), tap('20'), tap('20'));
    expect(marks(s, 'a', '20')).toBe(3);
    expect(points(s, 'a')).toBe(40);
  });

  it('leaves the other players alone', () => {
    const s = reduce(newGame(), tap('20'));
    expect(marks(s, 'b', '20')).toBe(0);
    expect(points(s, 'b')).toBe(0);
  });

  it('does not end the turn by itself, however many darts are thrown', () => {
    const s = run(newGame(), tap('19'), tap('19'), tap('19'), tap('19'), tap('19'), tap('19'), tap('19'));
    expect(s.activeIndex).toBe(0);
  });

  it('ignores a target that does not exist', () => {
    const s = newGame();
    expect(reduce(s, tap('14' as Target))).toBe(s);
  });

  it('keeps scoring while at least one other player has not closed the target', () => {
    let s = newGame({ players: THREE });
    s = close(close(s, 'a', '20'), 'b', '20');
    s = reduce(turnOf(s, 'a'), tap('20'));
    expect(points(s, 'a')).toBe(20);
  });
});

describe('dead targets', () => {
  it('is dead only when every player has closed it', () => {
    let s = newGame({ players: THREE });
    expect(isDead(s, '20')).toBe(false);
    s = close(s, 'a', '20');
    expect(isDead(s, '20')).toBe(false);
    s = close(s, 'b', '20');
    expect(isDead(s, '20')).toBe(false);
    s = close(s, 'c', '20');
    expect(isDead(s, '20')).toBe(true);
  });

  it('ignores taps on a dead target, for every player', () => {
    const s = close(close(newGame(), 'a', '20'), 'b', '20');
    const annasTurn = turnOf(s, 'a');
    const bensTurn = turnOf(s, 'b');
    expect(reduce(annasTurn, tap('20'))).toBe(annasTurn);
    expect(reduce(bensTurn, tap('20'))).toBe(bensTurn);
  });

  it.each(ROWS)('%s: a dead row ignores every tap, even with a valid number', (target) => {
    const s = turnOf(close(close(newGame(), 'a', target), 'b', target), 'a');
    expect(isDead(s, target)).toBe(true);
    expect(reduce(s, tap(target, 10))).toBe(s);
  });

  it('does not make other targets dead', () => {
    const s = close(close(newGame(), 'a', '20'), 'b', '20');
    expect(isDead(s, '19')).toBe(false);
    expect(reduce(turnOf(s, 'a'), tap('19')).players[0].marks['19']).toBe(1);
  });
});

describe('tapping Double or Treble', () => {
  it.each(ROWS)('%s: a tap adds a mark while the row is open, and scores nothing', (target) => {
    let s = newGame();
    for (const expected of [1, 2, 3]) {
      s = reduce(s, tap(target));
      expect(marks(s, 'a', target)).toBe(expected);
      expect(points(s, 'a')).toBe(0);
    }
  });

  it.each(ROWS)('%s: a number given while the row is open is ignored', (target) => {
    const s = reduce(newGame(), tap(target, 20));
    expect(marks(s, 'a', target)).toBe(1);
    expect(points(s, 'a')).toBe(0);
  });

  it.each(ROWS)('%s: a closed row scores the picked number times the multiplier', (target, mult) => {
    for (const n of [1, 7, 20]) {
      const s = reduce(close(newGame(), 'a', target), tap(target, n));
      expect(points(s, 'a')).toBe(n * mult);
      expect(marks(s, 'a', target)).toBe(3);
    }
  });

  it.each(ROWS)('%s: a closed row can score again and again', (target, mult) => {
    const s = run(close(newGame(), 'a', target), tap(target, 5), tap(target, 6));
    expect(points(s, 'a')).toBe(11 * mult);
  });

  it.each(ROWS)('%s: a closed row needs a number from 1 to 20', (target) => {
    const closed = close(newGame(), 'a', target);
    for (const n of [undefined, 0, 21, 25, -3, 1.5]) {
      expect(reduce(closed, tap(target, n))).toBe(closed);
    }
  });

  it.each(ROWS)('%s: keeps scoring while at least one other player has not closed it', (target, mult) => {
    let s = newGame({ players: THREE });
    s = close(close(s, 'a', target), 'b', target);
    s = reduce(turnOf(s, 'a'), tap(target, 4));
    expect(points(s, 'a')).toBe(4 * mult);
  });

  it('keeps the Double and Treble rows separate', () => {
    const s = close(newGame(), 'a', 'double');
    expect(marks(s, 'a', 'treble')).toBe(0);
    expect(marks(reduce(s, tap('treble')), 'a', 'treble')).toBe(1);
  });
});

describe('confirm', () => {
  it('passes the turn to the next player without changing marks or points', () => {
    const s = run(newGame(), tap('20'), confirm);
    expect(s.activeIndex).toBe(1);
    expect(marks(s, 'a', '20')).toBe(1);
    expect(points(s, 'a')).toBe(0);
  });

  it('wraps from the last player back to the first', () => {
    expect(run(newGame(), confirm, confirm).activeIndex).toBe(0);
    expect(run(newGame({ players: THREE }), confirm, confirm, confirm).activeIndex).toBe(0);
  });

  it('allows a turn with no darts', () => {
    expect(run(newGame(), confirm).activeIndex).toBe(1);
  });
});

describe('undo', () => {
  it('takes back a mark', () => {
    const start = newGame();
    expect(run(start, tap('20'), undo)).toEqual(start);
  });

  it('takes back a dart that closed a target', () => {
    const s = close(newGame(), 'a', '20');
    expect(marks(reduce(s, undo), 'a', '20')).toBe(2);
  });

  it('takes back points and leaves the marks as they were', () => {
    const closed = close(newGame(), 'a', '20');
    const scored = reduce(closed, tap('20'));
    expect(points(scored, 'a')).toBe(20);
    expect(reduce(scored, undo)).toEqual(closed);
  });

  it('takes back points scored with a picked number on Double or Treble', () => {
    for (const target of ['double', 'treble'] as const) {
      const closed = close(newGame(), 'a', target);
      expect(reduce(reduce(closed, tap(target, 7)), undo)).toEqual(closed);
    }
  });

  it('hands the turn back after a Confirm', () => {
    const before = run(newGame(), tap('20'));
    expect(run(before, confirm, undo)).toEqual(before);
  });

  it('steps back dart by dart, across turns, to the start', () => {
    const start = newGame();
    const s = run(start, tap('20'), confirm, tap('19'));
    const s1 = reduce(s, undo); // Ben's dart
    expect(marks(s1, 'b', '19')).toBe(0);
    expect(s1.activeIndex).toBe(1);
    const s2 = reduce(s1, undo); // hands the turn back to Anna
    expect(s2.activeIndex).toBe(0);
    const s3 = reduce(s2, undo); // Anna's dart
    expect(s3).toEqual(start);
  });

  it('does nothing when there is nothing to undo', () => {
    const s = newGame();
    expect(reduce(s, undo)).toBe(s);
  });
});

describe('purity', () => {
  it('never changes the state it is given', () => {
    const state = run(newGame(), tap('20'), tap('20'), tap('20'), confirm);
    const before = structuredClone(state);
    reduce(state, tap('20'));
    reduce(state, confirm);
    reduce(state, undo);
    expect(state).toEqual(before);
  });
});

describe('winning a round', () => {
  it('needs all nine targets closed', () => {
    const almost = TARGETS.slice(0, 8).reduce((s, t) => close(s, 'a', t), newGame());
    expect(almost.status).toBe('playing');
    expect(reduce(almost, tap('treble')).status).toBe('playing');
  });

  it('is won by closing the last target while level on points, even on 0 to 0', () => {
    const almost = TARGETS.slice(0, 8).reduce((s, t) => close(s, 'a', t), newGame());
    const two = run(almost, tap('treble'), tap('treble'));
    expect(two.status).toBe('playing');
    const won = reduce(two, tap('treble'));
    expect(won.status).toBe('roundWon');
    expect(won.winnerId).toBe('a');
  });

  // Ben closes 20 and scores once (20 points). Anna then closes all nine targets, so
  // she has everything closed but is 20 points behind.
  function annaClosedEverythingButBehind(): CricketState {
    let s = close(newGame(), 'b', '20');
    s = reduce(s, tap('20'));
    expect(points(s, 'b')).toBe(20);
    return closeAll(s, 'a');
  }

  it('does not win while behind on points, even with everything closed', () => {
    const s = annaClosedEverythingButBehind();
    expect(TARGETS.every((t) => marks(s, 'a', t) === 3)).toBe(true);
    expect(s.status).toBe('playing');
  });

  it('wins the moment the points catch up, and not before', () => {
    const s = annaClosedEverythingButBehind();
    const behind = reduce(s, tap('double', 9)); // 18 points
    expect(behind.status).toBe('playing');
    const level = reduce(behind, tap('double', 1)); // 20 points
    expect(level.status).toBe('roundWon');
    expect(level.winnerId).toBe('a');
  });

  it('is won on a tie in points', () => {
    const won = reduce(annaClosedEverythingButBehind(), tap('double', 10));
    expect(points(won, 'a')).toBe(20);
    expect(won.status).toBe('roundWon');
  });

  it('is won by passing the other players', () => {
    const won = reduce(annaClosedEverythingButBehind(), tap('double', 20));
    expect(won.status).toBe('roundWon');
  });

  it('goes to the player who is ahead, by closing their last target', () => {
    // Anna has closed everything but has only 18 points. Ben has 20.
    let s = reduce(annaClosedEverythingButBehind(), tap('double', 9));
    expect(s.status).toBe('playing');
    s = turnOf(s, 'b');
    for (const target of ['19', '18', '17', '16', '15', 'bull', 'double'] as const) {
      s = close(s, 'b', target);
      expect(s.status).toBe('playing');
    }
    s = run(s, tap('treble'), tap('treble'));
    expect(s.status).toBe('playing');
    s = reduce(s, tap('treble'));
    expect(s.status).toBe('roundWon');
    expect(s.winnerId).toBe('b');
  });

  it('counts the win only when it is confirmed', () => {
    const won = closeAll(newGame(), 'a');
    expect(won.status).toBe('roundWon');
    expect(won.players[0].wins).toBe(0);
    expect(reduce(won, confirmWin).players[0].wins).toBe(1);
  });

  it('ignores taps and Confirm while the win waits for confirmation', () => {
    const won = closeAll(newGame(), 'a');
    expect(reduce(won, tap('20'))).toBe(won);
    expect(reduce(won, confirm)).toBe(won);
  });

  it('is cancelled by Undo, which takes back the winning dart', () => {
    const won = closeAll(newGame(), 'a');
    const back = reduce(won, undo);
    expect(back.status).toBe('playing');
    expect(back.winnerId).toBeNull();
    expect(marks(back, 'a', 'treble')).toBe(2);
    expect(back.players[0].wins).toBe(0);
    expect(back.activeIndex).toBe(0);
  });

  it('lets the player throw again after cancelling a win', () => {
    const back = reduce(closeAll(newGame(), 'a'), undo);
    expect(reduce(back, tap('treble')).status).toBe('roundWon');
  });
});

describe('confirming a win', () => {
  it('starts a new round with all marks and points back to 0', () => {
    const won = reduce(
      (() => {
        // Ben has points and marks, and Anna wins the round on a tie.
        let s = close(newGame(), 'b', '20');
        s = reduce(s, tap('20'));
        return closeAll(s, 'a');
      })(),
      tap('double', 10),
    );
    expect(won.status).toBe('roundWon');

    const next = reduce(won, confirmWin);
    expect(next.status).toBe('playing');
    expect(next.winnerId).toBeNull();
    for (const p of next.players) {
      expect(p.points).toBe(0);
      expect(TARGETS.map((t) => p.marks[t])).toEqual(Array(9).fill(0));
    }
    expect(player(next, 'a').wins).toBe(1);
  });

  it('cannot undo into the previous round', () => {
    const next = winRound(newGame(), 'a');
    expect(reduce(next, undo)).toBe(next);
  });

  it('moves the starting player on by one, whoever won', () => {
    const g = newGame({ players: THREE, firstTo: 3 });
    // Anna starts and Clara wins: Ben starts the next round.
    const r1 = winRound(g, 'c');
    expect(player(r1, 'c').wins).toBe(1);
    expect(r1.startIndex).toBe(1);
    expect(r1.activeIndex).toBe(1);
    // Ben starts and wins: Clara starts the round after.
    const r2 = winRound(r1, 'b');
    expect(r2.startIndex).toBe(2);
    expect(r2.activeIndex).toBe(2);
  });

  it('wraps the starting player back to the first', () => {
    const r2 = winRound(winRound(newGame({ firstTo: 3 }), 'a'), 'a');
    expect(r2.startIndex).toBe(0);
    expect(r2.activeIndex).toBe(0);
  });

  it('is ignored when there is no win to confirm', () => {
    const s = newGame();
    expect(reduce(s, confirmWin)).toBe(s);
  });
});

describe('winning the game', () => {
  it('is a round win until a player reaches First to N', () => {
    expect(closeAll(newGame({ firstTo: 2 }), 'a').status).toBe('roundWon');
  });

  it('becomes a game win on the round that reaches N', () => {
    const r1 = winRound(newGame({ firstTo: 2 }), 'a');
    const won = closeAll(r1, 'a');
    expect(won.status).toBe('gameWon');
    expect(won.winnerId).toBe('a');
    expect(won.players[0].wins).toBe(1);
  });

  it('finishes the game when the game win is confirmed', () => {
    const won = closeAll(newGame({ firstTo: 1 }), 'a');
    expect(won.status).toBe('gameWon');
    const done = reduce(won, confirmWin);
    expect(done.status).toBe('finished');
    expect(done.players[0].wins).toBe(1);
  });

  it('also cancels a game win with Undo', () => {
    const won = closeAll(newGame({ firstTo: 1 }), 'a');
    expect(reduce(won, undo).status).toBe('playing');
  });

  it('ignores every action once the game is finished', () => {
    const done = reduce(closeAll(newGame({ firstTo: 1 }), 'a'), confirmWin);
    for (const action of [tap('20'), confirm, undo, confirmWin]) {
      expect(reduce(done, action)).toBe(done);
    }
  });
});