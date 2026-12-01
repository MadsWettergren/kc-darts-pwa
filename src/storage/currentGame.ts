import type { X01State } from '../engines/x01';
import { db } from './db';

// Bump this when the shape of X01State changes in a way old saves cannot survive.
// An old save is then discarded instead of crashing the app.
export const SAVE_VERSION = 1;

const KEY = 'current';
const STATUSES = ['playing', 'roundWon', 'gameWon', 'finished'];

function isIndex(value: unknown, length: number): boolean {
  return Number.isInteger(value) && (value as number) >= 0 && (value as number) < length;
}

// A save lives in the player's browser for weeks, so check its shape before trusting it.
function looksLikeAGame(value: unknown): value is X01State {
  if (typeof value !== 'object' || value === null) return false;
  const g = value as Partial<X01State>;
  if (!Array.isArray(g.players) || g.players.length < 2) return false;

  return (
    (g.startScore === 301 || g.startScore === 501) &&
    Number.isInteger(g.firstTo) &&
    g.players.every(
      (p) =>
        typeof p?.id === 'string' &&
        typeof p?.name === 'string' &&
        Number.isInteger(p?.points) &&
        Number.isInteger(p?.wins),
    ) &&
    isIndex(g.activeIndex, g.players.length) &&
    isIndex(g.startIndex, g.players.length) &&
    typeof g.status === 'string' &&
    STATUSES.includes(g.status) &&
    (g.winnerId === null || typeof g.winnerId === 'string') &&
    Array.isArray(g.log)
  );
}

export async function saveCurrentGame(state: X01State): Promise<void> {
  await db.currentGame.put({ id: KEY, version: SAVE_VERSION, savedAt: Date.now(), state });
}

export async function loadCurrentGame(): Promise<X01State | null> {
  const record = await db.currentGame.get(KEY);
  if (!record || record.version !== SAVE_VERSION) return null;
  if (!looksLikeAGame(record.state) || record.state.status === 'finished') return null;
  return record.state;
}

export async function clearCurrentGame(): Promise<void> {
  await db.currentGame.delete(KEY);
}