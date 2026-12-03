import { STAGES, type BermudaState } from '../../engines/bermuda';
import { TARGETS, type CricketState } from '../../engines/cricket';
import type { X01State } from '../../engines/x01';
import { gameStatus, type Game } from '../../domain/games';
import { db } from '../db';

// Bump this when the shape of a saved game changes in a way old saves cannot survive.
// An old save is then discarded instead of crashing the app. Adding a new kind of game
// does not change the old shapes, so it does not need a bump.
// 1: a bare X01 state.  2: a tagged game, { kind, state }.  3: X01 players have stats.
export const SAVE_VERSION = 3;

const KEY = 'current';
const STATUSES = ['playing', 'roundWon', 'gameWon', 'finished'];

type Loose = Record<string, unknown>;

const isObject = (v: unknown): v is Loose => typeof v === 'object' && v !== null;
const isInt = (v: unknown): v is number => Number.isInteger(v);
const isIndex = (v: unknown, length: number) => isInt(v) && v >= 0 && v < length;

// A save lives in the player's browser for weeks, so check its shape before trusting it.
// The parts every game has in common:
function commonShapeIsRight(state: Loose, playerIsRight: (player: Loose) => boolean): boolean {
  const players = state.players;
  if (!Array.isArray(players) || players.length < 2) return false;

  return (
    isInt(state.firstTo) &&
    players.every(
      (p) =>
        isObject(p) &&
        typeof p.id === 'string' &&
        typeof p.name === 'string' &&
        isInt(p.wins) &&
        playerIsRight(p),
    ) &&
    isIndex(state.activeIndex, players.length) &&
    isIndex(state.startIndex, players.length) &&
    typeof state.status === 'string' &&
    STATUSES.includes(state.status) &&
    Array.isArray(state.log)
  );
}

// X01 and Mickey Mouse name one winner, or nobody yet.
const hasOneWinnerOrNone = (state: Loose) =>
  state.winnerId === null || typeof state.winnerId === 'string';
const STAT_KEYS = ['turns', 'darts', 'points', 'bestTurn'];

// An X01 player's running totals: four whole numbers, none negative.
function statsLookRight(value: unknown): boolean {
  return (
    isObject(value) && STAT_KEYS.every((key) => isInt(value[key]) && (value[key] as number) >= 0)
  );
}

function x01LooksRight(state: unknown): state is X01State {
  return (
    isObject(state) &&
    (state.startScore === 301 || state.startScore === 501) &&
    hasOneWinnerOrNone(state) &&
    commonShapeIsRight(state, (p) => isInt(p.points) && statsLookRight(p.stats))
  );
}

function cricketLooksRight(state: unknown): state is CricketState {
  return (
    isObject(state) &&
    hasOneWinnerOrNone(state) &&
    commonShapeIsRight(state, (p) => {
      const marks = p.marks;
      return (
        isInt(p.points) &&
        isObject(marks) &&
        TARGETS.every((target) => {
          const m = marks[target];
          return isInt(m) && m >= 0 && m <= 3;
        })
      );
    })
  );
}

// Bermuda can have several winners of a round (a tie), so it keeps a list.
function bermudaLooksRight(state: unknown): state is BermudaState {
  return (
    isObject(state) &&
    isIndex(state.stageIndex, STAGES.length) &&
    isInt(state.pending) &&
    (state.pending as number) >= 0 &&
    Array.isArray(state.winnerIds) &&
    state.winnerIds.every((id) => typeof id === 'string') &&
    commonShapeIsRight(state, (p) => isInt(p.points))
  );
}

function gameLooksRight(value: unknown): value is Game {
  if (!isObject(value)) return false;
  if (value.kind === 'x01') return x01LooksRight(value.state);
  if (value.kind === 'cricket') return cricketLooksRight(value.state);
  if (value.kind === 'bermuda') return bermudaLooksRight(value.state);
  return false;
}

export async function saveCurrentGame(game: Game): Promise<void> {
  await db.currentGame.put({ id: KEY, version: SAVE_VERSION, savedAt: Date.now(), game });
}

export async function loadCurrentGame(): Promise<Game | null> {
  const record = await db.currentGame.get(KEY);
  if (!record || record.version !== SAVE_VERSION) return null;

  const game: unknown = record.game;
  if (!gameLooksRight(game) || gameStatus(game) === 'finished') return null;
  return game;
}

export async function clearCurrentGame(): Promise<void> {
  await db.currentGame.delete(KEY);
}