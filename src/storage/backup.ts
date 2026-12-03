import { db, type LeaderboardMode } from './db';
import { LEADERBOARD_MODES } from './leaderboard';
import { MAX_NAME_LENGTH } from './players';

// Backup and restore. A backup is one JSON file with the players and the leaderboard. The game
// in progress is left out: it is temporary, and restoring an old half-played game would only
// confuse. Restoring REPLACES everything on the device. It never merges.

export const BACKUP_APP = 'kc-dart';
// Raise this when the file format changes, and keep reading the old versions.
export const BACKUP_FORMAT_VERSION = 1;
// A real backup is a few kilobytes. This only stops an enormous wrong file from freezing the page.
export const MAX_BACKUP_CHARACTERS = 5_000_000;

export interface BackupPlayer {
  id: string;
  name: string;
  createdAt: number;
}

export interface BackupLeaderboardRow {
  mode: LeaderboardMode;
  playerId: string;
  playerName: string;
  wins: number; // games won
  legs: number; // round wins that counted towards First to N
}

export interface BackupFile {
  app: typeof BACKUP_APP;
  formatVersion: number;
  exportedAt: string;
  players: BackupPlayer[];
  leaderboard: BackupLeaderboardRow[];
}

export type BackupErrorCode = 'notJson' | 'notABackup' | 'newerVersion' | 'invalid' | 'tooLarge';

// The screen turns the code into a Danish message. `detail` is for developers only.
export class BackupError extends Error {
  readonly code: BackupErrorCode;
  readonly detail?: string;

  constructor(code: BackupErrorCode, detail?: string) {
    super(detail ? `${code}: ${detail}` : code);
    this.name = 'BackupError';
    this.code = code;
    this.detail = detail;
  }
}

const invalid = (detail: string) => new BackupError('invalid', detail);

// The file name, with the date in local time: kc-dart-sikkerhedskopi-2026-12-03.json
export function backupFileName(date: Date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `kc-dart-sikkerhedskopi-${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}.json`;
}

// Reads the players and the leaderboard in one go, in a fixed order so two backups of the
// same data are identical.
export async function createBackup(now: Date = new Date()): Promise<BackupFile> {
  const [players, rows] = await db.transaction('r', db.players, db.leaderboard, async () => [
    await db.players.toArray(),
    await db.leaderboard.toArray(),
  ]);

  const modeOrder = (mode: LeaderboardMode) => LEADERBOARD_MODES.indexOf(mode);

  return {
    app: BACKUP_APP,
    formatVersion: BACKUP_FORMAT_VERSION,
    exportedAt: now.toISOString(),
    players: players
      .sort((a, b) => a.name.localeCompare(b.name, 'da'))
      .map((p) => ({ id: p.id, name: p.name, createdAt: p.createdAt })),
    leaderboard: rows
      .sort(
        (a, b) =>
          modeOrder(a.mode) - modeOrder(b.mode) ||
          a.playerName.localeCompare(b.playerName, 'da') ||
          a.playerId.localeCompare(b.playerId),
      )
      .map((r) => ({
        mode: r.mode,
        playerId: r.playerId,
        playerName: r.playerName,
        wins: r.wins,
        legs: r.legs,
      })),
  };
}

export function serializeBackup(backup: BackupFile): string {
  return JSON.stringify(backup, null, 2) + '\n';
}

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const isCount = (value: unknown): value is number => typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;

const isId = (value: unknown): value is string => typeof value === 'string' && value.length > 0 && value.length <= 100;

// A name as the app stores it: trimmed, and 1 to MAX_NAME_LENGTH characters.
function cleanName(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const name = value.trim();
  return name.length > 0 && [...name].length <= MAX_NAME_LENGTH ? name : null;
}

// Reads a file's text and checks every part of it. It returns a clean copy that holds only
// what the app knows about, or it throws a BackupError. Nothing is ever written here.
export function parseBackup(text: string): BackupFile {
  if (text.length > MAX_BACKUP_CHARACTERS) throw new BackupError('tooLarge');

  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new BackupError('notJson');
  }

  if (!isObject(data) || data.app !== BACKUP_APP) throw new BackupError('notABackup');

  const version = data.formatVersion;
  if (typeof version !== 'number' || !Number.isInteger(version) || version < 1) {
    throw invalid('the format version is not a whole number from 1');
  }
  if (version > BACKUP_FORMAT_VERSION) throw new BackupError('newerVersion');

  if (typeof data.exportedAt !== 'string' || Number.isNaN(Date.parse(data.exportedAt))) {
    throw invalid('the export time is not a date');
  }

  if (!Array.isArray(data.players)) throw invalid('players is not a list');
  const ids = new Set<string>();
  const names = new Set<string>();
  const players = data.players.map((raw: unknown, i): BackupPlayer => {
    if (!isObject(raw)) throw invalid(`player ${i} is not an object`);
    if (!isId(raw.id)) throw invalid(`player ${i} has no valid id`);
    const name = cleanName(raw.name);
    if (name === null) throw invalid(`player ${i} has no valid name`);
    if (!isCount(raw.createdAt)) throw invalid(`player ${i} has no valid creation time`);

    // The app never allows two players with the same name, ignoring case, or the same id.
    const nameKey = name.toLocaleLowerCase('da');
    if (ids.has(raw.id)) throw invalid(`two players have the id ${raw.id}`);
    if (names.has(nameKey)) throw invalid(`two players are called ${name}`);
    ids.add(raw.id);
    names.add(nameKey);

    return { id: raw.id, name, createdAt: raw.createdAt };
  });

  if (!Array.isArray(data.leaderboard)) throw invalid('leaderboard is not a list');
  const keys = new Set<string>();
  const leaderboard = data.leaderboard.map((raw: unknown, i): BackupLeaderboardRow => {
    if (!isObject(raw)) throw invalid(`leaderboard row ${i} is not an object`);
    const mode = LEADERBOARD_MODES.find((m) => m === raw.mode);
    if (!mode) throw invalid(`leaderboard row ${i} has an unknown mode`);
    if (!isId(raw.playerId)) throw invalid(`leaderboard row ${i} has no valid player id`);
    const playerName = cleanName(raw.playerName);
    if (playerName === null) throw invalid(`leaderboard row ${i} has no valid player name`);
    if (!isCount(raw.wins)) throw invalid(`leaderboard row ${i} has no valid number of wins`);
    if (!isCount(raw.legs)) throw invalid(`leaderboard row ${i} has no valid number of round wins`);

    const key = `${mode}:${raw.playerId}`;
    if (keys.has(key)) throw invalid(`two leaderboard rows are for ${key}`);
    keys.add(key);

    return { mode, playerId: raw.playerId, playerName, wins: raw.wins, legs: raw.legs };
  });

  return {
    app: BACKUP_APP,
    formatVersion: version,
    exportedAt: data.exportedAt,
    players,
    leaderboard,
  };
}

// What a backup holds, for the "this will replace everything" question.
export function summarizeBackup(backup: BackupFile): {
  players: number;
  leaderboardRows: number;
  gameWins: number;
} {
  return {
    players: backup.players.length,
    leaderboardRows: backup.leaderboard.length,
    gameWins: backup.leaderboard.reduce((sum, row) => sum + row.wins, 0),
  };
}

// REPLACES everything on the device with the backup: the players, the leaderboard and the game
// in progress are all deleted first. It is all one transaction, so if anything goes wrong
// nothing changes. Only pass it a backup that parseBackup has accepted.
export async function restoreBackup(backup: BackupFile): Promise<void> {
  await db.transaction('rw', db.players, db.leaderboard, db.currentGame, async () => {
    await db.players.clear();
    await db.leaderboard.clear();
    await db.currentGame.clear();

    await db.players.bulkAdd(backup.players.map((p) => ({ id: p.id, name: p.name, createdAt: p.createdAt })));
    await db.leaderboard.bulkAdd(
      backup.leaderboard.map((r) => ({
        key: `${r.mode}:${r.playerId}`,
        mode: r.mode,
        playerId: r.playerId,
        playerName: r.playerName,
        wins: r.wins,
        legs: r.legs,
      })),
    );
  });
}