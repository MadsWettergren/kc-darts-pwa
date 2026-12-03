import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { createGame } from '../../engines/x01';
import {
  BACKUP_FORMAT_VERSION,
  BackupError,
  MAX_BACKUP_CHARACTERS,
  backupFileName,
  createBackup,
  parseBackup,
  restoreBackup,
  serializeBackup,
  summarizeBackup,
  type BackupFile,
} from './backup';
import { loadCurrentGame, saveCurrentGame } from '../games/currentGame';
import { db, type GameRecord } from '../db';
import { getLeaderboard } from '../games/leaderboard';
import { MAX_NAME_LENGTH, addPlayer, listPlayers } from '../players';

function sample(): BackupFile {
  return {
    app: 'kc-dart',
    formatVersion: 2,
    exportedAt: '2026-12-03T08:00:00.000Z',
    players: [
      { id: 'a', name: 'Anna', createdAt: 1000 },
      { id: 'b', name: 'Øjvind', createdAt: 2000 },
    ],
    leaderboard: [
      { mode: '501', playerId: 'a', playerName: 'Anna', wins: 3, legs: 7 },
      { mode: '501', playerId: 'b', playerName: 'Øjvind', wins: 1, legs: 4 },
      { mode: 'bermuda', playerId: 'a', playerName: 'Anna', wins: 2, legs: 4 },
    ],
    games: [
      {
        id: 'g1',
        mode: '501',
        finishedAt: 1796000000000,
        firstTo: 2,
        winnerId: 'a',
        players: [
          { id: 'a', name: 'Anna', wins: 2, stats: { turns: 6, darts: 40, points: 900, bestTurn: 140 } },
          { id: 'b', name: 'Øjvind', wins: 1, stats: { turns: 5, darts: 35, points: 700, bestTurn: 100 } },
        ],
      },
    ],
  };
}

const gameRecord = (id: string, finishedAt: number): GameRecord => ({
  id,
  mode: '501',
  finishedAt,
  firstTo: 2,
  winnerId: 'a',
  players: [
    { id: 'a', name: 'Anna', wins: 2, stats: { turns: 1, darts: 3, points: 60, bestTurn: 60 } },
    { id: 'b', name: 'Ben', wins: 0, stats: { turns: 1, darts: 3, points: 30, bestTurn: 30 } },
  ],
});

const text = (value: unknown) => JSON.stringify(value);

// The error code of whatever the function throws, so a test can check which error it was.
function codeOf(fn: () => unknown): string | undefined {
  try {
    fn();
  } catch (error) {
    return error instanceof BackupError ? error.code : 'not a BackupError';
  }
  return undefined;
}

const aGame = () =>
  ({
    kind: 'x01',
    state: createGame({
      startScore: 501,
      firstTo: 2,
      players: [
        { id: 'a', name: 'Anna' },
        { id: 'b', name: 'Ben' },
      ],
    }),
  }) as const;

beforeEach(async () => {
  await db.players.clear();
  await db.leaderboard.clear();
  await db.games.clear();
  await db.currentGame.clear();
});

describe('backupFileName', () => {
  it('names the file after the date, in local time', () => {
    expect(backupFileName(new Date(2026, 11, 3, 8, 59))).toBe('kc-dart-sikkerhedskopi-2026-12-03.json');
  });

  it('pads the month and day with a zero', () => {
    expect(backupFileName(new Date(2027, 0, 5))).toBe('kc-dart-sikkerhedskopi-2027-01-05.json');
  });
});

describe('createBackup', () => {
  it('makes an empty backup when there is nothing', async () => {
    const now = new Date('2026-12-03T10:00:00Z');
    expect(await createBackup(now)).toEqual({
      app: 'kc-dart',
      formatVersion: BACKUP_FORMAT_VERSION,
      exportedAt: '2026-12-03T10:00:00.000Z',
      players: [],
      leaderboard: [],
      games: [],
    });
  });

  it('holds the players and the leaderboard rows, without the internal key', async () => {
    const anna = await addPlayer('Anna');
    await db.leaderboard.put({
      key: `501:${anna.id}`,
      mode: '501',
      playerId: anna.id,
      playerName: 'Anna',
      wins: 3,
      legs: 7,
    });

    const backup = await createBackup();
    expect(backup.players).toEqual([{ id: anna.id, name: 'Anna', createdAt: anna.createdAt }]);
    expect(backup.leaderboard).toEqual([
      { mode: '501', playerId: anna.id, playerName: 'Anna', wins: 3, legs: 7 },
    ]);
  });

  it('holds the finished games, oldest first', async () => {
    await db.games.bulkPut([gameRecord('late', 3000), gameRecord('early', 1000), gameRecord('middle', 2000)]);
    expect((await createBackup()).games.map((g) => g.id)).toEqual(['early', 'middle', 'late']);
  });

  it('keeps the statistics of a game, and leaves them out of games that have none', async () => {
    await db.games.put(gameRecord('x', 1000));
    await db.games.put({
      id: 'y',
      mode: 'bermuda',
      finishedAt: 2000,
      firstTo: 2,
      winnerId: 'a',
      players: [
        { id: 'a', name: 'Anna', wins: 2 },
        { id: 'b', name: 'Ben', wins: 1 },
      ],
    });

    const [x, y] = (await createBackup()).games;
    expect(x.players[0].stats).toEqual({ turns: 1, darts: 3, points: 60, bestTurn: 60 });
    expect(Object.keys(y.players[0]).sort()).toEqual(['id', 'name', 'wins']);
  });

  it('keeps a deleted player on the leaderboard, as the app does', async () => {
    await db.leaderboard.put({
      key: '501:gone',
      mode: '501',
      playerId: 'gone',
      playerName: 'Gone',
      wins: 1,
      legs: 2,
    });
    expect((await createBackup()).leaderboard).toHaveLength(1);
  });

  it('sorts the players in Danish order, and the rows by mode and then name', async () => {
    for (const name of ['Zoe', 'Æble', 'Anna']) await addPlayer(name);
    await db.leaderboard.bulkPut([
      { key: 'bermuda:2', mode: 'bermuda', playerId: '2', playerName: 'Ben', wins: 1, legs: 1 },
      { key: '501:3', mode: '501', playerId: '3', playerName: 'Zoe', wins: 1, legs: 1 },
      { key: '501:1', mode: '501', playerId: '1', playerName: 'Anna', wins: 1, legs: 1 },
    ]);

    const backup = await createBackup();
    expect(backup.players.map((p) => p.name)).toEqual(['Anna', 'Zoe', 'Æble']);
    expect(backup.leaderboard.map((r) => `${r.mode}:${r.playerName}`)).toEqual([
      '501:Anna',
      '501:Zoe',
      'bermuda:Ben',
    ]);
  });

  it('leaves out the game in progress', async () => {
    await saveCurrentGame(aGame());
    const backup = await createBackup();
    expect(Object.keys(backup).sort()).toEqual([
      'app',
      'exportedAt',
      'formatVersion',
      'games',
      'leaderboard',
      'players',
    ]);
  });
});

describe('serializeBackup and parseBackup', () => {
  it('turn a backup into text and back again', () => {
    const backup = sample();
    expect(parseBackup(serializeBackup(backup))).toEqual(backup);
  });

  it('write readable text that ends with a newline', () => {
    const out = serializeBackup(sample());
    expect(out.split('\n').length).toBeGreaterThan(10);
    expect(out.endsWith('\n')).toBe(true);
  });

  it('keep Danish letters', () => {
    expect(parseBackup(serializeBackup(sample())).players[1].name).toBe('Øjvind');
  });

  it('trim names, and drop fields it does not know', () => {
    const messy = {
      ...sample(),
      somethingNew: true,
      players: [
        { id: 'a', name: '  Anna ', createdAt: 1000, extra: 1 },
        { id: 'b', name: 'Øjvind', createdAt: 2000 },
      ],
      leaderboard: sample().leaderboard.map((r) => ({ ...r, playerName: ` ${r.playerName} `, more: 'x' })),
      games: sample().games.map((g) => ({
        ...g,
        extra: true,
        players: g.players.map((p) => ({ ...p, name: ` ${p.name} `, other: 1 })),
      })),
    };
    expect(parseBackup(text(messy))).toEqual(sample());
  });

  it('accept an empty backup', () => {
    const empty = { ...sample(), players: [], leaderboard: [], games: [] };
    expect(parseBackup(text(empty))).toEqual(empty);
  });

  it('accept two players in a game with the same name, since a rename can cause that', () => {
    const backup = sample();
    backup.games[0].players[1].name = 'Anna';
    expect(parseBackup(text(backup))).toEqual(backup);
  });

  it('accept a game of Mickey Mouse or Bermuda, which has no statistics', () => {
    const backup = sample();
    backup.games[0].mode = 'mickeyMouse';
    for (const p of backup.games[0].players) delete p.stats;
    expect(parseBackup(text(backup))).toEqual(backup);
  });

  it('read an old version 1 file, which has no games', () => {
    const { games: _games, ...rest } = sample();
    const old = { ...rest, formatVersion: 1 };
    expect(parseBackup(text(old))).toEqual({ ...old, games: [] });
  });

  it('ignore games in a version 1 file, since that version had none', () => {
    const old = { ...sample(), formatVersion: 1 };
    expect(parseBackup(text(old)).games).toEqual([]);
  });

  describe('refuse', () => {
    it.each(['', 'hello', '{"app": '])('text that is not JSON: %j', (input) => {
      expect(codeOf(() => parseBackup(input))).toBe('notJson');
    });

    it.each(['[]', 'null', '42', '"text"', '{}', '{"app":"another-app"}'])(
      'JSON that is not a backup from this app: %s',
      (input) => {
        expect(codeOf(() => parseBackup(input))).toBe('notABackup');
      },
    );

    it('a backup from a newer version of the app', () => {
      expect(codeOf(() => parseBackup(text({ ...sample(), formatVersion: BACKUP_FORMAT_VERSION + 1 })))).toBe(
        'newerVersion',
      );
    });

    it('a file that is much too large, before it even reads it', () => {
      expect(codeOf(() => parseBackup('x'.repeat(MAX_BACKUP_CHARACTERS + 1)))).toBe('tooLarge');
    });

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const BROKEN: [string, (b: any) => void][] = [
      ['a format version of 0', (b) => (b.formatVersion = 0)],
      ['a format version that is not a whole number', (b) => (b.formatVersion = 1.5)],
      ['a format version that is text', (b) => (b.formatVersion = '1')],
      ['an export time that is not a date', (b) => (b.exportedAt = 'yesterday')],
      ['players that are not a list', (b) => (b.players = 'Anna')],
      ['a player that is not an object', (b) => (b.players[0] = 'Anna')],
      ['a player without an id', (b) => delete b.players[0].id],
      ['a player with an empty id', (b) => (b.players[0].id = '')],
      ['a player with a blank name', (b) => (b.players[0].name = '   ')],
      ['a player with a name that is not text', (b) => (b.players[0].name = 5)],
      ['a player with a name that is too long', (b) => (b.players[0].name = 'x'.repeat(MAX_NAME_LENGTH + 1))],
      ['a player with a negative creation time', (b) => (b.players[0].createdAt = -1)],
      ['a player with a creation time that is not a whole number', (b) => (b.players[0].createdAt = 1.5)],
      ['a player with a creation time that is text', (b) => (b.players[0].createdAt = '1000')],
      ['two players with the same id', (b) => (b.players[1].id = 'a')],
      ['two players with the same name, ignoring case', (b) => (b.players[1].name = 'ANNA')],
      ['a leaderboard that is not a list', (b) => (b.leaderboard = {})],
      ['a row with an unknown mode', (b) => (b.leaderboard[0].mode = 'golf')],
      ['a row without a player id', (b) => delete b.leaderboard[0].playerId],
      ['a row with a blank player name', (b) => (b.leaderboard[0].playerName = ' ')],
      ['a row with negative wins', (b) => (b.leaderboard[0].wins = -1)],
      ['a row with wins that are not a whole number', (b) => (b.leaderboard[0].wins = 2.5)],
      ['a row with legs that are text', (b) => (b.leaderboard[0].legs = '7')],
      ['two rows for the same mode and player', (b) => (b.leaderboard[1].playerId = 'a')],
      ['no games in a version 2 file', (b) => delete b.games],
      ['games that are not a list', (b) => (b.games = {})],
      ['a game that is not an object', (b) => (b.games[0] = 'g1')],
      ['a game without an id', (b) => delete b.games[0].id],
      ['two games with the same id', (b) => b.games.push(structuredClone(b.games[0]))],
      ['a game with an unknown mode', (b) => (b.games[0].mode = 'golf')],
      ['a game with a finish time that is text', (b) => (b.games[0].finishedAt = 'today')],
      ['a game with a negative finish time', (b) => (b.games[0].finishedAt = -5)],
      ['a game with First to 0', (b) => (b.games[0].firstTo = 0)],
      ['a game with First to 11', (b) => (b.games[0].firstTo = 11)],
      ['a game with First to that is not a whole number', (b) => (b.games[0].firstTo = 2.5)],
      ['a game without a winner', (b) => delete b.games[0].winnerId],
      ['a game whose winner did not play', (b) => (b.games[0].winnerId = 'zz')],
      ['a game with players that are not a list', (b) => (b.games[0].players = 'a')],
      ['a game with only one player', (b) => b.games[0].players.pop()],
      [
        'a game with nine players',
        (b) => {
          b.games[0].players = Array.from({ length: 9 }, (_, i) => ({ id: `p${i}`, name: `P${i}`, wins: 0 }));
          b.games[0].winnerId = 'p0';
        },
      ],
      ['a game with two players with the same id', (b) => (b.games[0].players[1].id = 'a')],
      ['a game with a player that is not an object', (b) => (b.games[0].players[0] = 'a')],
      ['a game with a player with a blank name', (b) => (b.games[0].players[0].name = ' ')],
      ['a game with a player with negative round wins', (b) => (b.games[0].players[0].wins = -1)],
      ['a game with statistics that are negative', (b) => (b.games[0].players[0].stats.darts = -1)],
      ['a game with statistics that are text', (b) => (b.games[0].players[0].stats.points = '900')],
      ['a game with statistics that are incomplete', (b) => delete b.games[0].players[0].stats.bestTurn],
      ['a game with statistics that are not an object', (b) => (b.games[0].players[0].stats = 5)],
      ['a Bermuda game that has statistics', (b) => (b.games[0].mode = 'bermuda')],
    ];

    it.each(BROKEN)('a backup with %s', (_name, damage) => {
      const backup = structuredClone(sample());
      damage(backup);
      expect(codeOf(() => parseBackup(text(backup)))).toBe('invalid');
    });
  });
});

describe('summarizeBackup', () => {
  it('counts the players, the leaderboard rows, the game wins and the games', () => {
    expect(summarizeBackup(sample())).toEqual({ players: 2, leaderboardRows: 3, gameWins: 6, games: 1 });
  });

  it('counts nothing in an empty backup', () => {
    expect(summarizeBackup({ ...sample(), players: [], leaderboard: [], games: [] })).toEqual({
      players: 0,
      leaderboardRows: 0,
      gameWins: 0,
      games: 0,
    });
  });
});

describe('restoreBackup', () => {
  it('puts the players, the leaderboard and the games from the file on the device', async () => {
    await restoreBackup(sample());

    expect((await listPlayers()).map((p) => p.name)).toEqual(['Anna', 'Øjvind']);
    expect((await getLeaderboard('501')).map((r) => `${r.rank} ${r.playerName} ${r.wins}`)).toEqual([
      '1 Anna 3',
      '2 Øjvind 1',
    ]);
    expect((await getLeaderboard('bermuda')).map((r) => r.playerName)).toEqual(['Anna']);
    expect(await db.games.get('g1')).toEqual(sample().games[0]);
  });

  it('is exactly what was backed up: a backup of a restore equals the original', async () => {
    await restoreBackup(sample());
    expect(await createBackup(new Date('2026-12-03T08:00:00Z'))).toEqual(sample());
  });

  it('REPLACES everything on the device, it does not merge', async () => {
    const old = await addPlayer('Old Player');
    await db.leaderboard.put({
      key: `301:${old.id}`,
      mode: '301',
      playerId: old.id,
      playerName: 'Old Player',
      wins: 9,
      legs: 9,
    });
    await db.games.put(gameRecord('old-game', 5000));

    await restoreBackup(sample());

    expect((await listPlayers()).map((p) => p.name)).toEqual(['Anna', 'Øjvind']);
    expect(await getLeaderboard('301')).toEqual([]);
    expect(await db.leaderboard.count()).toBe(3);
    expect((await db.games.toArray()).map((g) => g.id)).toEqual(['g1']);
  });

  it('restoring an old version 1 file removes the history on the device, since it has none', async () => {
    await db.games.put(gameRecord('mine', 5000));
    const { games: _games, ...rest } = sample();
    await restoreBackup(parseBackup(text({ ...rest, formatVersion: 1 })));

    expect(await db.games.count()).toBe(0);
    expect((await listPlayers()).map((p) => p.name)).toEqual(['Anna', 'Øjvind']);
  });

  it('also removes the game in progress', async () => {
    await saveCurrentGame(aGame());
    await restoreBackup(sample());
    expect(await loadCurrentGame()).toBeNull();
  });

  it('can restore an empty backup, which clears the device', async () => {
    await addPlayer('Anna');
    await db.games.put(gameRecord('g', 1000));
    await restoreBackup({ ...sample(), players: [], leaderboard: [], games: [] });
    expect(await listPlayers()).toEqual([]);
    expect(await db.leaderboard.count()).toBe(0);
    expect(await db.games.count()).toBe(0);
  });

  it('changes nothing at all when it fails half way', async () => {
    const kept = await addPlayer('Kept');
    await db.leaderboard.put({
      key: `501:${kept.id}`,
      mode: '501',
      playerId: kept.id,
      playerName: 'Kept',
      wins: 4,
      legs: 8,
    });
    await db.games.put(gameRecord('kept-game', 5000));
    await saveCurrentGame(aGame());

    // Two rows for the same mode and player: the database refuses the second one.
    const broken = sample();
    broken.leaderboard[1].playerId = 'a';
    await expect(restoreBackup(broken)).rejects.toThrow();

    expect((await listPlayers()).map((p) => p.name)).toEqual(['Kept']);
    expect(await db.leaderboard.get(`501:${kept.id}`)).toMatchObject({ wins: 4, legs: 8 });
    expect(await db.leaderboard.count()).toBe(1);
    expect((await db.games.toArray()).map((g) => g.id)).toEqual(['kept-game']);
    expect(await loadCurrentGame()).not.toBeNull();
  });
});

describe('a whole backup and restore, through a file', () => {
  it('brings back players, leaderboards and games after the device was emptied', async () => {
    const anna = await addPlayer('Anna');
    const zoe = await addPlayer('Zoe');
    await db.leaderboard.bulkPut([
      { key: `501:${anna.id}`, mode: '501', playerId: anna.id, playerName: 'Anna', wins: 5, legs: 11 },
      { key: `mickeyMouse:${zoe.id}`, mode: 'mickeyMouse', playerId: zoe.id, playerName: 'Zoe', wins: 2, legs: 3 },
    ]);
    await db.games.put(gameRecord('g1', 1000));

    const file = serializeBackup(await createBackup());

    await db.players.clear();
    await db.leaderboard.clear();
    await db.games.clear();
    await restoreBackup(parseBackup(file));

    expect((await listPlayers()).map((p) => p.id)).toEqual([anna.id, zoe.id]);
    expect((await getLeaderboard('501'))[0]).toMatchObject({ playerName: 'Anna', wins: 5, legs: 11 });
    expect((await getLeaderboard('mickeyMouse'))[0]).toMatchObject({ playerName: 'Zoe', wins: 2 });
    expect(await db.games.get('g1')).toEqual(gameRecord('g1', 1000));
  });
});