import { MAX_FIRST_TO, MAX_PLAYERS, MIN_FIRST_TO, MIN_PLAYERS } from '../../engines/x01';
import { db, type GameRecord, type GameRecordPlayer, type GameRecordStats, type LeaderboardMode } from '../db';
import { LEADERBOARD_MODES } from '../games/leaderboard';
import { MAX_NAME_LENGTH } from '../players';

// Backup and restore. A backup is one JSON file with the players, the leaderboard and the history
// of finished games. The game in progress is left out: it is temporary, and restoring an old
// half-played game would only confuse. Restoring REPLACES everything on the device. It never merges.

export const BACKUP_APP = 'kc-dart';
// Raise this when the file format changes, and keep reading the old versions.
// 1: players and leaderboard.  2: adds the history of finished games.
export const BACKUP_FORMAT_VERSION = 2;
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
  games: GameRecord[]; // always a list, empty in a file from before version 2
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

// Reads everything in one go, in a fixed order so two backups of the same data are identical.
export async function createBackup(now: Date = new Date()): Promise<BackupFile> {
  const [players, rows, games] = await db.transaction(
    'r',
    db.players,
    db.leaderboard,
    db.games,
    async () => [await db.players.toArray(), await db.leaderboard.toArray(), await db.games.toArray()],
  );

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
    games: games
      .sort((a, b) => a.finishedAt - b.finishedAt || a.id.localeCompare(b.id))
      .map((g) => ({
        id: g.id,
        mode: g.mode,
        finishedAt: g.finishedAt,
        firstTo: g.firstTo,
        winnerId: g.winnerId,
        players: g.players.map((p) =>
          p.stats
            ? {
                id: p.id,
                name: p.name,
                wins: p.wins,
                stats: {
                  turns: p.stats.turns,
                  darts: p.stats.darts,
                  points: p.stats.points,
                  bestTurn: p.stats.bestTurn,
                },
              }
            : { id: p.id, name: p.name, wins: p.wins },
        ),
      })),
  };
}

export function serializeBackup(backup: BackupFile): string {
  return JSON.stringify(backup, null, 2) + '\n';
}

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const isCount = (value: unknown): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;

const isId = (value: unknown): value is string =>
  typeof value === 'string' && value.length > 0 && value.length <= 100;

// A name as the app stores it: trimmed, and 1 to MAX_NAME_LENGTH characters.
function cleanName(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const name = value.trim();
  return name.length > 0 && [...name].length <= MAX_NAME_LENGTH ? name : null;
}

// One player of a finished game. Only 501 and 301 have statistics.
function parseGamePlayer(raw: unknown, where: string, mode: LeaderboardMode): GameRecordPlayer {
  if (!isObject(raw)) throw invalid(`${where} is not an object`);
  if (!isId(raw.id)) throw invalid(`${where} has no valid id`);
  const name = cleanName(raw.name);
  if (name === null) throw invalid(`${where} has no valid name`);
  if (!isCount(raw.wins)) throw invalid(`${where} has no valid number of round wins`);

  if (raw.stats === undefined) return { id: raw.id, name, wins: raw.wins };

  if (mode !== '501' && mode !== '301') throw invalid(`${where} has statistics in a game that has none`);
  const s = raw.stats;
  if (!isObject(s) || !isCount(s.turns) || !isCount(s.darts) || !isCount(s.points) || !isCount(s.bestTurn)) {
    throw invalid(`${where} has invalid statistics`);
  }
  const stats: GameRecordStats = {
    turns: s.turns,
    darts: s.darts,
    points: s.points,
    bestTurn: s.bestTurn,
  };
  return { id: raw.id, name, wins: raw.wins, stats };
}

function parseGame(raw: unknown, i: number): GameRecord {
  const where = `game ${i}`;
  if (!isObject(raw)) throw invalid(`${where} is not an object`);
  if (!isId(raw.id)) throw invalid(`${where} has no valid id`);
  const mode = LEADERBOARD_MODES.find((m) => m === raw.mode);
  if (!mode) throw invalid(`${where} has an unknown mode`);
  if (!isCount(raw.finishedAt)) throw invalid(`${where} has no valid finish time`);
  if (!isCount(raw.firstTo) || raw.firstTo < MIN_FIRST_TO || raw.firstTo > MAX_FIRST_TO) {
    throw invalid(`${where} has an invalid First to`);
  }
  if (!isId(raw.winnerId)) throw invalid(`${where} has no valid winner`);

  if (!Array.isArray(raw.players)) throw invalid(`${where} has no list of players`);
  if (raw.players.length < MIN_PLAYERS || raw.players.length > MAX_PLAYERS) {
    throw invalid(`${where} has the wrong number of players`);
  }
  const seen = new Set<string>();
  const players = raw.players.map((p: unknown, j) => {
    const player = parseGamePlayer(p, `${where}, player ${j}`, mode);
    // Names are NOT compared here: a player can have been renamed to a name that a deleted
    // player in the same game still has.
    if (seen.has(player.id)) throw invalid(`${where} has two players with the id ${player.id}`);
    seen.add(player.id);
    return player;
  });
  if (!seen.has(raw.winnerId)) throw invalid(`${where} has a winner who did not play`);

  return {
    id: raw.id,
    mode,
    finishedAt: raw.finishedAt,
    firstTo: raw.firstTo,
    winnerId: raw.winnerId,
    players,
  };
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

  // A file from before version 2 has no games. A version 2 file must have the list.
  let games: GameRecord[] = [];
  if (version >= 2) {
    if (!Array.isArray(data.games)) throw invalid('games is not a list');
    const gameIds = new Set<string>();
    games = data.games.map((raw: unknown, i) => {
      const game = parseGame(raw, i);
      if (gameIds.has(game.id)) throw invalid(`two games have the id ${game.id}`);
      gameIds.add(game.id);
      return game;
    });
  }

  return {
    app: BACKUP_APP,
    formatVersion: version,
    exportedAt: data.exportedAt,
    players,
    leaderboard,
    games,
  };
}

// What a backup holds, for the "this will replace everything" question.
export function summarizeBackup(backup: BackupFile): {
  players: number;
  leaderboardRows: number;
  gameWins: number;
  games: number;
} {
  return {
    players: backup.players.length,
    leaderboardRows: backup.leaderboard.length,
    gameWins: backup.leaderboard.reduce((sum, row) => sum + row.wins, 0),
    games: backup.games.length,
  };
}

// REPLACES everything on the device with the backup: the players, the leaderboard, the games and
// the game in progress are all deleted first. It is all one transaction, so if anything goes
// wrong nothing changes. Only pass it a backup that parseBackup has accepted.
export async function restoreBackup(backup: BackupFile): Promise<void> {
  await db.transaction('rw', db.players, db.leaderboard, db.games, db.currentGame, async () => {
    await db.players.clear();
    await db.leaderboard.clear();
    await db.games.clear();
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
    await db.games.bulkAdd(backup.games);
  });
}