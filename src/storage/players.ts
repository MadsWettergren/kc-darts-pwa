import { db, type PlayerRecord } from './db';
import { newId } from '../platform/ids';

export const MAX_NAME_LENGTH = 20;

export type PlayerErrorCode = 'empty' | 'tooLong' | 'duplicate' | 'notFound';

// The screen turns the code into a Danish message.
export class PlayerError extends Error {
  readonly code: PlayerErrorCode;

  constructor(code: PlayerErrorCode) {
    super(code);
    this.name = 'PlayerError';
    this.code = code;
  }
}

function cleanName(raw: string): string {
  const name = raw.trim();
  if (name.length === 0) throw new PlayerError('empty');
  if ([...name].length > MAX_NAME_LENGTH) throw new PlayerError('tooLong');
  return name;
}

const sameName = (a: string, b: string) =>
  a.toLocaleLowerCase('da') === b.toLocaleLowerCase('da');

export async function listPlayers(): Promise<PlayerRecord[]> {
  const all = await db.players.toArray();
  return all.sort((a, b) => a.name.localeCompare(b.name, 'da'));
}

export function getPlayer(id: string): Promise<PlayerRecord | undefined> {
  return db.players.get(id);
}

export async function addPlayer(rawName: string): Promise<PlayerRecord> {
  const name = cleanName(rawName);
  // One transaction, so two quick taps cannot both pass the duplicate check.
  return db.transaction('rw', db.players, async () => {
    const all = await db.players.toArray();
    if (all.some((p) => sameName(p.name, name))) throw new PlayerError('duplicate');

    const player: PlayerRecord = { id: newId(), name, createdAt: Date.now() };
    await db.players.add(player);
    return player;
  });
}

export async function renamePlayer(id: string, rawName: string): Promise<PlayerRecord> {
  const name = cleanName(rawName);
  return db.transaction('rw', db.players, db.leaderboard, db.games, async () => {
    const player = await db.players.get(id);
    if (!player) throw new PlayerError('notFound');

    const all = await db.players.toArray();
    if (all.some((p) => p.id !== id && sameName(p.name, name))) {
      throw new PlayerError('duplicate');
    }

    const renamed = { ...player, name };
    await db.players.put(renamed);
    // The leaderboard and the finished games keep a copy of the name, so they follow the rename.
    await db.leaderboard.where('playerId').equals(id).modify({ playerName: name });
    await db.games.toCollection().modify((record) => {
      for (const p of record.players) if (p.id === id) p.name = name;
    });
    return renamed;
  });
}

export async function deletePlayer(id: string): Promise<void> {
  await db.transaction('rw', db.players, async () => {
    if (!(await db.players.get(id))) throw new PlayerError('notFound');
    await db.players.delete(id);
  });
}