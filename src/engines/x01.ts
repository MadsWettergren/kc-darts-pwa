// X01 (501 / 301) engine.
// A pure function: (state, action) -> new state. It must never import Svelte or
// touch the browser, so it can be tested on its own and reused by any screen.

export type StartScore = 301 | 501;
export type Status = 'playing' | 'roundWon' | 'gameWon' | 'finished';

export interface Player {
  id: string;
  name: string;
  points: number;
  wins: number;
}

// The turn log: one entry per dart and one per Confirm. Undo pops the last one.
export type LogEntry =
  | { type: 'dart'; playerIndex: number; value: number }
  | { type: 'confirm'; playerIndex: number };

export interface X01State {
  startScore: StartScore;
  firstTo: number;
  players: Player[];
  activeIndex: number; // whose turn it is
  startIndex: number; // who started the current round
  status: Status;
  winnerId: string | null; // set while a round or game win waits for confirmation
  log: LogEntry[];
}

export type Action =
  | { type: 'tap'; value: number }
  | { type: 'confirm' }
  | { type: 'undo' }
  | { type: 'confirmWin' };

export interface GameSetup {
  startScore: StartScore;
  firstTo: number;
  players: { id: string; name: string }[];
}

export const MIN_PLAYERS = 2;
export const MAX_PLAYERS = 8;
export const MIN_FIRST_TO = 1;
export const MAX_FIRST_TO = 10;

export function createGame(setup: GameSetup): X01State {
  const { startScore, firstTo, players } = setup;

  if (startScore !== 301 && startScore !== 501) {
    throw new Error('Start score must be 301 or 501');
  }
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
    startScore,
    firstTo,
    players: players.map((p) => ({ id: p.id, name: p.name, points: startScore, wins: 0 })),
    activeIndex: 0,
    startIndex: 0,
    status: 'playing',
    winnerId: null,
    log: [],
  };
}

export function reduce(state: X01State, action: Action): X01State {
  switch (action.type) {
    case 'tap':
      return tap(state, action.value);
    case 'confirm':
      return confirm(state);
    case 'undo':
      return undo(state);
    case 'confirmWin':
      return confirmWin(state);
  }
}

// The pad has 1-20 and Bull (25).
function isBoardValue(value: number): boolean {
  return Number.isInteger(value) && ((value >= 1 && value <= 20) || value === 25);
}

// Ignored actions return the very same state object, so the UI can tell that
// "nothing happened" (for example a bust) by comparing before and after.
function tap(state: X01State, value: number): X01State {
  if (state.status !== 'playing' || !isBoardValue(value)) return state;

  const player = state.players[state.activeIndex];
  const points = player.points - value;
  if (points < 0) return state; // bust: ignore the tap, the turn carries on

  const players = state.players.map((p, i) => (i === state.activeIndex ? { ...p, points } : p));
  const entry: LogEntry = { type: 'dart', playerIndex: state.activeIndex, value };
  const log = [...state.log, entry];

  if (points === 0) {
    // The win is only counted when it is confirmed, so Undo can act as Cancel.
    const reachesGoal = player.wins + 1 >= state.firstTo;
    return {
      ...state,
      players,
      log,
      status: reachesGoal ? 'gameWon' : 'roundWon',
      winnerId: player.id,
    };
  }

  return { ...state, players, log };
}

function confirm(state: X01State): X01State {
  if (state.status !== 'playing') return state;

  const entry: LogEntry = { type: 'confirm', playerIndex: state.activeIndex };
  return {
    ...state,
    activeIndex: (state.activeIndex + 1) % state.players.length,
    log: [...state.log, entry],
  };
}

function undo(state: X01State): X01State {
  if (state.status === 'finished') return state;

  const last = state.log[state.log.length - 1] as LogEntry | undefined;
  if (!last) return state;

  const log = state.log.slice(0, -1);

  if (last.type === 'confirm') {
    return { ...state, log, activeIndex: last.playerIndex };
  }

  // Undoing a dart also cancels a pending round or game win.
  const players = state.players.map((p, i) =>
    i === last.playerIndex ? { ...p, points: p.points + last.value } : p,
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

function confirmWin(state: X01State): X01State {
  if (state.status !== 'roundWon' && state.status !== 'gameWon') return state;

  const players = state.players.map((p) =>
    p.id === state.winnerId ? { ...p, wins: p.wins + 1 } : p,
  );

  if (state.status === 'gameWon') {
    return { ...state, players, status: 'finished' };
  }

  // New round: everyone back to the start score, and the starting player moves on by one.
  const startIndex = (state.startIndex + 1) % state.players.length;
  return {
    ...state,
    players: players.map((p) => ({ ...p, points: state.startScore })),
    startIndex,
    activeIndex: startIndex,
    status: 'playing',
    winnerId: null,
    log: [],
  };
}