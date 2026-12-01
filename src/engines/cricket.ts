// Mickey Mouse (a Danish cricket variant) engine. The same idea as the X01 engine:
// a pure function (state, action) -> new state, with no Svelte and no browser code.

// The limits are the same in every game, so they are shared with the X01 engine.
import { MAX_FIRST_TO, MAX_PLAYERS, MIN_FIRST_TO, MIN_PLAYERS } from './x01';

export const TARGETS = ['20', '19', '18', '17', '16', '15', 'bull', 'double', 'treble'] as const;
export type Target = (typeof TARGETS)[number];

export type Marks = Record<Target, number>; // 0 to 3 marks per target, 3 = closed
export type Status = 'playing' | 'roundWon' | 'gameWon' | 'finished';

export interface CricketPlayer {
  id: string;
  name: string;
  marks: Marks;
  points: number;
  wins: number;
}

// The turn log: one entry per dart and one per Confirm. Undo pops the last one.
export type LogEntry =
  | { type: 'dart'; playerIndex: number; target: Target; marks: number; points: number }
  | { type: 'confirm'; playerIndex: number };

export interface CricketState {
  firstTo: number;
  players: CricketPlayer[];
  activeIndex: number; // whose turn it is
  startIndex: number; // who started the current round
  status: Status;
  winnerId: string | null; // set while a round or game win waits for confirmation
  log: LogEntry[];
}

export type Action =
  // `number` (1 to 20) is only used on a closed Double or Treble row.
  | { type: 'tap'; target: Target; number?: number }
  | { type: 'confirm' }
  | { type: 'undo' }
  | { type: 'confirmWin' };

export interface CricketSetup {
  firstTo: number;
  players: { id: string; name: string }[];
}

const CLOSED = 3;

function emptyMarks(): Marks {
  return Object.fromEntries(TARGETS.map((t) => [t, 0])) as Marks;
}

export function createGame(setup: CricketSetup): CricketState {
  const { firstTo, players } = setup;

  if (!Number.isInteger(firstTo) || firstTo < MIN_FIRST_TO || firstTo > MAX_FIRST_TO) {
    throw new Error(`First to must be a whole number from ${MIN_FIRST_TO} to ${MAX_FIRST_TO}`);
  }
  if (players.length < MIN_PLAYERS || players.length > MAX_PLAYERS) {
    throw new Error(`A game needs ${MIN_PLAYERS} to ${MAX_PLAYERS} players`);
  }
  if (new Set(players.map((p) => p.id)).size !== players.length) {
    throw new Error('Player ids must be unique');
  }

  return {
    firstTo,
    players: players.map((p) => ({
      id: p.id,
      name: p.name,
      marks: emptyMarks(),
      points: 0,
      wins: 0,
    })),
    activeIndex: 0,
    startIndex: 0,
    status: 'playing',
    winnerId: null,
    log: [],
  };
}

// A target is dead when EVERY player has closed it. Nobody can score on it any more.
// The screen uses this to show the lock and disable the button.
export function isDead(state: CricketState, target: Target): boolean {
  return state.players.every((p) => p.marks[target] >= CLOSED);
}

export function reduce(state: CricketState, action: Action): CricketState {
  switch (action.type) {
    case 'tap':
      return tap(state, action.target, action.number);
    case 'confirm':
      return confirm(state);
    case 'undo':
      return undo(state);
    case 'confirmWin':
      return confirmWin(state);
  }
}

// What a scoring tap on a closed target is worth, or null if it cannot score.
function scoreValue(target: Target, number: number | undefined): number | null {
  if (target === 'double' || target === 'treble') {
    if (number === undefined || !Number.isInteger(number) || number < 1 || number > 20) {
      return null;
    }
    return number * (target === 'double' ? 2 : 3);
  }
  return target === 'bull' ? 25 : Number(target);
}

// Ignored actions return the very same state object, so the UI can tell that
// "nothing happened" by comparing before and after.
function tap(state: CricketState, target: Target, number: number | undefined): CricketState {
  if (state.status !== 'playing' || !TARGETS.includes(target)) return state;
  if (isDead(state, target)) return state;

  const player = state.players[state.activeIndex];
  let marksAdded = 0;
  let pointsAdded = 0;

  if (player.marks[target] < CLOSED) {
    marksAdded = 1;
  } else {
    // Closed by this player and not dead, so at least one other player is still open.
    const value = scoreValue(target, number);
    if (value === null) return state;
    pointsAdded = value;
  }

  const updated: CricketPlayer = {
    ...player,
    marks: { ...player.marks, [target]: player.marks[target] + marksAdded },
    points: player.points + pointsAdded,
  };
  const players = state.players.map((p, i) => (i === state.activeIndex ? updated : p));
  const log: LogEntry[] = [
    ...state.log,
    { type: 'dart', playerIndex: state.activeIndex, target, marks: marksAdded, points: pointsAdded },
  ];

  // Checked after every dart. Only the player who just threw can have newly qualified:
  // all nine targets closed, and points at least equal to every other player's.
  const allClosed = TARGETS.every((t) => updated.marks[t] >= CLOSED);
  const notBehind = players.every((p, i) => i === state.activeIndex || updated.points >= p.points);

  if (allClosed && notBehind) {
    // The win is only counted when it is confirmed, so Undo can act as Cancel.
    const reachesGoal = updated.wins + 1 >= state.firstTo;
    return {
      ...state,
      players,
      log,
      status: reachesGoal ? 'gameWon' : 'roundWon',
      winnerId: updated.id,
    };
  }

  return { ...state, players, log };
}

function confirm(state: CricketState): CricketState {
  if (state.status !== 'playing') return state;

  const entry: LogEntry = { type: 'confirm', playerIndex: state.activeIndex };
  return {
    ...state,
    activeIndex: (state.activeIndex + 1) % state.players.length,
    log: [...state.log, entry],
  };
}

function undo(state: CricketState): CricketState {
  if (state.status === 'finished') return state;

  const last = state.log[state.log.length - 1] as LogEntry | undefined;
  if (!last) return state;

  const log = state.log.slice(0, -1);

  if (last.type === 'confirm') {
    return { ...state, log, activeIndex: last.playerIndex };
  }

  // Undoing a dart reverses both its mark and its points, and also cancels a pending win.
  const players = state.players.map((p, i) =>
    i === last.playerIndex
      ? {
          ...p,
          marks: { ...p.marks, [last.target]: p.marks[last.target] - last.marks },
          points: p.points - last.points,
        }
      : p,
  );
  return {
    ...state,
    players,
    log,
    activeIndex: last.playerIndex,
    status: 'playing',
    winnerId: null,
  };
}

function confirmWin(state: CricketState): CricketState {
  if (state.status !== 'roundWon' && state.status !== 'gameWon') return state;

  const players = state.players.map((p) =>
    p.id === state.winnerId ? { ...p, wins: p.wins + 1 } : p,
  );

  if (state.status === 'gameWon') {
    return { ...state, players, status: 'finished' };
  }

  // New round: every mark and every point back to 0, and the starting player moves on by one.
  const startIndex = (state.startIndex + 1) % state.players.length;
  return {
    ...state,
    players: players.map((p) => ({ ...p, marks: emptyMarks(), points: 0 })),
    startIndex,
    activeIndex: startIndex,
    status: 'playing',
    winnerId: null,
    log: [],
  };
}