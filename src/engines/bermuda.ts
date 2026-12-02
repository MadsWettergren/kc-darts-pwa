// Bermuda Triangle (a Halve-It variant) engine. The same idea as the other two:
// a pure function (state, action) -> new state, with no Svelte and no browser code.
//
// Words used here: a STAGE is one of the 15 steps (Danish: runde), and a ROUND is one
// whole game round of 15 stages, which gives a win. "First to N" counts round wins.

// The limits are the same in every game, so they are shared with the X01 engine.
import { MAX_FIRST_TO, MAX_PLAYERS, MIN_FIRST_TO, MIN_PLAYERS } from './x01';

export const STAGES = [
  '11', '12', 'double', '13', '14', 'outer', '15', '16', 'treble', '17', '18', 'inner', '19', '20', 'bull',
] as const;
export type Stage = (typeof STAGES)[number];

export type Status = 'playing' | 'roundWon' | 'gameWon' | 'finished';

export interface BermudaPlayer {
  id: string;
  name: string;
  points: number; // the total in the current round
  wins: number; // round wins in this game
}

// The turn log, so Undo can go back one step at a time: a tap, or a Confirm.
export type LogEntry =
  | { type: 'tap'; value: number }
  | {
      type: 'confirm';
      playerIndex: number;
      pending: number; // the score that was confirmed, so Undo can make it pending again
      previousPoints: number; // the total before the Confirm (before adding or halving)
      previousStageIndex: number;
    };

export interface BermudaState {
  firstTo: number;
  players: BermudaPlayer[];
  stageIndex: number; // 0 to 14
  pending: number; // "This turn": taps not yet added to the active player's total
  activeIndex: number; // whose turn it is
  startIndex: number; // who plays first in every stage of the current round
  status: Status;
  winnerIds: string[]; // the round's winners (a tie has several), while a win waits for confirmation
  log: LogEntry[];
}

export type Action =
  // `number` (1 to 20) is only used on the Double, Treble, Outer and Inner stages.
  | { type: 'tap'; number?: number }
  | { type: 'confirm' }
  | { type: 'undo' }
  | { type: 'confirmWin' };

export interface BermudaSetup {
  firstTo: number;
  players: { id: string; name: string }[];
}

// The stages with a 1-20 grid, and what the picked number is multiplied by.
const MULTIPLIER = { double: 2, outer: 1, treble: 3, inner: 1 } as const;
type GridStage = keyof typeof MULTIPLIER;

// The screen uses this to show the 1-20 grid instead of one big button.
export function isGridStage(stage: Stage): stage is GridStage {
  return stage in MULTIPLIER;
}

export function createGame(setup: BermudaSetup): BermudaState {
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
    players: players.map((p) => ({ id: p.id, name: p.name, points: 0, wins: 0 })),
    stageIndex: 0,
    pending: 0,
    activeIndex: 0,
    startIndex: 0,
    status: 'playing',
    winnerIds: [],
    log: [],
  };
}

// Who has won the game: the one player with the most round wins. Before the last win is
// confirmed, that win is counted too. This can differ from `winnerIds`: when a tie decides
// the last round, both tied players win the round, but only one has the most round wins.
export function gameWinnerId(state: BermudaState): string | null {
  if (state.status !== 'gameWon' && state.status !== 'finished') return null;

  const counts = state.players.map(
    (p) => p.wins + (state.status === 'gameWon' && state.winnerIds.includes(p.id) ? 1 : 0),
  );
  const top = Math.max(...counts);
  const leaders = state.players.filter((_, i) => counts[i] === top);
  return leaders.length === 1 ? leaders[0].id : null;
}

export function reduce(state: BermudaState, action: Action): BermudaState {
  switch (action.type) {
    case 'tap':
      return tap(state, action.number);
    case 'confirm':
      return confirm(state);
    case 'undo':
      return undo(state);
    case 'confirmWin':
      return confirmWin(state);
  }
}

// What one tap is worth on a stage, or null if it cannot be scored.
function tapValue(stage: Stage, number: number | undefined): number | null {
  if (isGridStage(stage)) {
    if (number === undefined || !Number.isInteger(number) || number < 1 || number > 20) {
      return null;
    }
    return number * MULTIPLIER[stage];
  }
  return stage === 'bull' ? 25 : Number(stage);
}

// Ignored actions return the very same state object, so the UI can tell that
// "nothing happened" by comparing before and after.
function tap(state: BermudaState, number: number | undefined): BermudaState {
  if (state.status !== 'playing') return state;

  const value = tapValue(STAGES[state.stageIndex], number);
  if (value === null) return state;

  return {
    ...state,
    pending: state.pending + value,
    log: [...state.log, { type: 'tap', value }],
  };
}

function confirm(state: BermudaState): BermudaState {
  if (state.status !== 'playing') return state;

  const index = state.activeIndex;
  const player = state.players[index];
  // Nothing scored in the turn halves the total, rounding down. Otherwise the taps are added.
  const points =
    state.pending === 0 ? Math.floor(player.points / 2) : player.points + state.pending;

  const players = state.players.map((p, i) => (i === index ? { ...p, points } : p));
  const log: LogEntry[] = [
    ...state.log,
    {
      type: 'confirm',
      playerIndex: index,
      pending: state.pending,
      previousPoints: player.points,
      previousStageIndex: state.stageIndex,
    },
  ];

  // Every stage is played by everyone once, starting with the round's starting player.
  const next = (index + 1) % state.players.length;
  if (next !== state.startIndex) {
    return { ...state, players, pending: 0, activeIndex: next, log };
  }
  if (state.stageIndex < STAGES.length - 1) {
    return { ...state, players, pending: 0, activeIndex: next, stageIndex: state.stageIndex + 1, log };
  }
  return endRound({ ...state, players, pending: 0, log });
}

// The last player has confirmed the last stage: the highest total wins the round.
function endRound(state: BermudaState): BermudaState {
  const best = Math.max(...state.players.map((p) => p.points));
  const winnerIds = state.players.filter((p) => p.points === best).map((p) => p.id);

  // The game is won when one player alone has the most round wins, and that is at least
  // First to N. Players who reach N together play another round.
  const wins = state.players.map((p) => p.wins + (winnerIds.includes(p.id) ? 1 : 0));
  const top = Math.max(...wins);
  const alone = wins.filter((w) => w === top).length === 1;

  // The win is only counted when it is confirmed, so Undo can act as Cancel.
  return { ...state, status: alone && top >= state.firstTo ? 'gameWon' : 'roundWon', winnerIds };
}

function undo(state: BermudaState): BermudaState {
  if (state.status === 'finished') return state;

  const last = state.log[state.log.length - 1] as LogEntry | undefined;
  if (!last) return state;

  const log = state.log.slice(0, -1);

  if (last.type === 'tap') {
    return { ...state, log, pending: state.pending - last.value };
  }

  // Undoing a Confirm gives the turn back with its taps pending again, and also cancels
  // a pending round or game win.
  return {
    ...state,
    log,
    players: state.players.map((p, i) =>
      i === last.playerIndex ? { ...p, points: last.previousPoints } : p,
    ),
    pending: last.pending,
    activeIndex: last.playerIndex,
    stageIndex: last.previousStageIndex,
    status: 'playing',
    winnerIds: [],
  };
}

function confirmWin(state: BermudaState): BermudaState {
  if (state.status !== 'roundWon' && state.status !== 'gameWon') return state;

  const players = state.players.map((p) =>
    state.winnerIds.includes(p.id) ? { ...p, wins: p.wins + 1 } : p,
  );

  if (state.status === 'gameWon') {
    return { ...state, players, status: 'finished' };
  }

  // New round: every total back to 0, the first stage, and the starting player moves on by one.
  const startIndex = (state.startIndex + 1) % state.players.length;
  return {
    ...state,
    players: players.map((p) => ({ ...p, points: 0 })),
    stageIndex: 0,
    pending: 0,
    startIndex,
    activeIndex: startIndex,
    status: 'playing',
    winnerIds: [],
    log: [],
  };
}