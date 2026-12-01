import { TARGETS, type CricketState } from '../engines/cricket';
import type { X01State } from '../engines/x01';
import { gameStatus, type Game } from '../games';
import { db } from './db';

// Bump this when the shape of a saved game changes in a way old saves cannot survive.
// An old save is then discarded instead of crashing the app.
// 1: a bare X01 state.  2: a tagged game, { kind, state }.
export const SAVE_VERSION = 2;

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
    (state.winnerId === null || typeof state.winnerId === 'string') &&
    Array.isArray(state.log)
  );
}

function x01LooksRight(state: unknown): state is X01State {
  return (
    isObject(state) &&
    (state.startScore === 301 || state.startScore === 501) &&
    commonShapeIsRight(state, (p) => isInt(p.points))
  );
}

function cricketLooksRight(state: unknown): state is CricketState {
  return (
    isObject(state) &&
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

function gameLooksRight(value: unknown): value is Game {
  if (!isObject(value)) return false;
  if (value.kind === 'x01') return x01LooksRight(value.state);
  if (value.kind === 'cricket') return cricketLooksRight(value.state);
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