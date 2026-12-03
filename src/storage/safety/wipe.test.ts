import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createGame } from '../../engines/x01';
import { LAST_BACKUP_KEY } from './backupStatus';
import { loadCurrentGame, saveCurrentGame } from '../games/currentGame';
import { db } from '../db';
import { addPlayer, listPlayers } from '../players';
import { isWipeConfirmed, wipeAllData } from './wipe';

let store: Map<string, string>;

beforeEach(async () => {
  store = new Map();
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => void store.set(key, value),
    removeItem: (key: string) => void store.delete(key),
  });
  for (const table of db.tables) await table.clear();
});

afterEach(() => vi.unstubAllGlobals());

// Puts something in every table of the database.
async function fillEverything() {
  const anna = await addPlayer('Anna');
  const ben = await addPlayer('Ben');
  await db.leaderboard.put({
    key: `501:${anna.id}`,
    mode: '501',
    playerId: anna.id,
    playerName: 'Anna',
    wins: 3,
    legs: 7,
  });
  await db.games.put({
    id: 'g1',
    mode: '501',
    finishedAt: 1000,
    firstTo: 2,
    winnerId: anna.id,
    players: [
      { id: anna.id, name: 'Anna', wins: 2 },
      { id: ben.id, name: 'Ben', wins: 0 },
    ],
  });
  await saveCurrentGame({
    kind: 'x01',
    state: createGame({
      startScore: 501,
      firstTo: 2,
      players: [
        { id: anna.id, name: 'Anna' },
        { id: ben.id, name: 'Ben' },
      ],
    }),
  });
}

describe('wipeAllData', () => {
  it('deletes the players, the leaderboard and the game in progress', async () => {
    await fillEverything();
    await wipeAllData();

    expect(await listPlayers()).toEqual([]);
    expect(await db.leaderboard.count()).toBe(0);
    expect(await loadCurrentGame()).toBeNull();
  });

  // If a table is ever added to the database and not filled in fillEverything(), the first
  // check fails and reminds whoever added it. Either way no table is left out of the wipe.
  it('empties every table in the database, including ones added later', async () => {
    await fillEverything();
    for (const table of db.tables) {
      expect(await table.count(), `fillEverything leaves ${table.name} empty`).toBeGreaterThan(0);
    }

    await wipeAllData();
    for (const table of db.tables) {
      expect(await table.count(), `${table.name} was not wiped`).toBe(0);
    }
  });

  it('forgets the date of the last backup', async () => {
    store.set(LAST_BACKUP_KEY, '1796000000000');
    await wipeAllData();
    expect(store.has(LAST_BACKUP_KEY)).toBe(false);
  });

  it('keeps the preferences: the mute setting and the storage question', async () => {
    store.set('kc-darts-muted', '1');
    store.set('kc-darts-asked-storage', '1');
    store.set('kc-darts-language', 'en');
    await wipeAllData();
    expect(store.get('kc-darts-muted')).toBe('1');
    expect(store.get('kc-darts-asked-storage')).toBe('1');
    expect(store.get('kc-darts-language')).toBe('en');
  });

  it('leaves a database that works, and a name that was in use can be used again', async () => {
    await fillEverything();
    await wipeAllData();

    await expect(addPlayer('Anna')).resolves.toBeTruthy();
    expect((await listPlayers()).map((p) => p.name)).toEqual(['Anna']);
  });

  it('is fine on a database that is already empty, and when run twice', async () => {
    await expect(wipeAllData()).resolves.toBeUndefined();
    await expect(wipeAllData()).resolves.toBeUndefined();
  });

  it('does not fail when localStorage is blocked', async () => {
    vi.stubGlobal('localStorage', {
      getItem: () => {
        throw new Error('blocked');
      },
      removeItem: () => {
        throw new Error('blocked');
      },
    });
    await fillEverything();
    await expect(wipeAllData()).resolves.toBeUndefined();
    expect(await listPlayers()).toEqual([]);
  });
});

describe('isWipeConfirmed', () => {
  it.each(['SLET', 'slet', 'Slet', '  slet  ', 'sLeT'])('accepts %j', (text) => {
    expect(isWipeConfirmed(text, 'SLET')).toBe(true);
  });

  it.each(['', ' ', 'sle', 'slett', 'slet alt', 'delete', 's l e t'])('refuses %j', (text) => {
    expect(isWipeConfirmed(text, 'SLET')).toBe(false);
  });

  it('works with another word, for another language', () => {
    expect(isWipeConfirmed('delete', 'DELETE')).toBe(true);
    expect(isWipeConfirmed('slet', 'DELETE')).toBe(false);
  });
});